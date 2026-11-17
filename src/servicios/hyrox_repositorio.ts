// IMPORTACIONES
import { obtener_supabase } from '@/servicios/supabase'; // Cliente de Supabase del navegador
import { categoria_a_bd, categoria_desde_bd, simulacro_a_bd, simulacro_desde_bd, simulacros_desde_bd } from '@/lib/hyrox_bd'; // Adaptador dominio ↔ tablas
import type { FilaBloque } from '@/lib/hyrox_bd'; // Fila de bloques rápidos
import type { CategoriaHyrox, MetasHyrox, Simulacro } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const select_bloque = 'id, atleta_id, fecha, titulo, tiempo_seg, pulso_medio, sensaciones'; // Columnas de un bloque rápido

// FUNCIONES
// Guarda (alta o reintento) un bloque HYROX rápido; repetir con el mismo id no lo duplica
export async function guardar_bloque_bd(bloque_val: FilaBloque): Promise<boolean>
{
    const { error } = await obtener_supabase().from('bloques_hyrox').upsert(bloque_val, { onConflict: 'id' }); // Fila insertada o actualizada

    return !error;
}

// Bloques rápidos del atleta, del más antiguo al más reciente; null si falla la lectura
export async function cargar_bloques_bd(atleta_id: string): Promise<FilaBloque[] | null>
{
    const { data, error } = await obtener_supabase().from('bloques_hyrox').select(select_bloque).eq('atleta_id', atleta_id).order('fecha', { ascending: true }); // Filas del atleta

    return error ? null : data;
}

// Bloques rápidos de varios atletas (los vinculados al coach; la RLS los limita), agrupados por atleta; null si falla la lectura
export async function cargar_bloques_atletas_bd(atleta_ids: string[]): Promise<Map<string, FilaBloque[]> | null>
{
    const mapa_val = new Map<string, FilaBloque[]>(); // Atleta → bloques

    if (!atleta_ids.length)
    {
        return mapa_val;
    }

    const { data, error } = await obtener_supabase().from('bloques_hyrox').select(select_bloque).in('atleta_id', atleta_ids).order('fecha', { ascending: true }); // Filas de los atletas vinculados

    if (error)
    {
        return null;
    }

    for (const fila_val of data)
    {
        mapa_val.set(fila_val.atleta_id, [...(mapa_val.get(fila_val.atleta_id) ?? []), fila_val]);
    }

    return mapa_val;
}

// Guarda un simulacro con sus 24 tramos (función crear_simulacro: una sola transacción, a nombre del atleta con sesión).
// Repetir la llamada con el mismo id no duplica nada.
export async function crear_simulacro_bd(simulacro_val: Simulacro): Promise<boolean>
{
    const { error } = await obtener_supabase().rpc('crear_simulacro', simulacro_a_bd(simulacro_val)); // Simulacro y tramos

    return !error;
}

// Corrige un simulacro ya guardado y sus 24 tramos (función actualizar_simulacro: una sola transacción)
export async function actualizar_simulacro_bd(simulacro_val: Simulacro): Promise<boolean>
{
    const { error } = await obtener_supabase().rpc('actualizar_simulacro', simulacro_a_bd(simulacro_val)); // Simulacro y tramos

    return !error;
}

// Elimina un simulacro del atleta; la cascada de la BD borra sus tramos
export async function eliminar_simulacro_bd(id_simulacro: string, atleta_id: string): Promise<boolean>
{
    const { error } = await obtener_supabase().from('simulacros').delete().eq('id', id_simulacro).eq('atleta_id', atleta_id); // Solo el del atleta

    return !error;
}

// Simulacros del atleta con sus tramos, del más antiguo al más reciente; null si falla la lectura
export async function cargar_simulacros_bd(atleta_id: string): Promise<Simulacro[] | null>
{
    const { data, error } = await obtener_supabase()
        .from('simulacros')
        .select('id, fecha, categoria, rama, notas, simulacros_tramos(tipo_tramo, orden, tiempo_seg)')
        .eq('atleta_id', atleta_id)
        .order('fecha', { ascending: true }); // Filas del atleta

    return error ? null : simulacros_desde_bd(data);
}

// Simulacros y bloques de varios atletas (los vinculados al coach; la RLS los limita), agrupados por atleta; null si falla la lectura
export async function cargar_simulacros_atletas_bd(atleta_ids: string[]): Promise<Map<string, Simulacro[]> | null>
{
    const mapa_val = new Map<string, Simulacro[]>(); // Atleta → simulacros

    if (!atleta_ids.length)
    {
        return mapa_val;
    }

    const { data, error } = await obtener_supabase()
        .from('simulacros')
        .select('id, atleta_id, fecha, categoria, rama, notas, simulacros_tramos(tipo_tramo, orden, tiempo_seg)')
        .in('atleta_id', atleta_ids)
        .order('fecha', { ascending: true }); // Filas de los atletas vinculados

    if (error)
    {
        return null;
    }

    for (const fila_val of data)
    {
        const simulacro_val = simulacro_desde_bd(fila_val); // Simulacro con sus tramos

        if (simulacro_val)
        {
            mapa_val.set(fila_val.atleta_id, [...(mapa_val.get(fila_val.atleta_id) ?? []), simulacro_val]);
        }
    }

    return mapa_val;
}

// Objetivos de tiempo del atleta, por categoría; null si falla la lectura
export async function cargar_metas_hyrox_bd(atleta_id: string): Promise<MetasHyrox | null>
{
    const { data, error } = await obtener_supabase().from('metas_hyrox').select('categoria, objetivo_seg').eq('atleta_id', atleta_id); // Filas del atleta

    if (error)
    {
        return null;
    }

    const metas_val: MetasHyrox = {}; // Categoría → segundos

    for (const fila_val of data)
    {
        metas_val[categoria_desde_bd(fila_val.categoria)] = fila_val.objetivo_seg;
    }

    return metas_val;
}

// Guarda (alta o cambio) el objetivo de tiempo de una categoría
export async function guardar_meta_hyrox_bd(atleta_id: string, categoria_val: CategoriaHyrox, objetivo_seg: number): Promise<boolean>
{
    const { error } = await obtener_supabase().from('metas_hyrox').upsert({ atleta_id, categoria: categoria_a_bd(categoria_val), objetivo_seg }, { onConflict: 'atleta_id,categoria' }); // Una fila por categoría

    return !error;
}
