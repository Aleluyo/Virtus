-- SEGURIDAD
-- Hay tres capas, y cada petición del frontend tiene que pasar las tres:
--   1. Permisos (GRANT / REVOKE): qué puede hacer cada rol de Postgres con cada tabla, columna o función.
--   2. RLS (Row Level Security): qué FILAS puede ver o modificar cada usuario. Con la RLS activada,
--      una tabla sin política no deja ver ni tocar nada; cada política abre un acceso concreto.
--   3. Triggers y restricciones (migraciones 2 y 3): reglas sobre los valores (rol inmutable, estados...).
--
-- Cómo leer una política:
--   create policy "nombre" on tabla for <operación> to authenticated
--   using (condición)        → filas que el usuario puede ver, editar o borrar (las demás no existen para él).
--   with check (condición)   → cómo debe quedar una fila nueva o editada; si no se cumple, da error.
-- Un SELECT o un UPDATE sobre filas ajenas no da error: simplemente devuelve o modifica 0 filas.
-- Un INSERT o un UPDATE que deja una fila que no cumple el with check sí da error.

-- PERMISOS BASE
-- Supabase concede ALL a anon y authenticated en todo lo nuevo de public. El sitio público no lee la BD.
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from public, anon;
revoke all on all functions in schema privado from public, anon;

-- TRUNCATE ignora la RLS; REFERENCES y TRIGGER no los necesita el cliente
revoke truncate, references, trigger on all tables in schema public from authenticated;

-- Funciones que el cliente sí puede ejecutar
grant execute on function privado.atletas_del_coach() to authenticated;
grant execute on function privado.coach_activo() to authenticated;
grant execute on function public.solicitar_vinculo(text) to authenticated;
grant execute on function public.crear_simulacro(uuid, date, public.categoria_hyrox, text, integer[], integer[], integer[]) to authenticated;

-- Permisos por columna (RLS filtra filas, no columnas)
-- perfiles: el perfil lo crea el trigger de alta y se borra con la cuenta; codigo_vinculo no se edita
revoke insert, update, delete on public.perfiles from authenticated;
grant update (nombre, avatar_ruta, rol, unidades, onboarding_completado) on public.perfiles to authenticated;

-- vinculos: se crean con solicitar_vinculo(); el cliente solo cambia el estado (el trigger valida el cambio)
revoke insert, update, delete on public.vinculos from authenticated;
grant update (estado) on public.vinculos to authenticated;

-- revisiones: el atleta no envía estado ni calificación; revisada_en la pone el trigger
revoke insert, update on public.revisiones from authenticated;
grant insert (id, atleta_id, coach_id, ejercicio_id, sesion_id, video_ruta, peso_kg, reps, nota) on public.revisiones to authenticated;
grant update (nota, vista_por_atleta, estado, calificacion, retroalimentacion) on public.revisiones to authenticated;

-- mensajes: solo se marca como leído
revoke update on public.mensajes from authenticated;
grant update (leido_en) on public.mensajes to authenticated;

-- Catálogos: solo lectura (los escribe el seed o una migración)
revoke insert, update, delete on public.maquinas, public.maquinas_ejercicios, public.estaciones_hyrox from authenticated;

-- ACTIVAR RLS EN TODAS LAS TABLAS
do $$
declare
    tabla_val record;
begin
    for tabla_val in select t.tablename from pg_tables t where t.schemaname = 'public'
    loop
        execute format('alter table public.%I enable row level security', tabla_val.tablename);
    end loop;
end;
$$;

-- CUENTA Y PERFIL
-- Perfil propio, o el del otro extremo de un vínculo pendiente o activo (para mostrar solicitudes y atletas)
create policy "perfiles: leer propio o vinculado" on public.perfiles for select to authenticated
using (id = (select auth.uid())
    or exists (select 1 from public.vinculos v
        where v.estado in ('pendiente', 'activa')
            and ((v.atleta_id = (select auth.uid()) and v.coach_id = perfiles.id)
                or (v.coach_id = (select auth.uid()) and v.atleta_id = perfiles.id))));

