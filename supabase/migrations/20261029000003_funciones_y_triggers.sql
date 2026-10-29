-- FUNCIONES, TRIGGERS, RPC Y VISTAS
-- Aquí vive la lógica que la base de datos ejecuta por sí sola. Resumen de lo que contiene:
--   1. Funciones de apoyo para RLS: responden "¿quiénes son mis atletas?" y "¿quién es mi coach?".
--   2. Triggers: código que Postgres ejecuta solo, antes o después de un INSERT / UPDATE en una tabla.
--      - tocar_actualizado_en: pone la fecha de última edición en todas las tablas.
--      - crear_perfil:        al registrarse en Supabase Auth se crea su fila en perfiles.
--      - fijar_rol:           el rol se elige una sola vez y crea el perfil de atleta o de coach.
--      - validar_vinculo:     controla el flujo solicitud → aceptada / rechazada → finalizada.
--      - validar_revision:    separa lo que edita el atleta de lo que edita el coach en un video.
--   3. RPC: funciones que el frontend llama con supabase.rpc('nombre', { ... }).
--      - solicitar_vinculo:   crea la solicitud atleta–coach a partir de un código.
--      - crear_simulacro:     guarda un simulacro HYROX con sus 24 tramos de una sola vez.
--   4. Vistas: consultas guardadas que el frontend lee como si fueran tablas (récords, última vez,
--      resumen de simulacros e historial). No guardan datos: se calculan al consultarlas.
--
-- Conceptos que se repiten:
--   - security definer: la función corre con los permisos de su dueño (postgres) y no con los del usuario.
--     Se usa solo cuando hace falta leer o escribir algo que la RLS le oculta al usuario.
--   - security invoker (el valor por defecto): corre como el usuario, así que la RLS sigue aplicando.
--   - set search_path = '': obliga a escribir esquema.tabla. Evita que un usuario cree un objeto con el mismo
--     nombre en otro esquema y la función lo use por error (ataque de suplantación de search_path).
--   - auth.uid(): id del usuario que hace la petición, tomado del JWT de Supabase. Es null en el SQL Editor.
--   - (select auth.uid()): envolverlo en un select hace que Postgres lo calcule una vez por consulta y no por fila.

-- 1. FUNCIONES DE APOYO PARA RLS
-- Las políticas de muchas tablas preguntan si el usuario es el coach del dueño de la fila.
-- Estas funciones consultan vinculos directamente (security definer) por dos motivos:
--   - rendimiento: se ejecutan una vez por consulta, sin aplicar además la RLS de vinculos;
--   - evitar recursión: una política que consulta otra tabla con RLS puede terminar consultándose a sí misma.
-- No exponen datos: solo devuelven ids relacionados con el usuario actual.

-- Lista de atletas con vínculo ACTIVO con el coach actual.
-- Uso en las políticas: atleta_id in (select privado.atletas_del_coach())
-- Si el vínculo se finaliza, el atleta sale de esta lista y el coach pierde el acceso al instante.
create or replace function privado.atletas_del_coach()
returns setof uuid
language sql
stable -- no modifica datos; Postgres puede reutilizar el resultado dentro de la misma consulta
security definer
set search_path = ''
as $$
    select v.atleta_id
    from public.vinculos v
    where v.coach_id = (select auth.uid())
        and v.estado = 'activa';
$$;

-- Coach con vínculo ACTIVO del atleta actual (null si no tiene).
-- Lo usa la política de revisiones: un atleta solo puede mandar videos a su coach activo.
-- Como hay como máximo un vínculo activo por atleta (índice único), devuelve un solo valor.
create or replace function privado.coach_activo()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
    select v.coach_id
    from public.vinculos v
    where v.atleta_id = (select auth.uid())
        and v.estado = 'activa';
$$;

-- 2. TRIGGERS
-- Un trigger tiene dos partes: la función (qué hacer) y el "create trigger" (en qué tabla y cuándo).
--   - before: corre antes de guardar la fila y puede modificarla o cancelarla con un error.
--   - after:  corre después de guardarla; sirve para crear filas relacionadas.
-- Dentro de la función, "old" es la fila como estaba y "new" es la fila como va a quedar.
-- Las funciones de trigger están en el esquema privado y el cliente no puede llamarlas directamente.

