'use client';

// IMPORTACIONES
import { obtener_supabase } from '@/servicios/supabase'; // Cliente de Supabase

// TIPOS
export type EstadoVinculo = 'pendiente' | 'activa' | 'rechazada' | 'finalizada';

// Vínculo visto desde quien tiene la sesión: con quién es y si la solicitud la mandó él
export interface VinculoVista
{
    id: string;
    estado: EstadoVinculo;
    iniciado_por_mi: boolean;
    otro_id: string;
    otro_nombre: string;
}

// VARIABLES
// Mensaje para cada error de solicitar_vinculo (códigos que lanza la función de la BD)
const errores_solicitud: Record<string, string> = {
    P0002: 'Ese código no existe. Revísalo con la otra persona.',
    '22023': 'El vínculo debe ser entre un atleta y un coach.',
    '23505': 'Ya tienes una solicitud o un vínculo activo con esa persona.',
    '42501': 'Inicia sesión para vincularte.',
};

// FUNCIONES
// Id de quien tiene la sesión, o null
async function usuario_id_actual()
{
    const { data, error } = await obtener_supabase().auth.getUser(); // Usuario de Supabase Auth

    return error || !data.user ? null : data.user.id;
}

// Código de vinculación propio (lo comparte el atleta o el coach); null si falla la lectura
export async function obtener_mi_codigo(): Promise<string | null>
{
    const usuario_id = await usuario_id_actual(); // Quien pregunta

    if (!usuario_id)
    {
        return null;
    }

    const { data, error } = await obtener_supabase().from('perfiles').select('codigo_vinculo').eq('id', usuario_id).single(); // Perfil propio

    return error ? null : data.codigo_vinculo;
}

// Vínculos pendientes y activos propios, con el nombre de la otra persona; null si falla la lectura
export async function cargar_vinculos(): Promise<VinculoVista[] | null>
{
    const usuario_id = await usuario_id_actual(); // Quien pregunta
    const supabase = obtener_supabase(); // Cliente

    if (!usuario_id)
    {
        return null;
    }

    const { data, error } = await supabase.from('vinculos').select('id, atleta_id, coach_id, estado, iniciado_por').in('estado', ['pendiente', 'activa']).order('creado_en', { ascending: false }); // La RLS deja solo los propios

    if (error)
    {
        return null;
    }

    const otros_val = data.map((fila_val) => (fila_val.atleta_id === usuario_id ? fila_val.coach_id : fila_val.atleta_id)); // La otra persona de cada vínculo
    const { data: perfiles_val } = otros_val.length ? await supabase.from('perfiles').select('id, nombre').in('id', otros_val) : { data: [] }; // Nombres (la RLS los deja ver en pendiente o activa)
    const nombres_val = new Map((perfiles_val ?? []).map((perfil_val) => [perfil_val.id, perfil_val.nombre])); // Id → nombre

    return data.map((fila_val, indice_val) => ({
        id: fila_val.id,
        estado: fila_val.estado as EstadoVinculo,
        iniciado_por_mi: fila_val.iniciado_por === usuario_id,
        otro_id: otros_val[indice_val],
        otro_nombre: nombres_val.get(otros_val[indice_val]) || 'Sin nombre',
    }));
}

// Envía una solicitud a quien tenga ese código; devuelve el mensaje de error o null
export async function solicitar_vinculo(codigo_val: string): Promise<string | null>
{
    const codigo_limpio = codigo_val.trim().toUpperCase(); // Como lo guarda la BD

    if (codigo_limpio.length !== 8)
    {
        return 'El código tiene 8 caracteres.';
    }

    const { error } = await obtener_supabase().rpc('solicitar_vinculo', { codigo: codigo_limpio }); // La BD valida todo

    if (error)
    {
        return errores_solicitud[error.code] ?? 'No se pudo enviar la solicitud. Inténtalo de nuevo.';
    }

    return null;
}

// Acepta, rechaza, cancela o termina un vínculo (el trigger de la BD valida quién puede hacer cada cambio)
export async function cambiar_estado_vinculo(id_vinculo: string, estado_val: EstadoVinculo): Promise<string | null>
{
    const { error } = await obtener_supabase().from('vinculos').update({ estado: estado_val }).eq('id', id_vinculo); // Solo la columna estado es editable

    if (error)
    {
        return error.code === '23505' ? 'Ya tienes un coach activo. Termina ese vínculo antes de aceptar otro.' : 'No se pudo actualizar el vínculo. Inténtalo de nuevo.';
    }

    return null;
}
