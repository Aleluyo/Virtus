-- COACH EN RUNNING
-- Cambios de esquema y permisos para que el coach acompañe a sus atletas de Running:
--   1. Los videos de técnica pueden ser de fuerza (ejercicio) o de running (carrera opcional).
--   2. El coach con vínculo activo puede corregir y borrar las carreras de sus atletas.
--   3. Una carrera no cambia de atleta (ni el coach la pasa de un atleta suyo a otro).
-- El bucket de videos se queda en 50 MB: es también el límite global de Storage del proyecto,
-- así que la interfaz usa ese mismo máximo.

-- 1. VIDEOS DE RUNNING
-- En fuerza el video se ata a un ejercicio; en running puede atarse a una carrera o quedar libre.
alter table public.revisiones
    alter column ejercicio_id drop not null;

alter table public.revisiones
    add column escenario text not null default 'fuerza' check (escenario in ('fuerza', 'running')),
    add column carrera_id uuid references public.carreras (id) on delete set null;

-- Un video de fuerza siempre lleva ejercicio y no lleva carrera; uno de running no lleva ejercicio.
alter table public.revisiones
    add constraint revisiones_contexto check (
        (escenario = 'fuerza' and ejercicio_id is not null and carrera_id is null)
        or (escenario = 'running' and ejercicio_id is null)
    );

create index on public.revisiones (carrera_id);

-- El atleta ahora también envía escenario y carrera al insertar
revoke insert on public.revisiones from authenticated;
grant insert (id, atleta_id, coach_id, ejercicio_id, carrera_id, escenario, sesion_id, video_ruta, peso_kg, reps, nota) on public.revisiones to authenticated;

-- La revisión se sigue enviando al coach activo; si es de running, la carrera (si existe) debe ser del atleta
drop policy "revisiones: crear para mi coach activo" on public.revisiones;

create policy "revisiones: crear para mi coach activo" on public.revisiones for insert to authenticated
with check (atleta_id = (select auth.uid())
    and coach_id = (select privado.coach_activo())
    and split_part(video_ruta, '/', 1) = (select auth.uid())::text
    and (
        (escenario = 'fuerza' and ejercicio_id is not null
            and exists (select 1 from public.ejercicios e where e.id = ejercicio_id and (e.propietario_id is null or e.propietario_id = (select auth.uid()))))
        or (escenario = 'running' and ejercicio_id is null
            and (carrera_id is null or exists (select 1 from public.carreras c where c.id = carrera_id and c.atleta_id = (select auth.uid()))))
    )
    and (sesion_id is null or exists (select 1 from public.sesiones s where s.id = sesion_id and s.atleta_id = (select auth.uid()))));

-- 2. CARRERAS DEL ATLETA
-- El coach ya podía leerlas con vínculo activo; ahora también corrige y borra mientras el vínculo siga activo.
create policy "carreras: coach edita de sus atletas" on public.carreras for update to authenticated
using (atleta_id in (select privado.atletas_del_coach()))
with check (atleta_id in (select privado.atletas_del_coach()));

create policy "carreras: coach borra de sus atletas" on public.carreras for delete to authenticated
using (atleta_id in (select privado.atletas_del_coach()));

-- 3. LA CARRERA SIGUE SIENDO DEL MISMO ATLETA
-- Las políticas de update solo revisan que el atleta sea del coach; sin esto el coach podría mover
-- una carrera de un atleta suyo a otro.
create or replace function privado.fijar_atleta_carrera()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if new.atleta_id is distinct from old.atleta_id then
        raise exception 'Una carrera no cambia de atleta' using errcode = '42501';
    end if;

    return new;
end;
$$;

revoke all on function privado.fijar_atleta_carrera() from public, anon; -- Solo la usa el trigger, igual que las demás de privado

create trigger fijar_atleta_carrera
    before update on public.carreras
    for each row execute function privado.fijar_atleta_carrera();
