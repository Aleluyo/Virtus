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

// Resultado de pedir un vínculo con un código
export interface ResultadoSolicitudVinculo
{
    ok: boolean;
    mensaje: string;
}

// VARIABLES
const aviso_solicitud = 'No se pudo enviar la solicitud. Revisa tu conexión e inténtalo de nuevo.';
const aviso_cambio = 'No se pudo actualizar el vínculo. Revisa tu conexión e inténtalo de nuevo.';
const aviso_lectura = 'No se pudo cargar el vínculo con tu coach.';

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

// Crea la solicitud de vínculo con el código del coach (RPC solicitar_vinculo)
export async function solicitar_vinculo_bd(codigo_val: string): Promise<ResultadoSolicitudVinculo>
{
    const { error } = await obtener_supabase().rpc('solicitar_vinculo', { codigo: codigo_val.trim().toUpperCase() }); // La base valida el código

    if (!error)
    {
        return { ok: true, mensaje: 'Solicitud enviada a tu coach' };
    }

    const mensaje_val = error.message || aviso_solicitud; // Los errores de la RPC ya vienen en español

    return { ok: false, mensaje: mensaje_val };
}

// Acepta o rechaza una solicitud pendiente
export async function responder_vinculo_bd(vinculo_id: string, aceptar_val: boolean): Promise<boolean>
{
    const { error } = await obtener_supabase()
        .from('vinculos')
        .update({ estado: aceptar_val ? 'activa' : 'rechazada' })
        .eq('id', vinculo_id); // El trigger valida quién puede responder

    return !error;
}

// Cancela una solicitud pendiente o termina un vínculo activo
export async function finalizar_vinculo_bd(vinculo_id: string): Promise<boolean>
{
    const { error } = await obtener_supabase()
        .from('vinculos')
        .update({ estado: 'finalizada' })
        .eq('id', vinculo_id); // El trigger valida el cambio

    return !error;
}

// Avisos reutilizables por los servicios de la interfaz
export const avisos_vinculo = { solicitud: aviso_solicitud, cambio: aviso_cambio, lectura: aviso_lectura };
