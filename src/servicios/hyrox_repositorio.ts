// IMPORTACIONES
import { obtener_supabase } from '@/servicios/supabase'; // Cliente de Supabase del navegador
import { simulacro_a_bd, simulacros_desde_bd } from '@/lib/hyrox_bd'; // Adaptador dominio ↔ tablas
import type { Simulacro } from '@/tipos/dominio'; // Tipos de dominio

// FUNCIONES
// Guarda un simulacro con sus 24 tramos (función crear_simulacro: una sola transacción, a nombre del atleta con sesión).
// Repetir la llamada con el mismo id no duplica nada.
export async function crear_simulacro_bd(simulacro_val: Simulacro): Promise<boolean>
{
    const { error } = await obtener_supabase().rpc('crear_simulacro', simulacro_a_bd(simulacro_val)); // Simulacro y tramos

    return !error;
}

// Simulacros del atleta con sus tramos, del más antiguo al más reciente; null si falla la lectura
export async function cargar_simulacros_bd(atleta_id: string): Promise<Simulacro[] | null>
{
    const { data, error } = await obtener_supabase()
        .from('simulacros')
        .select('id, fecha, categoria, notas, simulacros_tramos(tipo_tramo, orden, tiempo_seg)')
        .eq('atleta_id', atleta_id)
        .order('fecha', { ascending: true }); // Filas del atleta

    return error ? null : simulacros_desde_bd(data);
}
