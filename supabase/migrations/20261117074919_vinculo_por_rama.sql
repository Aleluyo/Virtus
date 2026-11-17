-- VIRTUS · Coach de HYROX solo con atletas de HYROX
-- El coach elige su especialidad al registrarse. Un coach de HYROX solo puede vincularse con atletas cuya
-- disciplina principal es HYROX, y un atleta de HYROX solo con coaches de HYROX; así el módulo del coach de
-- HYROX (bandeja, avisos, fichas) solo trae atletas de HYROX. Fuerza y running no cambian.
-- Es la misma función de 20261029000003 con un paso más (el 4); si algún perfil aún no tiene especialidad o
-- disciplina principal, no se bloquea.

create or replace function public.solicitar_vinculo(codigo text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    usuario_id uuid := (select auth.uid()); -- Quien solicita
    mi_rol public.rol_usuario; -- Rol de quien solicita
    otro_id uuid; -- Dueño del código
    otro_rol public.rol_usuario; -- Rol del dueño del código
    atleta_val uuid; -- Atleta del vínculo
    coach_val uuid; -- Coach del vínculo
    especialidad_val public.especialidad; -- Rama del coach
    disciplina_val public.disciplina; -- Disciplina principal del atleta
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

    atleta_val := case when mi_rol = 'atleta' then usuario_id else otro_id end;
    coach_val := case when mi_rol = 'coach' then usuario_id else otro_id end;

    -- 4. HYROX con HYROX: si uno de los dos es de HYROX, el otro también debe serlo
    select pc.especialidad into especialidad_val from public.perfiles_coach pc where pc.id = coach_val;
    select d.disciplina into disciplina_val from public.perfiles_disciplinas d where d.atleta_id = atleta_val and d.es_principal limit 1;

    if especialidad_val is not null and disciplina_val is not null
        and (especialidad_val = 'hyrox') <> (disciplina_val = 'hyrox') then
        raise exception 'Ese coach es de otra rama: los coaches de HYROX trabajan solo con atletas de HYROX.' using errcode = 'P0003';
    end if;

    -- 5. Crear la solicitud (estado 'pendiente' por defecto)
    insert into public.vinculos (atleta_id, coach_id, iniciado_por)
    values (atleta_val, coach_val, usuario_id)
    returning id into vinculo_id;

    return vinculo_id;
exception
    -- El índice vinculos_sin_duplicados impide dos solicitudes pendientes o activas entre las mismas personas
    when unique_violation then
        raise exception 'Ya existe una solicitud o un vínculo activo con este usuario' using errcode = '23505';
end;
$$;
