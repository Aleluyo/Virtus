-- VIRTUS · Rama (hombres o mujeres) de cada simulacro HYROX
-- Los pesos oficiales de HYROX dependen de la categoría y de la rama (por ejemplo, Sled Push Open: 152 kg
-- hombres y 102 kg mujeres). La rama se guarda en cada simulacro; los que ya existían quedan en 'hombres'.
-- crear_simulacro y actualizar_simulacro reciben la rama como último parámetro (opcional, 'hombres' por defecto).
-- Para cambiar sus parámetros hay que borrarlas y volver a crearlas: si solo se agregara una versión nueva,
-- quedarían dos funciones con el mismo nombre y la API no sabría a cuál llamar.

-- 1. RAMA
create type public.rama_hyrox as enum ('hombres', 'mujeres');

alter table public.simulacros add column rama public.rama_hyrox not null default 'hombres';

-- 2. FUNCIONES CON RAMA
drop function public.crear_simulacro(uuid, date, public.categoria_hyrox, text, integer[], integer[], integer[]);
drop function public.actualizar_simulacro(uuid, date, public.categoria_hyrox, text, integer[], integer[], integer[]);

-- RPC: CREAR SIMULACRO O BLOQUE HYROX (misma lógica que en 20261116000011, más la rama)
create function public.crear_simulacro(id uuid,
    fecha date,
    categoria public.categoria_hyrox,
    notas text,
    tiempos_estaciones integer[],
    splits_carrera integer[],
    tiempos_roxzone integer[],
    rama public.rama_hyrox default 'hombres'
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

    if not exists (select 1 from unnest(tiempos_estaciones) as o (tiempo_seg) where o.tiempo_seg > 0) then
        raise exception 'Se necesita el tiempo de al menos una estación' using errcode = '22023';
    end if;

    -- 2. Guardar el simulacro (los parámetros se escriben como crear_simulacro.x para no confundirlos con columnas)
    insert into public.simulacros (id, atleta_id, fecha, categoria, rama, notas)
    values (crear_simulacro.id, usuario_id, crear_simulacro.fecha, crear_simulacro.categoria, crear_simulacro.rama, crear_simulacro.notas)
    on conflict on constraint simulacros_pkey do nothing
    returning simulacros.id into nuevo_id;

    -- Reintento: el simulacro ya estaba guardado con sus tramos
    if nuevo_id is null then
        return crear_simulacro.id;
    end if;

    -- 3. Guardar los tramos que se hicieron
    insert into public.simulacros_tramos (simulacro_id, atleta_id, tipo_tramo, orden, estacion_id, tiempo_seg)
    select nuevo_id, usuario_id, t.tipo_tramo, t.orden, e.id, t.tiempo_seg
    from (
        select 'carrera'::public.tipo_tramo as tipo_tramo, o.orden::smallint as orden, o.tiempo_seg from unnest(splits_carrera) with ordinality as o (tiempo_seg, orden)
        union all
        select 'estacion', o.orden, o.tiempo_seg from unnest(tiempos_estaciones) with ordinality as o (tiempo_seg, orden)
        union all
        select 'roxzone', o.orden, o.tiempo_seg from unnest(tiempos_roxzone) with ordinality as o (tiempo_seg, orden)
    ) t
    left join public.estaciones_hyrox e on t.tipo_tramo = 'estacion' and e.numero = t.orden -- Carrera y Roxzone quedan sin estación
    where t.tiempo_seg > 0; -- Los tramos que no se hicieron no se guardan

    return nuevo_id;
end;
$$;

-- RPC: ACTUALIZAR SIMULACRO O BLOQUE HYROX (misma lógica que en 20261116000011, más la rama)
create function public.actualizar_simulacro(id uuid,
    fecha date,
    categoria public.categoria_hyrox,
    notas text,
    tiempos_estaciones integer[],
    splits_carrera integer[],
    tiempos_roxzone integer[],
    rama public.rama_hyrox default 'hombres'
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

    if not exists (select 1 from unnest(tiempos_estaciones) as o (tiempo_seg) where o.tiempo_seg > 0) then
        raise exception 'Se necesita el tiempo de al menos una estación' using errcode = '22023';
    end if;

    -- 2. Actualizar el simulacro
    update public.simulacros s
    set fecha = actualizar_simulacro.fecha, categoria = actualizar_simulacro.categoria, rama = actualizar_simulacro.rama, notas = actualizar_simulacro.notas
    where s.id = actualizar_simulacro.id and s.atleta_id = usuario_id
    returning s.id into editado_id;

    if editado_id is null then
        raise exception 'El simulacro no existe' using errcode = 'P0002';
    end if;

    -- 3. Reemplazar los tramos por los que se hicieron
    delete from public.simulacros_tramos tr where tr.simulacro_id = editado_id;

    insert into public.simulacros_tramos (simulacro_id, atleta_id, tipo_tramo, orden, estacion_id, tiempo_seg)
    select editado_id, usuario_id, t.tipo_tramo, t.orden, e.id, t.tiempo_seg
    from (
        select 'carrera'::public.tipo_tramo as tipo_tramo, o.orden::smallint as orden, o.tiempo_seg from unnest(splits_carrera) with ordinality as o (tiempo_seg, orden)
        union all
        select 'estacion', o.orden, o.tiempo_seg from unnest(tiempos_estaciones) with ordinality as o (tiempo_seg, orden)
        union all
        select 'roxzone', o.orden, o.tiempo_seg from unnest(tiempos_roxzone) with ordinality as o (tiempo_seg, orden)
    ) t
    left join public.estaciones_hyrox e on t.tipo_tramo = 'estacion' and e.numero = t.orden
    where t.tiempo_seg > 0;

    return editado_id;
end;
$$;

-- Solo los usuarios con sesión pueden ejecutarlas
revoke all on function public.crear_simulacro(uuid, date, public.categoria_hyrox, text, integer[], integer[], integer[], public.rama_hyrox) from public, anon;
revoke all on function public.actualizar_simulacro(uuid, date, public.categoria_hyrox, text, integer[], integer[], integer[], public.rama_hyrox) from public, anon;
grant execute on function public.crear_simulacro(uuid, date, public.categoria_hyrox, text, integer[], integer[], integer[], public.rama_hyrox) to authenticated;
grant execute on function public.actualizar_simulacro(uuid, date, public.categoria_hyrox, text, integer[], integer[], integer[], public.rama_hyrox) to authenticated;
