// IMPORTACIONES
import { obtener_supabase } from '@/servicios/supabase'; // Cliente de Supabase del navegador
import { carrera_a_bd, carrera_desde_bd, meta_a_bd, meta_desde_bd, programada_a_bd, programada_desde_bd } from '@/lib/running_bd'; // Adaptador dominio ↔ tablas
import type { Carrera, CarreraProgramada, MetaCarrera } from '@/tipos/dominio'; // Tipos de dominio

// FUNCIONES
// Id del atleta con sesión abierta (auth.uid()); null si no hay sesión
export async function atleta_id_actual(): Promise<string | null>
{
    const { data, error } = await obtener_supabase().auth.getUser(); // Usuario de Supabase Auth

    return error || !data.user ? null : data.user.id;
}

// Guarda (alta o edición) una carrera del atleta
export async function guardar_carrera_bd(carrera_val: Carrera, atleta_id: string): Promise<boolean>
{
    const { error } = await obtener_supabase().from('carreras').upsert(carrera_a_bd(carrera_val, atleta_id), { onConflict: 'id' }); // Fila insertada o actualizada

    return !error;
}

// Corrige una carrera existente del atleta (el coach no puede crear carreras nuevas)
export async function actualizar_carrera_bd(carrera_val: Carrera, atleta_id: string): Promise<boolean>
{
    const { error } = await obtener_supabase().from('carreras').update(carrera_a_bd(carrera_val, atleta_id)).eq('id', carrera_val.id).eq('atleta_id', atleta_id); // Solo la carrera indicada

    return !error;
}

// Elimina una carrera del atleta
export async function eliminar_carrera_bd(id_carrera: string, atleta_id: string): Promise<boolean>
{
    const { error } = await obtener_supabase().from('carreras').delete().eq('id', id_carrera).eq('atleta_id', atleta_id); // Solo la del atleta

    return !error;
}

// Guarda (alta o edición) una carrera programada
export async function guardar_programada_bd(programada_val: CarreraProgramada, atleta_id: string): Promise<boolean>
{
    const { error } = await obtener_supabase().from('carreras_programadas').upsert(programada_a_bd(programada_val, atleta_id), { onConflict: 'id' }); // Fila insertada o actualizada

    return !error;
}

// Elimina una carrera programada del atleta
export async function eliminar_programada_bd(id_programada: string, atleta_id: string): Promise<boolean>
{
    const { error } = await obtener_supabase().from('carreras_programadas').delete().eq('id', id_programada).eq('atleta_id', atleta_id); // Solo la del atleta

    return !error;
}

// Elimina las carreras programadas de un día menos la que se conserva (reemplazo del mismo día)
export async function limpiar_programadas_bd(fecha_val: string, atleta_id: string, conservar_id: string | null): Promise<boolean>
{
    const consulta_val = obtener_supabase().from('carreras_programadas').delete().eq('atleta_id', atleta_id).eq('fecha', fecha_val); // Día del atleta
    const { error } = conservar_id ? await consulta_val.neq('id', conservar_id) : await consulta_val; // Respeta la que se queda

    return !error;
}

// Guarda (alta o edición) una meta de running
export async function guardar_meta_bd(meta_val: MetaCarrera, atleta_id: string): Promise<boolean>
{
    const { error } = await obtener_supabase().from('metas_running').upsert(meta_a_bd(meta_val, atleta_id), { onConflict: 'id' }); // Fila insertada o actualizada

    return !error;
}

// Elimina una meta de running del atleta
export async function eliminar_meta_bd(id_meta: string, atleta_id: string): Promise<boolean>
{
    const { error } = await obtener_supabase().from('metas_running').delete().eq('id', id_meta).eq('atleta_id', atleta_id); // Solo la del atleta

    return !error;
}

// Carreras del atleta, de la más antigua a la más reciente; null si falla la lectura
export async function cargar_carreras_bd(atleta_id: string): Promise<Carrera[] | null>
{
    const { data, error } = await obtener_supabase().from('carreras').select('*').eq('atleta_id', atleta_id).order('fecha', { ascending: true }); // Filas del atleta

    return error ? null : data.map(carrera_desde_bd);
}

// Carreras programadas del atleta; null si falla la lectura
export async function cargar_programadas_bd(atleta_id: string): Promise<CarreraProgramada[] | null>
{
    const { data, error } = await obtener_supabase().from('carreras_programadas').select('*').eq('atleta_id', atleta_id).order('fecha', { ascending: true }); // Filas del atleta

    return error ? null : data.map(programada_desde_bd);
}

// Metas de running del atleta; null si falla la lectura
export async function cargar_metas_bd(atleta_id: string): Promise<MetaCarrera[] | null>
{
    const { data, error } = await obtener_supabase().from('metas_running').select('*').eq('atleta_id', atleta_id).order('creado_en', { ascending: true }); // Filas del atleta

    return error ? null : data.map(meta_desde_bd);
}