create policy "perfiles: editar propio" on public.perfiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "perfiles_atleta: leer propio o como coach" on public.perfiles_atleta for select to authenticated
using (id = (select auth.uid()) or id in (select privado.atletas_del_coach()));

-- La rutina activa debe ser propia o una plantilla
create policy "perfiles_atleta: editar propio" on public.perfiles_atleta for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid())
    and (rutina_activa_id is null
        or exists (select 1 from public.rutinas r where r.id = rutina_activa_id and (r.propietario_id is null or r.propietario_id = (select auth.uid())))));

create policy "perfiles_coach: leer propio o el de mi coach" on public.perfiles_coach for select to authenticated
using (id = (select auth.uid())
    or exists (select 1 from public.vinculos v
        where v.estado in ('pendiente', 'activa')
            and v.atleta_id = (select auth.uid())
            and v.coach_id = perfiles_coach.id));

create policy "perfiles_coach: editar propio" on public.perfiles_coach for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- DATOS DEL ATLETA QUE EL COACH LEE
-- Atleta: CRUD propio. Coach con vínculo activo: solo lectura.
do $$
declare
    tabla_val text;
begin
    foreach tabla_val in array array['perfiles_disciplinas', 'registros_peso', 'series', 'carreras', 'simulacros', 'simulacros_tramos']
    loop
        execute format('create policy %I on public.%I for select to authenticated using (atleta_id = (select auth.uid()) or atleta_id in (select privado.atletas_del_coach()))', tabla_val || ': leer propio o como coach', tabla_val);
        execute format('create policy %I on public.%I for insert to authenticated with check (atleta_id = (select auth.uid()))', tabla_val || ': crear propio', tabla_val);
        execute format('create policy %I on public.%I for update to authenticated using (atleta_id = (select auth.uid())) with check (atleta_id = (select auth.uid()))', tabla_val || ': editar propio', tabla_val);
        execute format('create policy %I on public.%I for delete to authenticated using (atleta_id = (select auth.uid()))', tabla_val || ': borrar propio', tabla_val);
    end loop;
end;
$$;

-- Sesiones: el día de rutina debe ser propio o de una plantilla
create policy "sesiones: leer propio o como coach" on public.sesiones for select to authenticated
using (atleta_id = (select auth.uid()) or atleta_id in (select privado.atletas_del_coach()));

create policy "sesiones: crear propio" on public.sesiones for insert to authenticated
with check (atleta_id = (select auth.uid())
    and (rutina_dia_id is null
        or exists (select 1 from public.rutinas_dias d where d.id = rutina_dia_id and (d.propietario_id is null or d.propietario_id = (select auth.uid())))));

create policy "sesiones: editar propio" on public.sesiones for update to authenticated
using (atleta_id = (select auth.uid()))
with check (atleta_id = (select auth.uid())
    and (rutina_dia_id is null
        or exists (select 1 from public.rutinas_dias d where d.id = rutina_dia_id and (d.propietario_id is null or d.propietario_id = (select auth.uid())))));

create policy "sesiones: borrar propio" on public.sesiones for delete to authenticated
using (atleta_id = (select auth.uid()));

-- Ejercicios de la sesión: ejercicio del sistema o propio, y escaneo propio
create policy "sesiones_ejercicios: leer propio o como coach" on public.sesiones_ejercicios for select to authenticated
using (atleta_id = (select auth.uid()) or atleta_id in (select privado.atletas_del_coach()));

create policy "sesiones_ejercicios: crear propio" on public.sesiones_ejercicios for insert to authenticated
with check (atleta_id = (select auth.uid())
    and exists (select 1 from public.ejercicios e where e.id = ejercicio_id and (e.propietario_id is null or e.propietario_id = (select auth.uid())))
    and (escaneo_id is null or exists (select 1 from public.escaneos x where x.id = escaneo_id and x.atleta_id = (select auth.uid()))));

create policy "sesiones_ejercicios: editar propio" on public.sesiones_ejercicios for update to authenticated
using (atleta_id = (select auth.uid()))
with check (atleta_id = (select auth.uid())
    and exists (select 1 from public.ejercicios e where e.id = ejercicio_id and (e.propietario_id is null or e.propietario_id = (select auth.uid())))
    and (escaneo_id is null or exists (select 1 from public.escaneos x where x.id = escaneo_id and x.atleta_id = (select auth.uid()))));

