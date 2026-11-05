-- VERIFICACIÓN DE LA SEMILLA (npm run semilla)
-- No cambia nada: la sección 1 corre dentro de BEGIN … ROLLBACK y las demás son SELECT.
-- El SQL Editor de Supabase muestra solo el resultado de la última sentencia: selecciona cada sección y usa "Run selected".
-- Usuarios de la semilla: los de auth.users con correo @example.com.


-- SECCIÓN 1: RLS CON SESIONES DE LA SEMILLA
-- Si algo falla se detiene con "FALLÓ: …"; si todo pasa termina sin error en el ROLLBACK.
begin;

-- Sesión de atleta01: solo ve sus propias filas
select set_config('request.jwt.claims', json_build_object('sub', u.id, 'role', 'authenticated')::text, true)
from auth.users u
where u.email = 'atleta01@example.com';

set local role authenticated;

do $$
begin
    if (select count(*) from public.sesiones) = 0 then
        raise exception 'FALLÓ: atleta01 no ve sus propias sesiones';
    end if;

    if (select count(*) from public.sesiones where atleta_id <> auth.uid())
        + (select count(*) from public.carreras where atleta_id <> auth.uid())
        + (select count(*) from public.registros_peso where atleta_id <> auth.uid())
        + (select count(*) from public.fotos_progreso where atleta_id <> auth.uid()) <> 0 then
        raise exception 'FALLÓ: atleta01 ve datos de otro atleta';
    end if;
end;
$$;

reset role;

-- Sesión de coach01: solo ve a su atleta (vínculo activo con atleta01)
select set_config('request.jwt.claims', json_build_object('sub', u.id, 'role', 'authenticated')::text, true)
from auth.users u
where u.email = 'coach01@example.com';

set local role authenticated;

do $$
begin
    if (select count(distinct atleta_id) from public.sesiones) <> 1 then
        raise exception 'FALLÓ: coach01 debe ver las sesiones de un solo atleta';
    end if;

    if exists (select 1 from public.sesiones s where s.atleta_id not in (select v.atleta_id from public.vinculos v where v.coach_id = auth.uid() and v.estado = 'activa')) then
        raise exception 'FALLÓ: coach01 ve sesiones de un atleta que no es suyo';
    end if;
end;
$$;

reset role;
rollback;


-- SECCIÓN 2: USUARIOS Y VÍNCULOS 1 A 1
-- Esperado: todas las filas con ok = true.
with semilla as
(
    select u.id, p.rol
    from auth.users u
    join public.perfiles p on p.id = u.id
    where u.email like '%@example.com'
),
vinculos_semilla as
(
    select v.*
    from public.vinculos v
    where v.atleta_id in (select id from semilla)
)
select revision, esperado, obtenido, esperado = obtenido as ok
from (
    select 'atletas' as revision, 10 as esperado, (select count(*) from semilla where rol = 'atleta')::int as obtenido
    union all select 'coaches', 10, (select count(*) from semilla where rol = 'coach')::int
    union all select 'vínculos activos', 10, (select count(*) from vinculos_semilla where estado = 'activa')::int
    union all select 'atletas distintos en vínculos', 10, (select count(distinct atleta_id) from vinculos_semilla)::int
    union all select 'coaches distintos en vínculos', 10, (select count(distinct coach_id) from vinculos_semilla)::int
    union all select 'vínculos con coach fuera de la semilla', 0, (select count(*) from vinculos_semilla where coach_id not in (select id from semilla))::int
    union all select 'onboarding pendiente', 0, (select count(*) from public.perfiles where id in (select id from semilla) and not onboarding_completado)::int
) r;


-- SECCIÓN 3: FILAS POR USUARIO
-- Esperado: cada atleta con historial de 12 semanas; cada coach con mensajes, comentarios y avisos.
select u.email,
    p.rol,
    (select count(*) from public.registros_peso x where x.atleta_id = u.id) as pesos,
    (select count(*) from public.rutinas x where x.propietario_id = u.id) as rutinas,
    (select count(*) from public.sesiones x where x.atleta_id = u.id) as sesiones,
    (select count(*) from public.series x where x.atleta_id = u.id) as series,
    (select count(*) from public.carreras x where x.atleta_id = u.id) as carreras,
    (select count(*) from public.carreras_programadas x where x.atleta_id = u.id) as programadas,
    (select count(*) from public.metas_running x where x.atleta_id = u.id) as metas,
    (select count(*) from public.simulacros x where x.atleta_id = u.id) as simulacros,
    (select count(*) from public.escaneos x where x.atleta_id = u.id) as escaneos,
    (select count(*) from public.fotos_progreso x where x.atleta_id = u.id) as fotos,
    (select count(*) from public.revisiones x where x.atleta_id = u.id or x.coach_id = u.id) as revisiones,
    (select count(*) from public.revisiones_comentarios x where x.autor_id = u.id) as comentarios,
    (select count(*) from public.mensajes x where x.autor_id = u.id) as mensajes_enviados,
    (select count(*) from public.avisos_vistos x where x.coach_id = u.id) as avisos_vistos