-- TRIGGER: FECHA DE ÚLTIMA EDICIÓN
-- Antes de cada UPDATE pone actualizado_en = ahora. Así el frontend no tiene que enviarla
-- y nadie puede falsearla. Sirve para ordenar por "editado recientemente" y para la sincronización offline.
create or replace function privado.tocar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.actualizado_en := now(); -- now() es la hora de inicio de la transacción

    return new; -- Devolver new indica "guarda la fila con este cambio"
end;
$$;

-- Crea el trigger anterior en todas las tablas de public que tengan la columna actualizado_en
-- (las 27), para no repetir 27 veces la misma sentencia.
do $$
declare
    tabla_val record; -- Tabla que se está procesando
begin
    for tabla_val in
        select c.table_name
        from information_schema.columns c
        where c.table_schema = 'public'
            and c.column_name = 'actualizado_en'
    loop
        execute format('create trigger tocar_actualizado_en before update on public.%I for each row execute function privado.tocar_actualizado_en()', tabla_val.table_name);
    end loop;
end;
$$;

-- TRIGGER: ALTA DE CUENTA
-- Proceso de registro:
--   1. El frontend llama supabase.auth.signUp({ email, password, options: { data: { nombre } } }).
--   2. Supabase Auth inserta al usuario en auth.users (tabla interna de Supabase).
--   3. Este trigger crea su fila en public.perfiles con el mismo id. El rol queda en null
--      y codigo_vinculo se genera solo (default de la tabla).
-- Es security definer porque el usuario no tiene permiso de INSERT en perfiles.
-- Si este trigger falla, el registro completo falla y no queda una cuenta sin perfil.
create or replace function privado.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.perfiles (id, nombre)
    values (new.id, left(coalesce(new.raw_user_meta_data ->> 'nombre', ''), 80)); -- Nombre del signUp, recortado a 80 caracteres

    return new;
end;
$$;

create trigger crear_perfil
    after insert on auth.users
    for each row execute function privado.crear_perfil();

-- TRIGGER: ELECCIÓN DE ROL
-- Proceso:
--   1. Después de registrarse, el usuario elige si es atleta o coach:
--      update perfiles set rol = 'atleta' where id = <su id>.
--   2. Este trigger crea su fila en perfiles_atleta o perfiles_coach (los datos propios de cada rol).
--   3. Desde ese momento el rol es inmutable: cualquier intento de cambiarlo da error.
-- El rol no se puede cambiar porque todos sus datos (sesiones, vínculos, revisiones) dependen de él.
-- Es security definer porque el usuario no tiene permiso de INSERT en las tablas de subtipo.
-- "before update of rol" hace que solo se ejecute cuando el UPDATE incluye la columna rol.
create or replace function privado.fijar_rol()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    -- Bloquear el cambio si ya tenía un rol
    if old.rol is not null and new.rol is distinct from old.rol then
        raise exception 'El rol no se puede cambiar' using errcode = '42501'; -- 42501 = permiso denegado
    end if;

    -- Primera elección del rol: crear la fila del subtipo
    if old.rol is null and new.rol = 'atleta' then
        insert into public.perfiles_atleta (id) values (new.id);
    elsif old.rol is null and new.rol = 'coach' then
        insert into public.perfiles_coach (id) values (new.id);
    end if;

    return new;
end;
$$;

create trigger fijar_rol
    before update of rol on public.perfiles
    for each row execute function privado.fijar_rol();