create policy "sesiones_ejercicios: borrar propio" on public.sesiones_ejercicios for delete to authenticated
using (atleta_id = (select auth.uid()));

-- DATOS PRIVADOS DEL ATLETA (el coach no los ve)
do $$
declare
    tabla_val text;
begin
    foreach tabla_val in array array['carreras_programadas', 'metas_running']
    loop
        execute format('create policy %I on public.%I for all to authenticated using (atleta_id = (select auth.uid())) with check (atleta_id = (select auth.uid()))', tabla_val || ': solo el dueño', tabla_val);
    end loop;
end;
$$;

-- Fotos y escaneos: además, el archivo debe estar en la carpeta del dueño en Storage
create policy "fotos_progreso: solo el dueño" on public.fotos_progreso for all to authenticated
using (atleta_id = (select auth.uid()))
with check (atleta_id = (select auth.uid()) and split_part(foto_ruta, '/', 1) = (select auth.uid())::text);

create policy "escaneos: solo el dueño" on public.escaneos for all to authenticated
using (atleta_id = (select auth.uid()))
with check (atleta_id = (select auth.uid()) and split_part(foto_ruta, '/', 1) = (select auth.uid())::text);

-- CATÁLOGOS
create policy "maquinas: leer" on public.maquinas for select to authenticated using (true);
create policy "maquinas_ejercicios: leer" on public.maquinas_ejercicios for select to authenticated using (true);
create policy "estaciones_hyrox: leer" on public.estaciones_hyrox for select to authenticated using (true);

-- Ejercicios del sistema, propios o de mis atletas (para ver su historial)
create policy "ejercicios: leer sistema, propios o como coach" on public.ejercicios for select to authenticated
using (propietario_id is null or propietario_id = (select auth.uid()) or propietario_id in (select privado.atletas_del_coach()));

create policy "ejercicios: crear propio" on public.ejercicios for insert to authenticated
with check (propietario_id = (select auth.uid()));

create policy "ejercicios: editar propio" on public.ejercicios for update to authenticated
using (propietario_id = (select auth.uid()))
with check (propietario_id = (select auth.uid()));

create policy "ejercicios: borrar propio" on public.ejercicios for delete to authenticated
using (propietario_id = (select auth.uid()));

-- RUTINAS
-- Plantillas (propietario null) para todos; propias; y las de mis atletas como coach
do $$
declare
    tabla_val text;
begin
    foreach tabla_val in array array['rutinas', 'rutinas_dias', 'rutinas_ejercicios']
    loop
        execute format('create policy %I on public.%I for select to authenticated using (propietario_id is null or propietario_id = (select auth.uid()) or propietario_id in (select privado.atletas_del_coach()))', tabla_val || ': leer plantillas, propias o como coach', tabla_val);
        execute format('create policy %I on public.%I for delete to authenticated using (propietario_id = (select auth.uid()))', tabla_val || ': borrar propio', tabla_val);
    end loop;

    foreach tabla_val in array array['rutinas', 'rutinas_dias']
    loop
        execute format('create policy %I on public.%I for insert to authenticated with check (propietario_id = (select auth.uid()))', tabla_val || ': crear propio', tabla_val);
        execute format('create policy %I on public.%I for update to authenticated using (propietario_id = (select auth.uid())) with check (propietario_id = (select auth.uid()))', tabla_val || ': editar propio', tabla_val);
    end loop;
end;
$$;

create policy "rutinas_ejercicios: crear propio" on public.rutinas_ejercicios for insert to authenticated
with check (propietario_id = (select auth.uid())
    and exists (select 1 from public.ejercicios e where e.id = ejercicio_id and (e.propietario_id is null or e.propietario_id = (select auth.uid()))));

create policy "rutinas_ejercicios: editar propio" on public.rutinas_ejercicios for update to authenticated
using (propietario_id = (select auth.uid()))
with check (propietario_id = (select auth.uid())
    and exists (select 1 from public.ejercicios e where e.id = ejercicio_id and (e.propietario_id is null or e.propietario_id = (select auth.uid()))));

