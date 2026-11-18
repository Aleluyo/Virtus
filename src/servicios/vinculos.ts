'use client';

// IMPORTACIONES
import { useEffect, useState } from 'react'; // Estado del vínculo y recargas
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { sincronizar_coach } from '@/servicios/coach_sincronizacion'; // Recargar atletas tras aceptar
import { obtener_supabase } from '@/servicios/supabase'; // Cliente de Supabase
import { avisos_vinculo, cargar_coach_bd, cargar_vinculo_atleta_bd, finalizar_vinculo_bd, responder_vinculo_bd, solicitar_vinculo_bd } from '@/servicios/vinculos_repositorio'; // Supabase
import type { CoachPublicoBd, VinculoBd } from '@/servicios/vinculos_repositorio'; // Filas del vínculo
import type { SolicitudVinculo, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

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

// Estado del vínculo que ve el atleta en su sección Coach
export interface EstadoVinculoAtleta
{
    cargando: boolean;
    error: boolean;
    vinculo: VinculoBd | null;
    coach: CoachPublicoBd | null;
}

// VARIABLES
// Mensaje para cada error de solicitar_vinculo (códigos que lanza la función de la BD)
const errores_solicitud: Record<string, string> = {
    P0002: 'Ese código no existe. Revísalo con la otra persona.',
    '22023': 'El vínculo debe ser entre un atleta y un coach.',
    '23505': 'Ya tienes una solicitud o un vínculo activo con esa persona.',
    P0003: 'Ese coach es de otra rama: los coaches de HYROX trabajan solo con atletas de HYROX.',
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

// Carga el vínculo pendiente o activo del atleta y los datos del coach
export function useEstadoVinculoAtleta(atleta: UsuarioAtleta | null)
{
    const atleta_id = atleta?.id ?? null; // Id de Supabase
    const [recarga, set_recarga] = useState(0); // Fuerza una nueva lectura
    const [lectura_val, set_lectura_val] = useState<{ clave: string; vinculo: VinculoBd | null; coach: CoachPublicoBd | null } | null>(null); // Última lectura terminada
    const clave_val = `${atleta_id ?? ''}:${recarga}`; // Identifica la lectura vigente

    useEffect(() =>
    {
        let vigente_val = true; // Evita pisar el estado si el componente se desmonta

        if (!atleta_id)
        {
            return;
        }

        (async () =>
        {
            const vinculo_val = await cargar_vinculo_atleta_bd(atleta_id); // Vínculo actual
            const coach_val = vinculo_val ? await cargar_coach_bd(vinculo_val.coach_id) : null; // Datos del coach

            if (vigente_val)
            {
                set_lectura_val({ clave: `${atleta_id}:${recarga}`, vinculo: vinculo_val, coach: coach_val });
            }
        })();

        return () =>
        {
            vigente_val = false;
        };
    }, [atleta_id, recarga]);

    const cargando_val = Boolean(atleta_id) && lectura_val?.clave !== clave_val; // Lectura nueva en curso

    return {
        cargando: cargando_val,
        error: false,
        vinculo: atleta_id ? lectura_val?.vinculo ?? null : null,
        coach: atleta_id ? lectura_val?.coach ?? null : null,
        recargar: () => set_recarga((valor_val) => valor_val + 1),
    };
}

// Envía una solicitud de vínculo
export async function solicitar_vinculo(codigo_val: string): Promise<string | null>;
export async function solicitar_vinculo(atleta: UsuarioAtleta, codigo_val: string): Promise<boolean>;
export async function solicitar_vinculo(arg1: string | UsuarioAtleta, arg2?: string): Promise<string | null | boolean>
{
    if (typeof arg1 === 'string')
    {
        const codigo_limpio = arg1.trim().toUpperCase(); // Como lo guarda la BD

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

    const atleta = arg1;
    const codigo_val = arg2 ?? '';

    if (!atleta.id)
    {
        notificar('Inicia sesión para vincularte con tu coach.', 'aviso');

        return false;
    }

    if (!codigo_val.trim())
    {
        notificar('Escribe el código de tu coach.', 'aviso');

        return false;
    }

    const resultado_val = await solicitar_vinculo_bd(codigo_val); // La base valida el código

    notificar(resultado_val.mensaje, resultado_val.ok ? 'ok' : 'aviso');

    return resultado_val.ok;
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

// El atleta cancela su solicitud pendiente o termina el vínculo activo
export async function terminar_vinculo(vinculo_val: VinculoBd, mensaje_val: string): Promise<boolean>
{
    if (!(await finalizar_vinculo_bd(vinculo_val.id)))
    {
        notificar(avisos_vinculo.cambio, 'aviso');

        return false;
    }

    notificar(mensaje_val);

    return true;
}

// El coach acepta o rechaza una solicitud de vínculo
export async function responder_solicitud(solicitud_val: SolicitudVinculo, aceptar_val: boolean): Promise<boolean>
{
    if (!(await responder_vinculo_bd(solicitud_val.id, aceptar_val)))
    {
        notificar(avisos_vinculo.cambio, 'aviso');

        return false;
    }

    notificar(aceptar_val ? `${solicitud_val.atleta.nombre.split(' ')[0]} ya es tu cliente` : 'Solicitud rechazada');
    await sincronizar_coach(); // Carga al atleta nuevo o quita la solicitud

    return true;
}

// El coach termina el vínculo con un atleta
export async function terminar_vinculo_coach(vinculo_id: string, nombre_val: string): Promise<boolean>
{
    if (!(await finalizar_vinculo_bd(vinculo_id)))
    {
        notificar(avisos_vinculo.cambio, 'aviso');

        return false;
    }

    notificar(`Vínculo con ${nombre_val.split(' ')[0]} finalizado`);
    await sincronizar_coach(); // Deja de ver sus datos

    return true;
}
