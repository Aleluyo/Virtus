-- VIRTUS · Edición de simulacros HYROX
-- actualizar_simulacro corrige un simulacro ya guardado: fecha, categoría, notas y sus 24 tiempos.
-- El borrado no necesita función: al borrar la fila de simulacros, la cascada borra sus tramos.

-- RPC: ACTUALIZAR SIMULACRO HYROX
-- Uso desde el frontend:
--   supabase.rpc('actualizar_simulacro', { id, fecha, categoria, notas, tiempos_estaciones, splits_carrera, tiempos_roxzone })
-- Pasos:
--   1. Valida que cada lista traiga exactamente 8 tiempos.
--   2. Actualiza el simulacro del atleta con sesión. Si no existe o es de otro atleta, da error.
--   3. Actualiza el tiempo de sus 24 tramos (la estación de cada tramo no cambia).
-- Todo ocurre en una transacción: o cambian el simulacro y sus 24 tramos, o no cambia nada.
-- Es security invoker: corre como el atleta, así que la RLS impide editar simulacros de otro.
create or replace function public.actualizar_simulacro(id uuid,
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
    usuario_id uuid := (select auth.uid()); -- Atleta que edita
    editado_id uuid; -- Id actualizado; queda en null si el simulacro no existe o no es suyo
begin
    -- 1. Validar las 3 listas de tiempos
    if coalesce(array_length(tiempos_estaciones, 1), 0) <> 8
        or coalesce(array_length(splits_carrera, 1), 0) <> 8
        or coalesce(array_length(tiempos_roxzone, 1), 0) <> 8 then
        raise exception 'Cada lista de tiempos debe traer 8 valores' using errcode = '22023';
    end if;

    -- 2. Actualizar el simulacro (los parámetros se escriben como actualizar_simulacro.x para no confundirlos con columnas)
    update public.simulacros s
    set fecha = actualizar_simulacro.fecha, categoria = actualizar_simulacro.categoria, notas = actualizar_simulacro.notas
    where s.id = actualizar_simulacro.id and s.atleta_id = usuario_id
    returning s.id into editado_id;

    if editado_id is null then
        raise exception 'El simulacro no existe' using errcode = 'P0002';
    end if;

    -- 3. Actualizar los 24 tramos: cada lista se convierte en filas (tiempo, posición 1–8) y se cruza por tipo y orden
    update public.simulacros_tramos tr
    set tiempo_seg = t.tiempo_seg
    from (
        select 'carrera'::public.tipo_tramo as tipo_tramo, o.orden::smallint as orden, o.tiempo_seg from unnest(splits_carrera) with ordinality as o (tiempo_seg, orden)
        union all
        select 'estacion', o.orden, o.tiempo_seg from unnest(tiempos_estaciones) with ordinality as o (tiempo_seg, orden)
        union all
        select 'roxzone', o.orden, o.tiempo_seg from unnest(tiempos_roxzone) with ordinality as o (tiempo_seg, orden)
    ) t
    where tr.simulacro_id = editado_id and tr.tipo_tramo = t.tipo_tramo and tr.orden = t.orden;

    return editado_id;
end;
$$;

-- Solo los usuarios con sesión pueden ejecutarla
revoke all on function public.actualizar_simulacro(uuid, date, public.categoria_hyrox, text, integer[], integer[], integer[]) from public, anon;
grant execute on function public.actualizar_simulacro(uuid, date, public.categoria_hyrox, text, integer[], integer[], integer[]) to authenticated;
