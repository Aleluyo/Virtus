'use client';

// IMPORTACIONES
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { useCuenta } from '@/estado/useCuenta'; // Cuenta activa
import { modificar_usuario } from '@/servicios/cuenta'; // Escritura del store
import { marcar_importado, sigue_activa, una_carga_por_cuenta, ya_importado } from '@/servicios/sincronizacion_comun'; // Marcas de importación y una carga por cuenta
import { cargar_metas_hyrox_bd, cargar_simulacros_bd, crear_simulacro_bd } from '@/servicios/hyrox_repositorio'; // Supabase
import { atleta_id_actual } from '@/servicios/running_repositorio'; // Atleta con sesión
import { crear_bloque, estaciones_hechas } from '@/lib/calculos_hyrox'; // Fábrica de simulacros y bloques
import { crear_uuid, es_uuid } from '@/lib/numeros'; // Ids de Supabase
import type { Simulacro, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const aviso_carga = 'No se pudieron cargar tus simulacros desde la nube.';
const aviso_importacion = 'Algunos simulacros locales no se pudieron subir. Se reintentará al volver a entrar.';
const cargas_en_curso = new Map<string, Promise<boolean>>(); // Carga en curso de cada cuenta

// FUNCIONES
// Simulacros de la cuenta leídos del store en el momento
function simulacros_locales(correo_val: string)
{
    return (useCuenta.getState().usuarios[correo_val] as UsuarioAtleta | undefined)?.datos.simulacros ?? [];
}

// Sube una sola vez los simulacros que vivían en localStorage, sin duplicar los que ya están en Supabase
async function importar_locales(correo_val: string, simulacros_nube: Simulacro[]): Promise<boolean>
{
    // Los ids antiguos ('s...') se cambian por UUID antes de subir: si la subida se corta, el reintento usa los mismos ids
    modificar_usuario<UsuarioAtleta>(correo_val, (copia_val) =>
    {
        copia_val.datos.simulacros = copia_val.datos.simulacros.map((simulacro_val) => (es_uuid(simulacro_val.id) ? simulacro_val : { ...simulacro_val, id: crear_uuid() }));
    });

    const ids_nube = new Set(simulacros_nube.map((simulacro_val) => simulacro_val.id)); // Lo que ya está guardado
    let correcto_val = true; // Todas las escrituras fueron bien

    for (const simulacro_val of simulacros_locales(correo_val))
    {
        // Sin ninguna estación con tiempo no hay nada que guardar
        if (ids_nube.has(simulacro_val.id) || !estaciones_hechas(simulacro_val))
        {
            continue;
        }

        correcto_val = (await crear_simulacro_bd(crear_bloque(simulacro_val))) && correcto_val;
    }

    return correcto_val;
}

// Carga los simulacros y los objetivos desde Supabase; en la primera visita sube los simulacros que ya estaban en este navegador
async function sincronizar_interno(correo_val: string): Promise<boolean>
{
    const atleta_val = useCuenta.getState().usuarios[correo_val]; // Usuario de la cuenta que pidió la carga

    if (!atleta_val || atleta_val.rol !== 'atleta')
    {
        return false;
    }

    const atleta_id = await atleta_id_actual(); // Dueño de las filas

    if (!atleta_id)
    {
        return false;
    }

    let simulacros_val = await cargar_simulacros_bd(atleta_id); // Simulacros de la nube

    if (!simulacros_val)
    {
        notificar(aviso_carga, 'aviso');

        return false;
    }

    // Primera vez en este navegador: se sube lo local antes de reemplazarlo
    if (!ya_importado('virtus.hyrox.importado', correo_val))
    {
        if (!(await importar_locales(correo_val, simulacros_val)))
        {
            notificar(aviso_importacion, 'aviso');

            return false;
        }

        simulacros_val = await cargar_simulacros_bd(atleta_id) ?? simulacros_val;
        marcar_importado('virtus.hyrox.importado', correo_val);
    }

    const simulacros_nube = simulacros_val; // Lista definitiva
    const metas_nube = await cargar_metas_hyrox_bd(atleta_id); // Objetivos por categoría; si la lectura falla se conservan los que había

    // Si en medio entró otra cuenta, las lecturas ya usaron su sesión: no se escribe nada
    if (!sigue_activa(correo_val))
    {
        return false;
    }

    modificar_usuario<UsuarioAtleta>(correo_val, (copia_val) =>
    {
        copia_val.datos.simulacros = simulacros_nube;

        if (metas_nube)
        {
            copia_val.datos.metas_hyrox = metas_nube;
        }
    });

    return true;
}

// Punto de entrada: una sola carga a la vez por cuenta
export function sincronizar_hyrox(): Promise<boolean>
{
    return una_carga_por_cuenta(cargas_en_curso, sincronizar_interno);
}
