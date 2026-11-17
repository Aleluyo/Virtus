'use client';

// IMPORTACIONES
import { useEffect, useState } from 'react'; // Estado del vínculo y recargas
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { sincronizar_coach } from '@/servicios/coach_sincronizacion'; // Recargar atletas tras aceptar
import { avisos_vinculo, cargar_coach_bd, cargar_vinculo_atleta_bd, finalizar_vinculo_bd, responder_vinculo_bd, solicitar_vinculo_bd } from '@/servicios/vinculos_repositorio'; // Supabase
import type { CoachPublicoBd, VinculoBd } from '@/servicios/vinculos_repositorio'; // Filas del vínculo
import type { SolicitudVinculo, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
// Estado del vínculo que ve el atleta en su sección Coach
export interface EstadoVinculoAtleta
{
    cargando: boolean;
    error: boolean;
    vinculo: VinculoBd | null;
    coach: CoachPublicoBd | null;
}

// FUNCIONES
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

// El atleta pide vincularse con el código que le dio su coach
export async function solicitar_vinculo(atleta: UsuarioAtleta, codigo_val: string): Promise<boolean>
{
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