-- COACH
-- Vínculos: se crean con solicitar_vinculo(); cada parte ve y cambia el estado de los suyos
create policy "vinculos: leer propios" on public.vinculos for select to authenticated
using ((select auth.uid()) in (atleta_id, coach_id));

create policy "vinculos: cambiar estado de propios" on public.vinculos for update to authenticated
using ((select auth.uid()) in (atleta_id, coach_id))
with check ((select auth.uid()) in (atleta_id, coach_id));

-- Revisiones: el coach asignado solo las ve mientras el vínculo siga activo
create policy "revisiones: leer propias o asignadas" on public.revisiones for select to authenticated
using (atleta_id = (select auth.uid())
    or (coach_id = (select auth.uid()) and atleta_id in (select privado.atletas_del_coach())));

-- Se envía al coach activo, con un video de la carpeta propia, un ejercicio visible y una sesión propia
create policy "revisiones: crear para mi coach activo" on public.revisiones for insert to authenticated
with check (atleta_id = (select auth.uid())
    and coach_id = (select privado.coach_activo())
    and split_part(video_ruta, '/', 1) = (select auth.uid())::text
    and exists (select 1 from public.ejercicios e where e.id = ejercicio_id and (e.propietario_id is null or e.propietario_id = (select auth.uid())))
    and (sesion_id is null or exists (select 1 from public.sesiones s where s.id = sesion_id and s.atleta_id = (select auth.uid()))));

create policy "revisiones: editar propias o asignadas" on public.revisiones for update to authenticated
using (atleta_id = (select auth.uid())
    or (coach_id = (select auth.uid()) and atleta_id in (select privado.atletas_del_coach())))
with check (atleta_id = (select auth.uid())
    or (coach_id = (select auth.uid()) and atleta_id in (select privado.atletas_del_coach())));

create policy "revisiones: borrar propia pendiente" on public.revisiones for delete to authenticated
using (atleta_id = (select auth.uid()) and estado = 'pendiente');

-- Comentarios: los ve quien ve la revisión; los escribe solo el coach asignado
create policy "revisiones_comentarios: leer si veo la revisión" on public.revisiones_comentarios for select to authenticated
using (exists (select 1 from public.revisiones r where r.id = revision_id));

create policy "revisiones_comentarios: coach asignado crea" on public.revisiones_comentarios for insert to authenticated
with check (autor_id = (select auth.uid())
    and exists (select 1 from public.revisiones r where r.id = revision_id and r.coach_id = (select auth.uid())));

create policy "revisiones_comentarios: coach asignado edita" on public.revisiones_comentarios for update to authenticated
using (autor_id = (select auth.uid()) and exists (select 1 from public.revisiones r where r.id = revision_id and r.coach_id = (select auth.uid())))
with check (autor_id = (select auth.uid()) and exists (select 1 from public.revisiones r where r.id = revision_id and r.coach_id = (select auth.uid())));

create policy "revisiones_comentarios: coach asignado borra" on public.revisiones_comentarios for delete to authenticated
using (autor_id = (select auth.uid()) and exists (select 1 from public.revisiones r where r.id = revision_id and r.coach_id = (select auth.uid())));

-- Mensajes: se leen en cualquier vínculo propio y se escriben solo si está activo
create policy "mensajes: leer de mis vínculos" on public.mensajes for select to authenticated
using (exists (select 1 from public.vinculos v where v.id = vinculo_id));

create policy "mensajes: escribir en vínculo activo" on public.mensajes for insert to authenticated
with check (autor_id = (select auth.uid())
    and exists (select 1 from public.vinculos v where v.id = vinculo_id and v.estado = 'activa'));

create policy "mensajes: marcar leído el recibido" on public.mensajes for update to authenticated
using (autor_id <> (select auth.uid()) and exists (select 1 from public.vinculos v where v.id = vinculo_id))
with check (autor_id <> (select auth.uid()) and exists (select 1 from public.vinculos v where v.id = vinculo_id));

create policy "avisos_vistos: solo el coach dueño" on public.avisos_vistos for all to authenticated
using (coach_id = (select auth.uid()))
with check (coach_id = (select auth.uid()));
