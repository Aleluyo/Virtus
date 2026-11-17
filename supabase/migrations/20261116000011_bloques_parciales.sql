-- VIRTUS · Bloques parciales de HYROX
-- Un bloque parcial es un entrenamiento con solo algunas de las 8 estaciones (y los km o transiciones que se midieron).
-- Se guarda en las mismas tablas que un simulacro completo, pero solo con los tramos que sí se hicieron:
-- un simulacro completo tiene 24 tramos y un bloque parcial tiene menos.
-- crear_simulacro y actualizar_simulacro siguen recibiendo 3 listas de 8 valores; un 0 (o null) significa
-- "este tramo no se hizo" y no se guarda. Antes un 0 daba error, así que las llamadas que ya funcionaban no cambian.

-- RPC: CREAR SIMULACRO O BLOQUE HYROX
-- Pasos:
--   1. Valida que cada lista traiga exactamente 8 valores y que haya al menos una estación con tiempo.
--   2. Inserta el simulacro. Si ya existía ese id (reintento del modo offline), no hace nada más.
--   3. Convierte las 3 listas en filas de simulacros_tramos, sin los tramos en 0, y enlaza cada estación con su catálogo.
-- Todo ocurre en una transacción. Es security invoker: corre como el atleta, así que la RLS impide registrar a nombre de otro.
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

    if not exists (select 1 from unnest(tiempos_estaciones) as o (tiempo_seg) where o.tiempo_seg > 0) then
        raise exception 'Se necesita el tiempo de al menos una estación' using errcode = '22023';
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

    -- 3. Guardar los tramos que se hicieron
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
    left join public.estaciones_hyrox e on t.tipo_tramo = 'estacion' and e.numero = t.orden -- Carrera y Roxzone quedan sin estación
    where t.tiempo_seg > 0; -- Los tramos que no se hicieron no se guardan

    return nuevo_id;
end;
$$;

-- RPC: ACTUALIZAR SIMULACRO O BLOQUE HYROX
-- Pasos:
--   1. Valida las listas igual que crear_simulacro.
--   2. Actualiza el simulacro del atleta con sesión. Si no existe o es de otro atleta, da error.
--   3. Reemplaza sus tramos por los nuevos (al corregir pueden cambiar las estaciones que se hicieron).
-- Todo ocurre en una transacción: o cambian el simulacro y sus tramos, o no cambia nada.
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

    if not exists (select 1 from unnest(tiempos_estaciones) as o (tiempo_seg) where o.tiempo_seg > 0) then
        raise exception 'Se necesita el tiempo de al menos una estación' using errcode = '22023';
    end if;

    -- 2. Actualizar el simulacro (los parámetros se escriben como actualizar_simulacro.x para no confundirlos con columnas)
    update public.simulacros s
    set fecha = actualizar_simulacro.fecha, categoria = actualizar_simulacro.categoria, notas = actualizar_simulacro.notas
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
    left join public.estaciones_hyrox e on t.tipo_tramo = 'estacion' and e.numero = t.orden -- Carrera y Roxzone quedan sin estación
    where t.tiempo_seg > 0; -- Los tramos que no se hicieron no se guardan

    return editado_id;
end;
$$;
