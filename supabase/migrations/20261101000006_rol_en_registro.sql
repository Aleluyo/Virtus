-- ROL ELEGIDO EN EL REGISTRO
-- Antes el rol quedaba en null y el cliente lo escribía con un UPDATE después de registrarse.
-- Ahora el rol viaja en signUp (options.data.rol) y la base de datos lo fija al crear la cuenta:
--   1. normalizar_rol_registro (BEFORE INSERT en auth.users) acepta solo 'coach'; cualquier otro valor,
--      o ninguno, da 'atleta'. Copia el resultado a raw_app_meta_data, que el usuario no puede editar,
--      así el JWT trae app_metadata.rol y proxy redirige sin consultar la base de datos.
--   2. crear_perfil (AFTER INSERT) crea perfiles con ese rol y la fila de perfiles_atleta o perfiles_coach.
--   3. El cliente pierde el permiso de UPDATE sobre perfiles.rol.
-- user_metadata lo controla el usuario: nunca se usa para autorizar, solo como dato de entrada validado aquí.


-- 1. ROL VALIDADO EN app_metadata
create or replace function privado.normalizar_rol_registro()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    new.raw_app_meta_data = coalesce(new.raw_app_meta_data, '{}'::jsonb)
        || jsonb_build_object('rol', case when new.raw_user_meta_data ->> 'rol' = 'coach' then 'coach' else 'atleta' end);

    return new;
end;
$$;

create trigger normalizar_rol_registro
    before insert on auth.users
    for each row execute function privado.normalizar_rol_registro();

-- Las funciones nuevas reciben EXECUTE para PUBLIC por defecto; la migración de RLS solo cerró las que ya existían
revoke all on function privado.normalizar_rol_registro() from public, anon, authenticated;


-- 2. PERFIL Y SUBTIPO CON EL ROL
-- create or replace conserva los permisos que ya tenía la función
create or replace function privado.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    rol_val public.rol_usuario := case when new.raw_app_meta_data ->> 'rol' = 'coach' then 'coach' else 'atleta' end; -- Ya validado por normalizar_rol_registro
begin
    insert into public.perfiles (id, nombre, rol)
    values (new.id, left(coalesce(new.raw_user_meta_data ->> 'nombre', ''), 80), rol_val); -- Nombre del signUp, recortado a 80 caracteres

    -- Fila de datos propios del rol (fijar_rol solo corre en UPDATE, no en INSERT)
    if rol_val = 'coach' then
        insert into public.perfiles_coach (id) values (new.id);
    else
        insert into public.perfiles_atleta (id) values (new.id);
    end if;

    return new;
end;
$$;


-- 3. PERMISOS SOBRE perfiles
-- Revocar el UPDATE de la tabla también revoca los permisos por columna; luego se otorgan solo las editables
revoke update on public.perfiles from authenticated;
grant update (nombre, avatar_ruta, unidades, onboarding_completado) on public.perfiles to authenticated;


-- 4. BACKFILL DE CUENTAS EXISTENTES
-- Perfiles sin rol (registrados antes de esta migración): mismo criterio que el registro.
-- El UPDATE dispara fijar_rol, que crea la fila del subtipo.
update public.perfiles p
set rol = case when u.raw_user_meta_data ->> 'rol' = 'coach' then 'coach'::public.rol_usuario else 'atleta'::public.rol_usuario end
from auth.users u
where u.id = p.id
    and p.rol is null;

-- app_metadata.rol igual al rol del perfil en todas las cuentas
update auth.users u
set raw_app_meta_data = coalesce(u.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('rol', p.rol::text)
from public.perfiles p
where p.id = u.id
    and (u.raw_app_meta_data ->> 'rol') is distinct from p.rol::text;
