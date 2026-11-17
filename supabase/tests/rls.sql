-- PRUEBAS DE SEGURIDAD
-- Atleta A (con coach C), atleta B (ajeno), coach C (vinculado con A), coach D (sin vínculo) y anon.
-- Todo corre en una transacción que termina en ROLLBACK: se puede ejecutar en virtus-dev sin dejar datos.
-- Si algo falla, se detiene con "FALLÓ: ..."; si todo pasa, el último aviso es "TODAS LAS PRUEBAS PASARON".

begin;

-- FUNCIONES DE PRUEBA
-- Simula la sesión del usuario indicado (rol authenticated con su JWT)
create function pg_temp.como(usuario_id uuid)
returns void
language plpgsql
as $$
begin
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', usuario_id, 'role', 'authenticated')::text, true);
end;
$$;

create function pg_temp.verifica(condicion boolean, mensaje text)
returns void
language plpgsql
as $$
begin
    if condicion is not true then
        raise exception 'FALLÓ: %', mensaje;
    end if;

    raise notice 'ok: %', mensaje;
end;
$$;

-- La sentencia debe lanzar un error (RLS, permiso, constraint o trigger)
create function pg_temp.debe_fallar(sentencia text, mensaje text)
returns void
language plpgsql
as $$
begin
    begin
        execute sentencia;
    exception
        when others then
            raise notice 'ok: % (%)', mensaje, sqlerrm;

            return;
    end;

    raise exception 'FALLÓ (no dio error): %', mensaje;
end;
$$;

-- Filas afectadas por un UPDATE / DELETE (la RLS filtra en silencio, sin error)
create function pg_temp.filas(sentencia text)
returns integer
language plpgsql
as $$
declare
    total_val integer;
begin
    execute sentencia;
    get diagnostics total_val = row_count;

    return total_val;
end;
$$;


-- 1. REVISIÓN ESTÁTICA DEL ESQUEMA
select pg_temp.verifica(not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
), 'RLS activada en todas las tablas de public');

select pg_temp.verifica((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r') = 30, 'hay 30 tablas');

select pg_temp.verifica(not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
        and not exists (select 1 from pg_policy p where p.polrelid = c.oid)
), 'cada tabla tiene al menos una política');

select pg_temp.verifica(not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'v')
        and (has_table_privilege('anon', c.oid, 'select') or has_table_privilege('anon', c.oid, 'insert')
            or has_table_privilege('anon', c.oid, 'update') or has_table_privilege('anon', c.oid, 'delete'))
), 'anon no tiene permisos sobre tablas ni vistas');

select pg_temp.verifica(not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and has_table_privilege('authenticated', c.oid, 'truncate')
), 'authenticated no puede hacer TRUNCATE (ignora la RLS)');

select pg_temp.verifica(not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'privado') and has_function_privilege('anon', p.oid, 'execute')
), 'anon no ejecuta ninguna función');

select pg_temp.verifica(not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'privado') and p.prorettype = 'trigger'::regtype and has_function_privilege('authenticated', p.oid, 'execute')
), 'authenticated no ejecuta funciones de trigger');

select pg_temp.verifica(not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'privado')
        and not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%')
), 'todas las funciones fijan search_path');

select pg_temp.verifica(not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'v'
        and not coalesce('security_invoker=true' = any (c.reloptions), false)
), 'todas las vistas usan security_invoker');

select pg_temp.verifica((select count(*) from storage.buckets where not public and id in ('videos_tecnica', 'fotos_progreso', 'escaneos')) = 3, 'los 3 buckets existen y son privados');

-- 2. DATOS BASE (como postgres)
insert into public.estaciones_hyrox (numero, nombre, detalle, unidad)
select n, 'Estación ' || n, '', 'erg' from generate_series(1, 8) n;

