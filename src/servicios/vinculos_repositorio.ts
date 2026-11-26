// IMPORTACIONES
import { obtener_supabase } from '@/servicios/supabase'; // Cliente de Supabase del navegador

// TIPOS
// Estado de un vínculo atleta–coach guardado en Supabase
export type EstadoVinculoBd = 'pendiente' | 'activa' | 'rechazada' | 'finalizada';

// Fila de la tabla vinculos
export interface VinculoBd
{
    id: string;
    atleta_id: string;
    coach_id: string;
    iniciado_por: string;
    estado: EstadoVinculoBd;
    aceptado_en: string | null;
    finalizado_en: string | null;
    creado_en: string;
}

// Datos públicos del coach que ve el atleta
export interface CoachPublicoBd
{
    id: string;
    nombre: string;
    especialidad: string | null;
}

// FUNCIONES
// Vínculo pendiente o activo del atleta; null si no tiene o falla la lectura
export async function cargar_vinculo_atleta_bd(atleta_id: string): Promise<VinculoBd | null>
{
    const { data, error } = await obtener_supabase()
        .from('vinculos')
        .select('*')
        .eq('atleta_id', atleta_id)
        .in('estado', ['pendiente', 'activa'])
        .order('creado_en', { ascending: false })
        .limit(1)
        .maybeSingle(); // El índice único garantiza como máximo uno activo

    return error ? null : data as VinculoBd | null;
}

// Solicitudes pendientes que recibió el coach; null si falla la lectura
export async function cargar_solicitudes_vinculo_bd(coach_id: string): Promise<VinculoBd[] | null>
{
    const { data, error } = await obtener_supabase()
        .from('vinculos')
        .select('*')
        .eq('coach_id', coach_id)
        .eq('estado', 'pendiente')
        .order('creado_en', { ascending: false }); // De la más reciente a la más antigua

    return error ? null : data as VinculoBd[];
}

// Nombre y especialidad de un coach vinculado o pendiente; null si falla la lectura
export async function cargar_coach_bd(coach_id: string): Promise<CoachPublicoBd | null>
{
    const { data, error } = await obtener_supabase()
        .from('perfiles')
        .select('id, nombre, perfiles_coach(especialidad)')
        .eq('id', coach_id)
        .maybeSingle(); // La RLS deja verlo si hay vínculo pendiente o activo

    if (error || !data)
    {
        return null;
    }

    const fila_val = data as unknown as { id: string; nombre: string; perfiles_coach: { especialidad: string | null } | null }; // Perfil con su especialidad

    return { id: fila_val.id, nombre: fila_val.nombre, especialidad: fila_val.perfiles_coach?.especialidad ?? null };
}

// Código que el coach comparte para que sus atletas se vinculen; null si falla la lectura
export async function cargar_codigo_vinculo_bd(coach_id: string): Promise<string | null>
{
    const { data, error } = await obtener_supabase()
        .from('perfiles')
        .select('codigo_vinculo')
        .eq('id', coach_id)
        .maybeSingle(); // Solo el perfil propio

    return error ? null : data?.codigo_vinculo ?? null;
}