-- TRIGGER: FLUJO DEL VÍNCULO ATLETA–COACH
-- Proceso completo de vinculación:
--   1. Uno de los dos (atleta o coach) escribe el código del otro y el frontend llama
--      solicitar_vinculo(codigo). Se crea el vínculo en estado 'pendiente' (ver la RPC más abajo).
--   2. El otro ve la solicitud y responde con update vinculos set estado = ...:
--        'activa'    → acepta. Desde ahora el coach puede leer el historial del atleta.
--        'rechazada' → no acepta. Se puede volver a solicitar después.
--   3. Quien envió la solicitud puede cancelarla mientras está pendiente ('finalizada').
--   4. Un vínculo activo lo puede terminar cualquiera de los dos ('finalizada'); el coach pierde el acceso.
-- Mapa de estados que valida este trigger:
--   pendiente → activa | rechazada  (solo quien NO lo inició)
--   pendiente → finalizada          (solo quien lo inició: cancelar la solicitud)
--   activa → finalizada             (cualquiera de los dos)
--   rechazada y finalizada son estados finales: no se reabren (se crea una solicitud nueva).
-- Sin sesión (SQL Editor, service_role) se respeta el mapa de estados, pero no se revisa quién hace el cambio.
-- La regla "un atleta tiene un solo coach activo" la garantiza el índice único vinculos_un_coach_activo:
-- si el atleta ya tiene coach, aceptar un segundo vínculo falla.
create or replace function privado.validar_vinculo()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    es_iniciador boolean := (select auth.uid()) = old.iniciado_por; -- true si quien edita envió la solicitud; null si no hay sesión
begin
    -- Si el estado no cambia, no hay nada que validar
    if new.estado = old.estado then
        return new;
    end if;

    -- Comprobar que el cambio de estado esté permitido para este usuario
    if old.estado = 'pendiente' and new.estado in ('activa', 'rechazada') and not coalesce(es_iniciador, false) then
        null; -- Aceptar o rechazar: permitido
    elsif old.estado = 'pendiente' and new.estado = 'finalizada' and coalesce(es_iniciador, true) then
        null; -- Cancelar la solicitud propia: permitido
    elsif old.estado = 'activa' and new.estado = 'finalizada' then
        null; -- Terminar un vínculo activo: permitido
    else
        raise exception 'Cambio de vínculo no permitido: % → %', old.estado, new.estado using errcode = '42501';
    end if;

    -- Registrar cuándo se aceptó o se cerró
    if new.estado = 'activa' then
        new.aceptado_en := now();
    else
        new.finalizado_en := now();
    end if;

    return new;
end;
$$;

create trigger validar_vinculo
    before update on public.vinculos
    for each row execute function privado.validar_vinculo();

-- TRIGGER: QUIÉN EDITA QUÉ EN UNA REVISIÓN DE VIDEO
-- Proceso de revisión de técnica:
--   1. El atleta sube su video a Storage (bucket videos_tecnica, carpeta con su id).
--   2. Inserta la revisión dirigida a su coach activo, en estado 'pendiente'.
--   3. El coach ve el video, lo califica (estado 'revisada', calificación 1–5, retroalimentación)
--      y puede dejar comentarios anclados a un segundo del video (revisiones_comentarios).
--   4. El atleta lee la retroalimentación y la marca como vista (vista_por_atleta).
-- Atleta y coach son el mismo rol de Postgres (authenticated) y la RLS controla filas, no columnas.
-- Por eso este trigger revisa qué columnas cambia cada uno:
--   - el atleta solo cambia nota y vista_por_atleta;
--   - el coach solo cambia estado, calificacion y retroalimentacion.
-- Las demás columnas (video_ruta, atleta_id, coach_id...) ya están bloqueadas por los permisos por columna.
create or replace function privado.validar_revision()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    usuario_id uuid := (select auth.uid()); -- Quien edita; null si no hay sesión
begin
    -- El atleta intenta tocar campos del coach
    if usuario_id = old.atleta_id
        and (new.estado, new.calificacion, new.retroalimentacion) is distinct from (old.estado, old.calificacion, old.retroalimentacion) then
        raise exception 'El atleta no puede calificar su propia revisión' using errcode = '42501';
    end if;

    -- El coach intenta tocar campos del atleta
    if usuario_id = old.coach_id
        and (new.nota, new.vista_por_atleta) is distinct from (old.nota, old.vista_por_atleta) then
        raise exception 'El coach no puede editar la nota del atleta' using errcode = '42501';
    end if;

    -- La fecha de revisión la pone la base de datos, no el cliente
    if new.estado = 'revisada' and old.estado <> 'revisada' then
        new.revisada_en := now();
    elsif new.estado = 'pendiente' then
        new.revisada_en := null; -- Si el coach la regresa a pendiente, se borra la fecha
    end if;

    return new;
end;
$$;

create trigger validar_revision
    before update on public.revisiones
    for each row execute function privado.validar_revision();