insert into public.ejercicios (id, nombre) values ('e0000000-0000-0000-0000-000000000001', 'Sentadilla');
insert into public.rutinas (id, nombre) values ('f0000000-0000-0000-0000-000000000001', 'Plantilla fuerza');
insert into public.rutinas_dias (id, rutina_id, orden, tipo_dia, titulo) values ('f1000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 1, 'fuerza', 'Día 1');

insert into auth.users (id, email, raw_user_meta_data)
values ('aaaaaaaa-0000-0000-0000-000000000001', 'a@prueba.mx', '{"nombre": "Atleta A", "rol": "atleta"}'),
    ('bbbbbbbb-0000-0000-0000-000000000002', 'b@prueba.mx', '{"nombre": "Atleta B", "rol": "atleta"}'),
    ('cccccccc-0000-0000-0000-000000000003', 'c@prueba.mx', '{"nombre": "Coach C", "rol": "coach"}'),
    ('dddddddd-0000-0000-0000-000000000004', 'd@prueba.mx', '{"nombre": "Coach D", "rol": "coach"}');

select pg_temp.verifica((select count(*) from public.perfiles) = 4, 'el alta en auth.users crea un perfil por cuenta');

-- Códigos de vinculación para usarlos como cada usuario
create temp table codigos as select id, codigo_vinculo from public.perfiles;
grant select on codigos to authenticated;

-- 3. ROL
-- El registro fija el rol desde options.data de signUp, crea el subtipo y copia el rol a app_metadata
select pg_temp.verifica((select rol from public.perfiles where id = 'aaaaaaaa-0000-0000-0000-000000000001') = 'atleta'
    and exists (select 1 from public.perfiles_atleta where id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'el registro de un atleta crea su perfil y su subtipo');
select pg_temp.verifica((select rol from public.perfiles where id = 'cccccccc-0000-0000-0000-000000000003') = 'coach'
    and exists (select 1 from public.perfiles_coach where id = 'cccccccc-0000-0000-0000-000000000003')
    and not exists (select 1 from public.perfiles_atleta where id = 'cccccccc-0000-0000-0000-000000000003'), 'el registro de un coach crea solo el subtipo coach');
select pg_temp.verifica((select raw_app_meta_data ->> 'rol' from auth.users where id = 'cccccccc-0000-0000-0000-000000000003') = 'coach'
    and (select raw_app_meta_data ->> 'rol' from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000001') = 'atleta', 'el rol se copia a app_metadata');

-- Cualquier valor que no sea exactamente 'coach' da atleta (se borran enseguida para no alterar las demás pruebas)
insert into auth.users (id, email, raw_user_meta_data)
values ('eeeeeeee-0000-0000-0000-000000000005', 'e@prueba.mx', '{"rol": "admin"}'),
    ('ffffffff-0000-0000-0000-000000000006', 'f@prueba.mx', '{"rol": "Coach"}'),
    ('99999999-0000-0000-0000-000000000007', 'g@prueba.mx', '{}');
select pg_temp.verifica((select count(*) from public.perfiles p join auth.users u on u.id = p.id
    where p.id in ('eeeeeeee-0000-0000-0000-000000000005', 'ffffffff-0000-0000-0000-000000000006', '99999999-0000-0000-0000-000000000007')
        and p.rol = 'atleta' and u.raw_app_meta_data ->> 'rol' = 'atleta'
        and exists (select 1 from public.perfiles_atleta a where a.id = p.id)) = 3, 'un rol desconocido, en mayúsculas o ausente da atleta');
delete from auth.users where id in ('eeeeeeee-0000-0000-0000-000000000005', 'ffffffff-0000-0000-0000-000000000006', '99999999-0000-0000-0000-000000000007');

select pg_temp.verifica(not has_column_privilege('authenticated', 'public.perfiles', 'rol', 'update'), 'authenticated no tiene UPDATE sobre perfiles.rol');

select pg_temp.como('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.debe_fallar($$update public.perfiles set rol = 'coach' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, 'el usuario no puede cambiar su propio rol');
select pg_temp.debe_fallar($$update public.perfiles set rol = 'atleta' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, 'ni reescribir su propio rol con el mismo valor');
select pg_temp.verifica(pg_temp.filas($$update public.perfiles set nombre = 'Atleta A' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$$) = 1, 'el usuario sí edita su nombre');
select pg_temp.debe_fallar($$update public.perfiles set codigo_vinculo = 'AAAAAAAA' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, 'codigo_vinculo no se edita');
select pg_temp.debe_fallar($$insert into public.perfiles_coach (id) values ('aaaaaaaa-0000-0000-0000-000000000001')$$, 'no se crea un subtipo a mano');
select pg_temp.debe_fallar($$delete from public.perfiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, 'el perfil no se borra desde el cliente');

select pg_temp.como('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.verifica(pg_temp.filas($$update public.perfiles set nombre = 'x' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$$) = 0, 'B no edita el perfil de A');
select pg_temp.verifica((select count(*) from public.perfiles) = 1, 'B solo ve su propio perfil');
select pg_temp.verifica(not exists (select 1 from public.perfiles where id = 'aaaaaaaa-0000-0000-0000-000000000001')
    and not exists (select 1 from public.perfiles_atleta where id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'un atleta no lee el perfil de otro atleta');

-- 4. VÍNCULOS
select pg_temp.como('aaaaaaaa-0000-0000-0000-000000000001');
select public.solicitar_vinculo((select codigo_vinculo from codigos where id = 'cccccccc-0000-0000-0000-000000000003'));
select pg_temp.verifica((select estado from public.vinculos where coach_id = 'cccccccc-0000-0000-0000-000000000003') = 'pendiente', 'A solicita vínculo a C con su código');
select pg_temp.verifica((select nombre from public.perfiles where id = 'cccccccc-0000-0000-0000-000000000003') = 'Coach C', 'A ve el nombre de C mientras la solicitud está pendiente');
select pg_temp.debe_fallar($$update public.vinculos set estado = 'activa' where coach_id = 'cccccccc-0000-0000-0000-000000000003'$$, 'quien inicia la solicitud no puede aceptarla');
select pg_temp.debe_fallar($$insert into public.vinculos (atleta_id, coach_id, iniciado_por) values ('aaaaaaaa-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001')$$, 'los vínculos no se insertan directo');
select pg_temp.debe_fallar($$select public.solicitar_vinculo((select codigo_vinculo from codigos where id = 'bbbbbbbb-0000-0000-0000-000000000002'))$$, 'un atleta no se vincula con otro atleta');
select pg_temp.debe_fallar($$select public.solicitar_vinculo('ZZZZZZZZ')$$, 'código inexistente');
select pg_temp.debe_fallar($$select public.solicitar_vinculo((select codigo_vinculo from codigos where id = 'cccccccc-0000-0000-0000-000000000003'))$$, 'no se duplica una solicitud pendiente');

select pg_temp.como('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.verifica((select count(*) from public.vinculos) = 0, 'B no ve vínculos ajenos');
select pg_temp.verifica(pg_temp.filas($$update public.vinculos set estado = 'activa'$$) = 0, 'B no acepta vínculos ajenos');

select pg_temp.como('cccccccc-0000-0000-0000-000000000003');
update public.vinculos set estado = 'activa' where atleta_id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.verifica((select aceptado_en is not null from public.vinculos where atleta_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'C acepta y se registra aceptado_en');
select pg_temp.como('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.debe_fallar($$update public.vinculos set coach_id = 'dddddddd-0000-0000-0000-000000000004'$$, 'no se cambian las partes del vínculo (saltarse la aceptación de otro coach)');

-- Un solo coach activo por atleta
select pg_temp.como('aaaaaaaa-0000-0000-0000-000000000001');
select public.solicitar_vinculo((select codigo_vinculo from codigos where id = 'dddddddd-0000-0000-0000-000000000004'));
select pg_temp.como('dddddddd-0000-0000-0000-000000000004');
select pg_temp.debe_fallar($$update public.vinculos set estado = 'activa' where atleta_id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, 'un atleta no tiene dos coaches activos');
update public.vinculos set estado = 'rechazada' where atleta_id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.verifica((select finalizado_en is not null from public.vinculos where coach_id = 'dddddddd-0000-0000-0000-000000000004'), 'D rechaza y se registra finalizado_en');
select pg_temp.debe_fallar($$update public.vinculos set estado = 'activa' where coach_id = 'dddddddd-0000-0000-0000-000000000004'$$, 'un vínculo rechazado no se reactiva');
select pg_temp.verifica((select count(*) from public.perfiles) = 1, 'D ya no ve el perfil de A tras rechazar');

-- Tras un rechazo se puede volver a pedir, y quien pide puede cancelar
select pg_temp.como('aaaaaaaa-0000-0000-0000-000000000001');
select public.solicitar_vinculo((select codigo_vinculo from codigos where id = 'dddddddd-0000-0000-0000-000000000004'));
select pg_temp.verifica(pg_temp.filas($$update public.vinculos set estado = 'finalizada' where coach_id = 'dddddddd-0000-0000-0000-000000000004' and estado = 'pendiente'$$) = 1, 'A cancela su solicitud a D');

-- 5. DATOS DE A
insert into public.ejercicios (id, nombre, propietario_id) values ('ea000000-0000-0000-0000-000000000001', 'Mi press', 'aaaaaaaa-0000-0000-0000-000000000001');
insert into public.rutinas (id, propietario_id, nombre) values ('a1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'Mi rutina');
insert into public.rutinas_dias (id, rutina_id, propietario_id, orden, tipo_dia, titulo) values ('a2000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 1, 'fuerza', 'Día A');
insert into public.rutinas_ejercicios (dia_id, propietario_id, ejercicio_id, orden, series_objetivo, reps_objetivo) values ('a2000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'ea000000-0000-0000-0000-000000000001', 1, 3, 8);
select pg_temp.debe_fallar($$insert into public.rutinas_dias (rutina_id, propietario_id, orden, tipo_dia, titulo) values ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 2, 'fuerza', 'x')$$, 'A no agrega días a una plantilla del sistema');
update public.perfiles_atleta set rutina_activa_id = 'a1000000-0000-0000-0000-000000000001' where id = 'aaaaaaaa-0000-0000-0000-000000000001';

insert into public.escaneos (id, atleta_id, foto_ruta) values ('a5000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001/x1.jpg');
insert into public.sesiones (id, atleta_id, rutina_dia_id, titulo, estado, completada_en) values ('a3000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000001', 'Pierna', 'completada', now());
insert into public.sesiones_ejercicios (id, sesion_id, atleta_id, ejercicio_id, escaneo_id, orden) values ('a4000000-0000-0000-0000-000000000001', 'a3000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'ea000000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000001', 1);
insert into public.series (sesion_ejercicio_id, atleta_id, numero, reps, peso_kg, completada) values ('a4000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 1, 8, 100, true);
insert into public.sesiones (atleta_id, titulo) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Borrador');
select pg_temp.debe_fallar($$insert into public.sesiones (atleta_id, titulo) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Otro borrador')$$, 'un solo borrador por atleta y fecha');
select pg_temp.debe_fallar($$insert into public.series (sesion_ejercicio_id, atleta_id, numero, completada) values ('a4000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 2, true)$$, 'una serie completada necesita reps y peso');
insert into public.borradores_sesion (atleta_id, contenido) values ('aaaaaaaa-0000-0000-0000-000000000001', '{"ejercicios": []}');
insert into public.metas_hyrox (atleta_id, categoria, objetivo_seg) values ('aaaaaaaa-0000-0000-0000-000000000001', 'open', 5400);

insert into public.carreras (atleta_id, tipo, distancia_km, duracion_seg) values ('aaaaaaaa-0000-0000-0000-000000000001', 'rodaje', 5, 1500);
select pg_temp.verifica((select ritmo_seg_km from public.carreras) = 300, 'el ritmo se calcula solo (5 km en 25 min = 300 s/km)');
insert into public.registros_peso (atleta_id, peso_kg) values ('aaaaaaaa-0000-0000-0000-000000000001', 80);
insert into public.metas_running (atleta_id, clase, periodo, objetivo) values ('aaaaaaaa-0000-0000-0000-000000000001', 'km', 'semana', 20);
select pg_temp.debe_fallar($$insert into public.metas_running (atleta_id, clase, periodo, objetivo) values ('aaaaaaaa-0000-0000-0000-000000000001', 'tiempo', 'semana', 20)$$, 'una meta de tiempo lleva distancia y no periodo');
insert into public.carreras_programadas (atleta_id, fecha, tipo) values ('aaaaaaaa-0000-0000-0000-000000000001', current_date + 3, 'tempo');
insert into public.fotos_progreso (atleta_id, angulo, foto_ruta) values ('aaaaaaaa-0000-0000-0000-000000000001', 'frontal', 'aaaaaaaa-0000-0000-0000-000000000001/f1.jpg');
select pg_temp.debe_fallar($$insert into public.fotos_progreso (atleta_id, angulo, foto_ruta) values ('aaaaaaaa-0000-0000-0000-000000000001', 'frontal', 'bbbbbbbb-0000-0000-0000-000000000002/f1.jpg')$$, 'la foto debe estar en la carpeta propia');
select pg_temp.debe_fallar($$insert into public.fotos_progreso (atleta_id, angulo, foto_ruta) values ('aaaaaaaa-0000-0000-0000-000000000001', 'frontal', 'aaaaaaaa-0000-0000-0000-000000000001/f9.jpg')$$, 'una sola foto por ángulo y día');

select public.crear_simulacro('a6000000-0000-0000-0000-000000000001', current_date, 'open', 'Primer simulacro', array[268, 135, 142, 225, 275, 88, 192, 290], array[248, 252, 255, 260, 256, 254, 258, 262], array[32, 28, 35, 30, 34, 29, 31, 33]);
select public.crear_simulacro('a6000000-0000-0000-0000-000000000001', current_date, 'open', 'Primer simulacro', array[268, 135, 142, 225, 275, 88, 192, 290], array[248, 252, 255, 260, 256, 254, 258, 262], array[32, 28, 35, 30, 34, 29, 31, 33]);
select pg_temp.verifica((select count(*) from public.simulacros_tramos) = 24, 'crear_simulacro guarda 24 tramos y repetirlo no duplica');
select pg_temp.verifica((select total_seg from public.simulacros_resumen) = 3912, 'simulacros_resumen suma el tiempo total');
select pg_temp.debe_fallar($$select public.crear_simulacro(gen_random_uuid(), current_date, 'open', '', array[1, 2, 3], array[1, 2, 3, 4, 5, 6, 7, 8], array[1, 2, 3, 4, 5, 6, 7, 8])$$, 'crear_simulacro exige 8 tiempos por lista');

select pg_temp.verifica((select valor = 100 and previo = 100 from public.records_personales), 'records_personales calcula el récord');
select pg_temp.verifica((select count(*) from public.historial_actividades) = 3, 'historial_actividades une fuerza, running e HYROX');
select pg_temp.verifica((select peso_kg = 100 and series = 1 from public.ultimos_ejercicios), 'ultimos_ejercicios devuelve la última serie');

-- 6. ATLETA B NO VE NI TOCA NADA DE A
select pg_temp.como('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.verifica((select count(*) from public.sesiones) + (select count(*) from public.sesiones_ejercicios) + (select count(*) from public.series)
    + (select count(*) from public.carreras) + (select count(*) from public.carreras_programadas) + (select count(*) from public.metas_running)
    + (select count(*) from public.registros_peso) + (select count(*) from public.fotos_progreso) + (select count(*) from public.escaneos)
    + (select count(*) from public.simulacros) + (select count(*) from public.simulacros_tramos) + (select count(*) from public.perfiles_atleta where id <> 'bbbbbbbb-0000-0000-0000-000000000002') = 0,
    'B no ve ninguna tabla de datos de A');
select pg_temp.verifica((select count(*) from public.records_personales) + (select count(*) from public.historial_actividades)
    + (select count(*) from public.ultimos_ejercicios) + (select count(*) from public.simulacros_resumen) = 0, 'B no ve los datos de A en las vistas');
select pg_temp.verifica((select count(*) from public.ejercicios) = 1 and (select count(*) from public.rutinas) = 1, 'B solo ve el catálogo y las plantillas del sistema');
select pg_temp.verifica(pg_temp.filas($$update public.carreras set distancia_km = 1$$) = 0 and pg_temp.filas($$delete from public.sesiones$$) = 0, 'B no edita ni borra datos de A');
select pg_temp.debe_fallar($$insert into public.carreras (atleta_id, tipo, distancia_km, duracion_seg) values ('aaaaaaaa-0000-0000-0000-000000000001', 'rodaje', 1, 1)$$, 'B no registra carreras a nombre de A');
select pg_temp.verifica((select count(*) from public.borradores_sesion) = 0, 'B no ve el borrador de A');
select pg_temp.verifica((select count(*) from public.metas_hyrox) = 0, 'B no ve las metas HYROX de A');
select pg_temp.debe_fallar($$insert into public.metas_hyrox (atleta_id, categoria, objetivo_seg) values ('aaaaaaaa-0000-0000-0000-000000000001', 'pro', 4800)$$, 'B no crea metas HYROX a nombre de A');
select pg_temp.debe_fallar($$insert into public.borradores_sesion (atleta_id, contenido) values ('aaaaaaaa-0000-0000-0000-000000000001', '{}')$$, 'B no escribe el borrador de A');
select pg_temp.debe_fallar($$insert into public.sesiones_ejercicios (sesion_id, atleta_id, ejercicio_id, orden) values ('a3000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', 9)$$, 'B no agrega ejercicios a una sesión de A');

insert into public.sesiones (id, atleta_id, estado, completada_en) values ('b3000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'completada', now());
select pg_temp.debe_fallar($$insert into public.sesiones_ejercicios (sesion_id, atleta_id, ejercicio_id, orden) values ('b3000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'ea000000-0000-0000-0000-000000000001', 1)$$, 'B no usa el ejercicio personalizado de A');
select pg_temp.debe_fallar($$insert into public.sesiones_ejercicios (sesion_id, atleta_id, ejercicio_id, escaneo_id, orden) values ('b3000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000001', 1)$$, 'B no usa el escaneo de A');
select pg_temp.debe_fallar($$update public.perfiles_atleta set rutina_activa_id = 'a1000000-0000-0000-0000-000000000001' where id = 'bbbbbbbb-0000-0000-0000-000000000002'$$, 'B no activa la rutina de A');
select pg_temp.debe_fallar($$insert into public.sesiones (atleta_id, rutina_dia_id, fecha) values ('bbbbbbbb-0000-0000-0000-000000000002', 'a2000000-0000-0000-0000-000000000001', current_date - 1)$$, 'B no basa una sesión en el día de rutina de A');
select pg_temp.debe_fallar($$insert into public.maquinas (nombre, uso, grupo) values ('x', 'x', 'x')$$, 'nadie escribe en los catálogos');
select pg_temp.debe_fallar($$truncate public.carreras$$, 'TRUNCATE no está permitido');

-- 7. COACH C (VINCULADO CON A)
select pg_temp.como('cccccccc-0000-0000-0000-000000000003');
select pg_temp.verifica((select nombre from public.perfiles where id = 'aaaaaaaa-0000-0000-0000-000000000001') = 'Atleta A', 'C ve el nombre de su atleta');
select pg_temp.verifica((select count(*) from public.perfiles where id = 'bbbbbbbb-0000-0000-0000-000000000002') = 0, 'C no ve a atletas que no son suyos');
select pg_temp.verifica((select count(*) from public.perfiles_atleta) = 1 and (select count(*) from public.sesiones) = 2 and (select count(*) from public.series) = 1
    and (select count(*) from public.carreras) = 1 and (select count(*) from public.registros_peso) = 1 and (select count(*) from public.simulacros_tramos) = 24
    and (select count(*) from public.ejercicios) = 2 and (select count(*) from public.rutinas) = 2, 'C lee técnica e historial de A');
select pg_temp.verifica((select count(*) from public.records_personales) = 1 and (select count(*) from public.historial_actividades) = 3, 'C ve las vistas de A');
select pg_temp.verifica((select count(*) from public.metas_running) + (select count(*) from public.carreras_programadas)
    + (select count(*) from public.escaneos) = 0, 'C no ve metas, calendario ni escaneos de A');
select pg_temp.verifica((select count(*) from public.fotos_progreso) = 1, 'C ve las fotos de avance de A');
select pg_temp.verifica(pg_temp.filas($$update public.fotos_progreso set nota = 'x'$$) = 0 and pg_temp.filas($$delete from public.fotos_progreso$$) = 0, 'C no edita ni borra las fotos de A');
select pg_temp.verifica(pg_temp.filas($$update public.carreras set distancia_km = 5$$) = 1 and pg_temp.filas($$delete from public.series$$) = 0, 'C corrige las carreras de A, pero no edita ni borra su fuerza');
select pg_temp.debe_fallar($$update public.carreras set atleta_id = 'bbbbbbbb-0000-0000-0000-000000000002'$$, 'C no pasa una carrera de A a otro atleta');
select pg_temp.verifica((select count(*) from public.borradores_sesion) = 0, 'C no ve el borrador de A');
select pg_temp.verifica((select count(*) from public.metas_hyrox) = 1 and pg_temp.filas($$update public.metas_hyrox set objetivo_seg = 3600$$) = 0, 'C ve la meta HYROX de A pero no la cambia');
insert into public.notas_coach (vinculo_id, atleta_id, coach_id, texto) select id, 'aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'Baja más la cadera' from public.vinculos where coach_id = 'cccccccc-0000-0000-0000-000000000003' and estado = 'activa';
select pg_temp.verifica((select count(*) from public.notas_coach) = 1, 'C escribe una nota a su atleta');
select pg_temp.debe_fallar($$insert into public.notas_coach (vinculo_id, atleta_id, coach_id, texto) select id, 'aaaaaaaa-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000004', 'Otra nota' from public.vinculos where coach_id = 'cccccccc-0000-0000-0000-000000000003' and estado = 'activa'$$, 'C no firma notas como otro coach');
select pg_temp.debe_fallar($$insert into public.carreras (atleta_id, tipo, distancia_km, duracion_seg) values ('aaaaaaaa-0000-0000-0000-000000000001', 'rodaje', 1, 1)$$, 'C no registra carreras para A');
select pg_temp.debe_fallar($$insert into public.sesiones (atleta_id) values ('cccccccc-0000-0000-0000-000000000003')$$, 'un coach no puede tener sesiones (la FK exige atleta)');

-- 8. COACH D (SIN VÍNCULO ACTIVO)
select pg_temp.como('dddddddd-0000-0000-0000-000000000004');
select pg_temp.verifica((select count(*) from public.sesiones) + (select count(*) from public.carreras) + (select count(*) from public.perfiles_atleta)
    + (select count(*) from public.records_personales) = 0, 'D no ve nada de A');
select pg_temp.debe_fallar($$insert into public.notas_coach (vinculo_id, atleta_id, coach_id, texto) select id, 'aaaaaaaa-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000004', 'Hola' from public.vinculos where coach_id = 'dddddddd-0000-0000-0000-000000000004' limit 1$$, 'D no escribe notas sin vínculo activo');
select pg_temp.verifica((select count(*) from public.notas_coach) = 0, 'D no ve las notas de C');
select pg_temp.verifica((select count(*) from public.metas_hyrox) = 0, 'D no ve las metas HYROX de A');

-- 9. REVISIONES Y STORAGE
select pg_temp.como('aaaaaaaa-0000-0000-0000-000000000001');
insert into public.revisiones (id, atleta_id, coach_id, ejercicio_id, sesion_id, video_ruta, peso_kg, reps)
values ('a7000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'ea000000-0000-0000-0000-000000000001', 'a3000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001/a7000000-0000-0000-0000-000000000001.mp4', 100, 8);
select pg_temp.debe_fallar($$insert into public.revisiones (atleta_id, coach_id, ejercicio_id, video_ruta) values ('aaaaaaaa-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001/v2.mp4')$$, 'solo se envía al coach activo');
select pg_temp.debe_fallar($$insert into public.revisiones (atleta_id, coach_id, ejercicio_id, video_ruta) values ('aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002/v.mp4')$$, 'el video debe estar en la carpeta propia');
select pg_temp.debe_fallar($$insert into public.revisiones (atleta_id, coach_id, ejercicio_id, video_ruta, estado, calificacion) values ('aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001/v3.mp4', 'revisada', 5)$$, 'el atleta no envía una revisión ya calificada');
select pg_temp.debe_fallar($$update public.revisiones set calificacion = 5$$, 'el atleta no se califica');
select pg_temp.debe_fallar($$update public.revisiones set video_ruta = 'aaaaaaaa-0000-0000-0000-000000000001/otro.mp4'$$, 'la ruta del video no se cambia');
select pg_temp.verifica(pg_temp.filas($$update public.revisiones set nota = 'Se me fue la rodilla'$$) = 1, 'el atleta edita su nota');

insert into storage.objects (bucket_id, name) values ('videos_tecnica', 'aaaaaaaa-0000-0000-0000-000000000001/a7000000-0000-0000-0000-000000000001.mp4'),
    ('fotos_progreso', 'aaaaaaaa-0000-0000-0000-000000000001/f1.jpg');
select pg_temp.debe_fallar($$insert into storage.objects (bucket_id, name) values ('videos_tecnica', 'bbbbbbbb-0000-0000-0000-000000000002/hack.mp4')$$, 'nadie sube archivos a una carpeta ajena');
select pg_temp.debe_fallar($$insert into storage.objects (bucket_id, name) values ('videos_tecnica', 'suelto.mp4')$$, 'los archivos van dentro de la carpeta del usuario');

select pg_temp.como('cccccccc-0000-0000-0000-000000000003');
update public.revisiones set estado = 'revisada', calificacion = 4, retroalimentacion = 'Buena profundidad';
select pg_temp.verifica((select revisada_en is not null from public.revisiones), 'C califica y se registra revisada_en');
select pg_temp.debe_fallar($$update public.revisiones set nota = 'x'$$, 'el coach no edita la nota del atleta');
insert into public.revisiones_comentarios (revision_id, autor_id, segundo, texto) values ('a7000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 3, 'Rodillas hacia fuera');
select pg_temp.verifica((select count(*) from storage.objects) = 2, 'C ve el video de la revisión y las fotos de avance de A');

select pg_temp.como('dddddddd-0000-0000-0000-000000000004');
select pg_temp.verifica((select count(*) from storage.objects) + (select count(*) from public.fotos_progreso) = 0, 'D no ve las fotos de A (ni la fila ni el archivo)');

select pg_temp.como('cccccccc-0000-0000-0000-000000000003');

select pg_temp.como('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.verifica((select count(*) from public.revisiones_comentarios) = 1, 'A lee los comentarios de su coach');
select pg_temp.debe_fallar($$insert into public.revisiones_comentarios (revision_id, autor_id, segundo, texto) values ('a7000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 1, 'x')$$, 'solo el coach comenta');
insert into public.revisiones (atleta_id, coach_id, escenario, carrera_id, video_ruta) values ('aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'running', (select id from public.carreras limit 1), 'aaaaaaaa-0000-0000-0000-000000000001/run1.mp4');
select pg_temp.verifica((select count(*) from public.revisiones where escenario = 'running') = 1, 'A envía un video de running ligado a su carrera');
select pg_temp.debe_fallar($$insert into public.revisiones (atleta_id, coach_id, escenario, ejercicio_id, video_ruta) values ('aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'running', 'ea000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001/run2.mp4')$$, 'un video de running no lleva ejercicio');
select pg_temp.debe_fallar($$insert into public.revisiones (atleta_id, coach_id, escenario, video_ruta) values ('aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'fuerza', 'aaaaaaaa-0000-0000-0000-000000000001/f2.mp4')$$, 'un video de fuerza necesita ejercicio');
select pg_temp.verifica((select count(*) from public.notas_coach) = 1, 'A lee la nota de su coach');
select pg_temp.debe_fallar($$insert into public.notas_coach (vinculo_id, atleta_id, coach_id, texto) select id, 'aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'Me la escribo yo' from public.vinculos where coach_id = 'cccccccc-0000-0000-0000-000000000003'$$, 'A no escribe notas de coach');
select pg_temp.debe_fallar($$update public.notas_coach set texto = 'editada'$$, 'una nota no se edita');
select pg_temp.verifica(pg_temp.filas($$delete from public.notas_coach$$) = 0, 'A no borra las notas de su coach');

select pg_temp.como('dddddddd-0000-0000-0000-000000000004');
select pg_temp.verifica((select count(*) from public.revisiones) + (select count(*) from public.revisiones_comentarios) + (select count(*) from storage.objects) = 0, 'D no ve revisiones, comentarios ni videos');
select pg_temp.como('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.verifica((select count(*) from public.revisiones) + (select count(*) from public.revisiones_comentarios) + (select count(*) from storage.objects) = 0, 'B no ve revisiones, comentarios ni archivos de A');

-- 10. MENSAJES
select pg_temp.como('aaaaaaaa-0000-0000-0000-000000000001');
insert into public.mensajes (vinculo_id, autor_id, texto) select id, 'aaaaaaaa-0000-0000-0000-000000000001', 'Hola coach' from public.vinculos where coach_id = 'cccccccc-0000-0000-0000-000000000003';
select pg_temp.debe_fallar($$insert into public.mensajes (vinculo_id, autor_id, texto) select id, 'aaaaaaaa-0000-0000-0000-000000000001', 'x' from public.vinculos where coach_id = 'dddddddd-0000-0000-0000-000000000004' limit 1$$, 'no se escribe en un vínculo que no está activo');
select pg_temp.verifica(pg_temp.filas($$update public.mensajes set leido_en = now()$$) = 0, 'A no marca como leído su propio mensaje');
select pg_temp.debe_fallar($$update public.mensajes set texto = 'editado'$$, 'un mensaje enviado no se edita');

select pg_temp.como('cccccccc-0000-0000-0000-000000000003');
select pg_temp.verifica(pg_temp.filas($$update public.mensajes set leido_en = now()$$) = 1, 'C marca como leído el mensaje recibido');
select pg_temp.como('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.verifica((select count(*) from public.mensajes) = 0, 'B no lee mensajes ajenos');
select pg_temp.verifica((select count(*) from public.notas_coach) = 0, 'B no lee notas ajenas');

-- 11. AL FINALIZAR EL VÍNCULO EL COACH PIERDE EL ACCESO
select pg_temp.como('aaaaaaaa-0000-0000-0000-000000000001');
update public.vinculos set estado = 'finalizada' where coach_id = 'cccccccc-0000-0000-0000-000000000003';
select pg_temp.como('cccccccc-0000-0000-0000-000000000003');
select pg_temp.verifica((select count(*) from public.sesiones) + (select count(*) from public.carreras) + (select count(*) from public.revisiones)
    + (select count(*) from storage.objects) + (select count(*) from public.perfiles where id = 'aaaaaaaa-0000-0000-0000-000000000001') = 0, 'C pierde el acceso a los datos, revisiones y videos de A');
select pg_temp.debe_fallar($$insert into public.mensajes (vinculo_id, autor_id, texto) select id, 'cccccccc-0000-0000-0000-000000000003', 'x' from public.vinculos limit 1$$, 'C ya no escribe a A');

-- 12. ANON
reset role;
set local role anon;
select pg_temp.debe_fallar($$select * from public.perfiles$$, 'anon no lee perfiles');
select pg_temp.debe_fallar($$select * from public.carreras$$, 'anon no lee carreras');
select pg_temp.debe_fallar($$select * from public.records_personales$$, 'anon no lee vistas');
select pg_temp.debe_fallar($$select public.solicitar_vinculo('ZZZZZZZZ')$$, 'anon no ejecuta RPC');
select pg_temp.debe_fallar($$select public.eliminar_mi_cuenta()$$, 'anon no borra cuentas');

-- 13. BORRAR LA CUENTA BORRA SUS DATOS
reset role;
select pg_temp.como('bbbbbbbb-0000-0000-0000-000000000002');
select public.eliminar_mi_cuenta();
reset role;
select pg_temp.verifica(not exists (select 1 from auth.users where id = 'bbbbbbbb-0000-0000-0000-000000000002') and exists (select 1 from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'eliminar_mi_cuenta borra solo la cuenta de quien la llama');
delete from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000001';
set constraints all immediate; -- comprueba ya las FK diferidas, como al confirmar
select pg_temp.verifica(not exists (select 1 from public.ejercicios where nombre = 'Mi press') and not exists (select 1 from public.sesiones where atleta_id = 'aaaaaaaa-0000-0000-0000-000000000001')
    and not exists (select 1 from public.revisiones), 'borrar la cuenta borra en cascada, incluido su ejercicio personalizado ya usado');

select pg_temp.verifica(true, 'TODAS LAS PRUEBAS PASARON');

rollback;