from auth.users u
join public.perfiles p on p.id = u.id
where u.email like '%@example.com'
order by p.rol, u.email;


-- SECCIÓN 4: FILAS POR TABLA Y COLUMNAS EN NULL FUERA DE LAS EXCEPCIONES
-- Una fila por tabla con su total y las columnas que tienen null sin estar en la lista de excepciones.
-- Esperado: columnas_en_null vacía en todas las tablas.
-- Excepciones (las mismas de scripts/semilla.ts):
--   ejercicios.propietario_id, rutinas.propietario_id, rutinas.plantilla_origen_id, rutinas_dias.propietario_id,
--   rutinas_ejercicios.propietario_id   → null = catálogo o plantilla del sistema
--   metas_running.periodo y distancia_km → CHECK: la meta de tiempo no lleva periodo; la de km o carreras no lleva distancia
--   simulacros_tramos.estacion_id        → CHECK: solo los tramos de estación la llevan
--   vinculos.finalizado_en               → el vínculo sigue activo
--   sesiones_ejercicios.escaneo_id       → solo los ejercicios agregados desde un escaneo
with tablas (tabla, filtro) as
(
    values
        ('perfiles', 'id in (select id from auth.users where email like ''%@example.com'')'),
        ('perfiles_atleta', 'id in (select id from auth.users where email like ''%@example.com'')'),
        ('perfiles_coach', 'id in (select id from auth.users where email like ''%@example.com'')'),
        ('perfiles_disciplinas', 'atleta_id in (select id from auth.users where email like ''%@example.com'')'),
        ('registros_peso', 'atleta_id in (select id from auth.users where email like ''%@example.com'')'),
        ('estaciones_hyrox', 'true'),
        ('maquinas', 'true'),
        ('maquinas_ejercicios', 'true'),
        ('ejercicios', 'propietario_id is null or propietario_id in (select id from auth.users where email like ''%@example.com'')'),
        ('rutinas', 'propietario_id is null or propietario_id in (select id from auth.users where email like ''%@example.com'')'),
        ('rutinas_dias', 'propietario_id is null or propietario_id in (select id from auth.users where email like ''%@example.com'')'),
        ('rutinas_ejercicios', 'propietario_id is null or propietario_id in (select id from auth.users where email like ''%@example.com'')'),
        ('escaneos', 'atleta_id in (select id from auth.users where email like ''%@example.com'')'),
        ('sesiones', 'atleta_id in (select id from auth.users where email like ''%@example.com'')'),
        ('sesiones_ejercicios', 'atleta_id in (select id from auth.users where email like ''%@example.com'')'),
        ('series', 'atleta_id in (select id from auth.users where email like ''%@example.com'')'),
        ('carreras', 'atleta_id in (select id from auth.users where email like ''%@example.com'')'),
        ('carreras_programadas', 'atleta_id in (select id from auth.users where email like ''%@example.com'')'),
        ('metas_running', 'atleta_id in (select id from auth.users where email like ''%@example.com'')'),
        ('simulacros', 'atleta_id in (select id from auth.users where email like ''%@example.com'')'),
        ('simulacros_tramos', 'atleta_id in (select id from auth.users where email like ''%@example.com'')'),
        ('fotos_progreso', 'atleta_id in (select id from auth.users where email like ''%@example.com'')'),
        ('vinculos', 'atleta_id in (select id from auth.users where email like ''%@example.com'')'),
        ('revisiones', 'atleta_id in (select id from auth.users where email like ''%@example.com'')'),
        ('revisiones_comentarios', 'autor_id in (select id from auth.users where email like ''%@example.com'')'),
        ('mensajes', 'autor_id in (select id from auth.users where email like ''%@example.com'')'),
        ('avisos_vistos', 'coach_id in (select id from auth.users where email like ''%@example.com'')')
),
excepciones (columna) as
(
    values ('ejercicios.propietario_id'), ('rutinas.propietario_id'), ('rutinas.plantilla_origen_id'), ('rutinas_dias.propietario_id'),
        ('rutinas_ejercicios.propietario_id'), ('metas_running.periodo'), ('metas_running.distancia_km'), ('simulacros_tramos.estacion_id'),
        ('vinculos.finalizado_en'), ('sesiones_ejercicios.escaneo_id')
),
-- query_to_xml ejecuta un conteo armado como texto; así se revisan todas las columnas sin escribir una consulta por cada una
nulos as
(
    select t.tabla,
        c.column_name,
        (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from public.%I where %I is null and (%s)', t.tabla, c.column_name, t.filtro), false, true, '')))[1]::text::int as n
    from tablas t
    join information_schema.columns c on c.table_schema = 'public' and c.table_name = t.tabla and c.is_nullable = 'YES'
    where t.tabla || '.' || c.column_name not in (select columna from excepciones)
)
select t.tabla,
    (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from public.%I where %s', t.tabla, t.filtro), false, true, '')))[1]::text::int as filas,
    coalesce((select string_agg(n.column_name || ' (' || n.n || ')', ', ') from nulos n where n.tabla = t.tabla and n.n > 0), '') as columnas_en_null
from tablas t
order by t.tabla;