-- 3. RPC
-- Funciones del esquema public que el frontend llama con supabase.rpc(). Solo authenticated puede
-- ejecutarlas (los permisos se dan en la migración de RLS).

-- RPC: SOLICITAR VÍNCULO
-- Uso desde el frontend: supabase.rpc('solicitar_vinculo', { codigo: 'A1B2C3D4' })
-- Pasos:
--   1. Comprueba que haya sesión.
--   2. Busca al dueño del código. Necesita security definer porque la RLS de perfiles no deja ver
--      perfiles ajenos; así se encuentra al otro usuario sin exponer la tabla completa.
--   3. Valida que el código exista, que no sea el propio y que sean un atleta y un coach.
--   4. Crea el vínculo 'pendiente', con el atleta y el coach en su columna y quién lo inició.
-- Es la única forma de crear vínculos: la tabla no tiene política de INSERT.
-- Devuelve el id del vínculo creado.
create or replace function public.solicitar_vinculo(codigo text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
    usuario_id uuid := (select auth.uid()); -- Quien solicita
    mi_rol public.rol_usuario; -- Rol de quien solicita
    otro_id uuid; -- Dueño del código
    otro_rol public.rol_usuario; -- Rol del dueño del código
    vinculo_id uuid; -- Vínculo creado
begin
    -- 1. Sesión obligatoria
    if usuario_id is null then
        raise exception 'Inicia sesión para vincularte' using errcode = '42501';
    end if;

    -- 2. Roles de los dos usuarios (el código se normaliza: sin espacios y en mayúsculas)
    select p.rol into mi_rol from public.perfiles p where p.id = usuario_id;
    select p.id, p.rol into otro_id, otro_rol from public.perfiles p where p.codigo_vinculo = upper(btrim(codigo));

    -- 3. Validar el código y que sean un atleta y un coach
    if otro_id is null or otro_id = usuario_id then
        raise exception 'Código no válido' using errcode = 'P0002'; -- P0002 = no encontrado
    end if;

    if mi_rol is null or otro_rol is null or mi_rol = otro_rol then
        raise exception 'El vínculo debe ser entre un atleta y un coach' using errcode = '22023'; -- 22023 = valor no válido
    end if;

    -- 4. Crear la solicitud (estado 'pendiente' por defecto)
    insert into public.vinculos (atleta_id, coach_id, iniciado_por)
    values (case when mi_rol = 'atleta' then usuario_id else otro_id end,
        case when mi_rol = 'coach' then usuario_id else otro_id end,
        usuario_id
    )
    returning id into vinculo_id;

    return vinculo_id;
exception
    -- El índice vinculos_sin_duplicados impide dos solicitudes pendientes o activas entre las mismas personas
    when unique_violation then
        raise exception 'Ya existe una solicitud o un vínculo activo con este usuario' using errcode = '23505';
end;
$$;

-- RPC: CREAR SIMULACRO HYROX
-- Uso desde el frontend:
--   supabase.rpc('crear_simulacro', { id, fecha, categoria, notas, tiempos_estaciones, splits_carrera, tiempos_roxzone })
-- Un simulacro HYROX tiene 8 tramos de carrera, 8 estaciones y 8 Roxzones (transiciones) = 24 tiempos.
-- Pasos:
--   1. Valida que cada lista traiga exactamente 8 tiempos.
--   2. Inserta el simulacro. Si ya existía ese id (reintento del modo offline), no hace nada más.
--   3. Convierte las 3 listas en 24 filas de simulacros_tramos y enlaza cada estación con su catálogo.
-- Todo ocurre en una transacción: o se guardan el simulacro y sus 24 tramos, o no se guarda nada.
-- Es security invoker: corre como el atleta, así que la RLS impide registrar simulacros a nombre de otro.
-- Idempotente: llamarla dos veces con el mismo id deja un solo simulacro (no duplica tramos).
create or replace function public.crear_simulacro(id uuid,
    fecha date,
    categoria public.categoria_hyrox,
    notas text,
    tiempos_estaciones integer[],
    splits_carrera integer[],
    tiempos_roxzone integer[]
)
returns uuid
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
    usuario_id uuid := (select auth.uid()); -- Atleta que registra
    nuevo_id uuid; -- Id insertado; queda en null si el simulacro ya existía
begin
    -- 1. Validar las 3 listas de tiempos
    if coalesce(array_length(tiempos_estaciones, 1), 0) <> 8
        or coalesce(array_length(splits_carrera, 1), 0) <> 8
        or coalesce(array_length(tiempos_roxzone, 1), 0) <> 8 then
        raise exception 'Cada lista de tiempos debe traer 8 valores' using errcode = '22023';
    end if;

    -- 2. Guardar el simulacro (los parámetros se escriben como crear_simulacro.x para no confundirlos con columnas)
    insert into public.simulacros (id, atleta_id, fecha, categoria, notas)
    values (crear_simulacro.id, usuario_id, crear_simulacro.fecha, crear_simulacro.categoria, crear_simulacro.notas)
    on conflict on constraint simulacros_pkey do nothing
    returning simulacros.id into nuevo_id;

    -- Reintento: el simulacro ya estaba guardado con sus tramos
    if nuevo_id is null then
        return crear_simulacro.id;
    end if;

    -- 3. Guardar los 24 tramos
    -- unnest ... with ordinality convierte cada lista en filas (tiempo, posición 1–8).
    -- Las tres listas se unen y, si el tramo es una estación, se busca la estación con el mismo número.
    insert into public.simulacros_tramos (simulacro_id, atleta_id, tipo_tramo, orden, estacion_id, tiempo_seg)
    select nuevo_id, usuario_id, t.tipo_tramo, t.orden, e.id, t.tiempo_seg
    from (
        select 'carrera'::public.tipo_tramo as tipo_tramo, o.orden::smallint as orden, o.tiempo_seg from unnest(splits_carrera) with ordinality as o (tiempo_seg, orden)
        union all
        select 'estacion', o.orden, o.tiempo_seg from unnest(tiempos_estaciones) with ordinality as o (tiempo_seg, orden)
        union all
        select 'roxzone', o.orden, o.tiempo_seg from unnest(tiempos_roxzone) with ordinality as o (tiempo_seg, orden)
    ) t
    left join public.estaciones_hyrox e on t.tipo_tramo = 'estacion' and e.numero = t.orden; -- Carrera y Roxzone quedan sin estación

    return nuevo_id;
end;
$$;

-- 4. VISTAS
-- Una vista es una consulta guardada con nombre: el frontend la lee igual que una tabla
-- (supabase.from('records_personales').select()), pero sus datos se calculan en cada consulta
-- a partir de las tablas. Así los récords o el historial nunca se desincronizan de los datos reales
-- y no hacen falta triggers para recalcularlos.
-- security_invoker = true: la vista se ejecuta con los permisos de quien la consulta, así que respeta
-- la RLS de las tablas que lee. Un atleta solo ve sus filas y un coach solo las de sus atletas activos.
-- Sin esta opción la vista correría como su dueño (postgres) y mostraría los datos de todos.

-- VISTA: RÉCORDS PERSONALES (pantalla Récords)
-- Una fila por atleta y ejercicio con su mejor peso (valor), la fecha en que lo logró
-- y el récord anterior (previo). Si es el primer registro, previo = valor.
-- Solo cuenta series completadas de sesiones completadas (los borradores no generan récords).
-- Pasos:
--   1. pesos_dia: el peso máximo de cada ejercicio en cada día.
--   2. mejores:   de esos días, el de mayor peso (si hay empate, el primero en lograrlo).
--   3. previo:    el mayor peso registrado en días anteriores al del récord.
create view public.records_personales
with (security_invoker = true)
as
-- 1. Mejor peso de cada ejercicio por día
with pesos_dia as
(
    select se.atleta_id, se.ejercicio_id, s.fecha, max(sr.peso_kg) as peso_kg
    from public.series sr
    join public.sesiones_ejercicios se on se.id = sr.sesion_ejercicio_id
    join public.sesiones s on s.id = se.sesion_id
    where sr.completada
        and s.estado = 'completada'
    group by se.atleta_id, se.ejercicio_id, s.fecha
),
-- 2. Día del récord: distinct on se queda con la primera fila de cada atleta–ejercicio según el order by
mejores as
(
    select distinct on (atleta_id, ejercicio_id) atleta_id, ejercicio_id, fecha, peso_kg
    from pesos_dia
    order by atleta_id, ejercicio_id, peso_kg desc, fecha
)
-- 3. Récord con el nombre del ejercicio y el récord anterior
select m.atleta_id,
    m.ejercicio_id,
    e.nombre,
    m.peso_kg as valor,
    coalesce((select max(p.peso_kg) from pesos_dia p where p.atleta_id = m.atleta_id and p.ejercicio_id = m.ejercicio_id and p.fecha < m.fecha), m.peso_kg) as previo,
    m.fecha
from mejores m
join public.ejercicios e on e.id = m.ejercicio_id;

-- VISTA: ÚLTIMA VEZ (pantalla Hoy)
-- Una fila por atleta y ejercicio con lo que hizo la última vez: fecha, número de series completadas
-- y las reps y el peso de su última serie. El frontend la usa para precargar la sesión del día
-- ("Última vez: 4 × 8 · 80 kg").
-- distinct on + order by: de todas las series del ejercicio se queda con la más reciente
-- (fecha más nueva, luego la sesión completada más tarde, luego la serie con número más alto).
create view public.ultimos_ejercicios
with (security_invoker = true)
as
select distinct on (se.atleta_id, se.ejercicio_id)
    se.atleta_id,
    se.ejercicio_id,
    s.fecha,
    (select count(*) from public.series x where x.sesion_ejercicio_id = se.id and x.completada) as series, -- Series completadas ese día
    sr.reps,
    sr.peso_kg
from public.sesiones_ejercicios se
join public.sesiones s on s.id = se.sesion_id and s.estado = 'completada'
join public.series sr on sr.sesion_ejercicio_id = se.id and sr.completada
order by se.atleta_id, se.ejercicio_id, s.fecha desc, s.completada_en desc, sr.numero desc;

-- VISTA: RESUMEN DE SIMULACROS (KPIs y Analytics de HYROX)
-- Una fila por simulacro con el tiempo total y los subtotales de carrera, estaciones y Roxzone.
-- Suma los 24 tramos; "filter (where ...)" suma solo los tramos de ese tipo.
-- Agrupar por s.id basta para mostrar las demás columnas de simulacros, porque id es su clave primaria.
create view public.simulacros_resumen
with (security_invoker = true)
as
select s.id,
    s.atleta_id,
    s.fecha,
    s.categoria,
    s.notas,
    sum(t.tiempo_seg) as total_seg,
    sum(t.tiempo_seg) filter (where t.tipo_tramo = 'carrera') as carrera_seg,
    sum(t.tiempo_seg) filter (where t.tipo_tramo = 'estacion') as estaciones_seg,
    sum(t.tiempo_seg) filter (where t.tipo_tramo = 'roxzone') as roxzone_seg
from public.simulacros s
join public.simulacros_tramos t on t.simulacro_id = s.id
group by s.id;

-- VISTA: HISTORIAL DE ACTIVIDADES (pantalla Historial)
-- Junta en una sola lista las tres clases de entrenamiento con columnas comunes:
--   fuerza  → sesiones completadas (duración en minutos convertida a segundos);
--   running → carreras (con distancia);
--   hyrox   → simulacros (la duración es el tiempo total de simulacros_resumen).
-- union all apila los tres resultados; las columnas que no aplican a un tipo van en null.
-- El frontend la ordena por fecha: supabase.from('historial_actividades').select().order('fecha', { ascending: false })
create view public.historial_actividades
with (security_invoker = true)
as
-- Fuerza
select s.id, s.atleta_id, 'fuerza' as tipo, s.fecha, s.titulo, s.duracion_min * 60 as duracion_seg, s.sensaciones, null::numeric as distancia_km, s.notas
from public.sesiones s
where s.estado = 'completada'
union all
-- Running
select c.id, c.atleta_id, 'running', c.fecha, c.titulo, c.duracion_seg, c.sensaciones, c.distancia_km, c.notas
from public.carreras c
union all
-- HYROX
select r.id, r.atleta_id, 'hyrox', r.fecha, 'Simulacro HYROX', r.total_seg, null, null, r.notas
from public.simulacros_resumen r;
