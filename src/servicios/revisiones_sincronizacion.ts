'use client';

// IMPORTACIONES
import { useCuenta } from '@/estado/useCuenta'; // Cuentas del navegador
import { modificar_usuario } from '@/servicios/cuenta'; // Escritura del store
import { cargar_comunicacion_bd, vinculo_activo_bd } from '@/servicios/mensajes_repositorio'; // Vínculo activo, mensajes y notas del coach
import { cargar_revisiones_atleta_bd } from '@/servicios/revisiones_repositorio'; // Supabase
import { sigue_activa, una_carga_por_cuenta } from '@/servicios/sincronizacion_comun'; // Una carga por cuenta
import type { UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const cargas_en_curso = new Map<string, Promise<boolean>>(); // Carga en curso de cada cuenta

// FUNCIONES
// Trae lo que llega del coach al atleta (revisiones de video, mensajes y notas) y reemplaza lo que vive en este navegador
async function sincronizar_interno(correo_val: string): Promise<boolean>
{
    const atleta_val = useCuenta.getState().usuarios[correo_val]; // Usuario de la cuenta que pidió la carga

    if (!atleta_val || atleta_val.rol !== 'atleta' || !atleta_val.id)
    {
        return false;
    }

    const atleta_id = atleta_val.id; // Id de Supabase
    const [videos_val, vinculo_val] = await Promise.all([cargar_revisiones_atleta_bd(atleta_id), vinculo_activo_bd(atleta_id)]); // Revisiones y coach activo
    // Sin coach activo no hay mensajes; si no se pudo leer el vínculo, null conserva lo que había
    const comunicacion_val = vinculo_val ? await cargar_comunicacion_bd([{ id: vinculo_val.id, atleta_id }]) : vinculo_val === null ? { mensajes: new Map(), notas: new Map() } : null;

    // Si en medio entró otra cuenta, las lecturas ya usaron su sesión: no se escribe nada
    if (!videos_val || !sigue_activa(correo_val))
    {
        return false;
    }

    modificar_usuario<UsuarioAtleta>(correo_val, (copia_val) =>
    {
        const locales_val = copia_val.datos.videos.filter((video_val) => !video_val.ruta && !videos_val.some((nube_val) => nube_val.id === video_val.id)); // Videos viejos que solo viven en este navegador

        copia_val.datos.videos = [...videos_val, ...locales_val];

        // Si no se pudieron leer, se conservan los que había
        if (comunicacion_val)
        {
            copia_val.datos.mensajes = comunicacion_val.mensajes.get(atleta_id) ?? [];
            copia_val.datos.notas_coach = comunicacion_val.notas.get(atleta_id) ?? [];
        }
    });

    return true;
}

// Punto de entrada: una sola carga a la vez por cuenta
export function sincronizar_revisiones(): Promise<boolean>
{
    return una_carga_por_cuenta(cargas_en_curso, sincronizar_interno);
}
