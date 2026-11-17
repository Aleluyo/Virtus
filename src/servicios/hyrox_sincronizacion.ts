'use client';

// IMPORTACIONES
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { useCuenta } from '@/estado/useCuenta'; // Cuenta activa
import { modificar_activo } from '@/servicios/cuenta'; // Escritura del store
import { cargar_simulacros_bd, crear_simulacro_bd } from '@/servicios/hyrox_repositorio'; // Supabase
import { atleta_id_actual } from '@/servicios/running_repositorio'; // Atleta con sesión
import { estaciones_hyrox } from '@/datos/estaciones_hyrox'; // Estaciones de un simulacro
import { crear_simulacro } from '@/lib/calculos_hyrox'; // Fábrica de simulacros
import { crear_uuid, es_uuid } from '@/lib/numeros'; // Ids de Supabase
import type { Simulacro, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const clave_importado = 'virtus.hyrox.importado'; // Correos que ya subieron sus simulacros locales
const aviso_carga = 'No se pudieron cargar tus simulacros desde la nube.';
const aviso_importacion = 'Algunos simulacros locales no se pudieron subir. Se reintentará al volver a entrar.';
let en_curso: Promise<boolean> | null = null; // Evita dos cargas simultáneas

// FUNCIONES
// Correos que ya importaron sus simulacros locales en este navegador
function leer_importados(): Record<string, boolean>
{
    if (typeof window === 'undefined')
    {
        return {};
    }

    try
    {
        return JSON.parse(window.localStorage.getItem(clave_importado) ?? '{}') as Record<string, boolean>;
    }
    catch
    {
        return {};
    }
}

// Marca el correo como importado; si no hay almacenamiento, se reintenta en la próxima carga
function marcar_importado(correo_val: string)
{
    if (typeof window === 'undefined')
    {
        return;
    }

    try
    {
        const mapa_val = leer_importados(); // Importaciones previas
        mapa_val[correo_val] = true;
        window.localStorage.setItem(clave_importado, JSON.stringify(mapa_val));
    }
    catch
    {
        // Sin almacenamiento disponible: no se marca y se reintenta
    }
}

// Simulacros del atleta activo leídos del store en el momento
function simulacros_locales(correo_val: string)
{
    return (useCuenta.getState().usuarios[correo_val] as UsuarioAtleta | undefined)?.datos.simulacros ?? [];
}

// ¿El simulacro local trae sus 8 estaciones con tiempo? (los incompletos no se pueden guardar)
function es_completo(simulacro_val: Simulacro)
{
    return simulacro_val.tiempos_estaciones.length === estaciones_hyrox.length && simulacro_val.tiempos_estaciones.every((segundos_val) => segundos_val > 0);
}

// Sube una sola vez los simulacros que vivían en localStorage, sin duplicar los que ya están en Supabase
async function importar_locales(correo_val: string, simulacros_nube: Simulacro[]): Promise<boolean>
{
    // Los ids antiguos ('s...') se cambian por UUID antes de subir: si la subida se corta, el reintento usa los mismos ids
    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.simulacros = copia_val.datos.simulacros.map((simulacro_val) => (es_uuid(simulacro_val.id) ? simulacro_val : { ...simulacro_val, id: crear_uuid() }));
    });

    const ids_nube = new Set(simulacros_nube.map((simulacro_val) => simulacro_val.id)); // Lo que ya está guardado
    let correcto_val = true; // Todas las escrituras fueron bien

    for (const simulacro_val of simulacros_locales(correo_val))
    {
        if (ids_nube.has(simulacro_val.id) || !es_completo(simulacro_val))
        {
            continue;
        }

        correcto_val = (await crear_simulacro_bd(crear_simulacro(simulacro_val))) && correcto_val;
    }

    return correcto_val;
}

// Carga los simulacros desde Supabase; en la primera visita sube los que ya estaban en este navegador
async function sincronizar_interno(): Promise<boolean>
{
    const estado_val = useCuenta.getState(); // Estado actual
    const correo_val = estado_val.correo_activo; // Sesión de la app
    const atleta_val = correo_val ? estado_val.usuarios[correo_val] : undefined; // Usuario activo

    if (!correo_val || !atleta_val || atleta_val.rol !== 'atleta')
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
    if (!leer_importados()[correo_val])
    {
        if (!(await importar_locales(correo_val, simulacros_val)))
        {
            notificar(aviso_importacion, 'aviso');

            return false;
        }

        simulacros_val = await cargar_simulacros_bd(atleta_id) ?? simulacros_val;
        marcar_importado(correo_val);
    }

    const simulacros_nube = simulacros_val; // Lista definitiva

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.simulacros = simulacros_nube;
    });

    return true;
}

// Punto de entrada: una sola carga a la vez por pestaña
export function sincronizar_hyrox(): Promise<boolean>
{
    if (en_curso)
    {
        return en_curso;
    }

    en_curso = sincronizar_interno().finally(() =>
    {
        en_curso = null;
    });

    return en_curso;
}
