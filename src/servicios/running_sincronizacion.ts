'use client';

// IMPORTACIONES
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { useCuenta } from '@/estado/useCuenta'; // Cuenta activa
import { modificar_activo } from '@/servicios/cuenta'; // Escritura del store
import { atleta_id_actual, cargar_carreras_bd, cargar_metas_bd, cargar_programadas_bd, guardar_carrera_bd, guardar_meta_bd, guardar_programada_bd } from '@/servicios/running_repositorio'; // Supabase
import { carrera_a_historial } from '@/lib/calculos_running'; // Sesión del historial a partir de una carrera
import { crear_uuid, es_uuid } from '@/lib/numeros'; // Ids de Supabase
import type { Carrera, CarreraProgramada, MetaCarrera, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const clave_importado = 'virtus.running.importado'; // Correos que ya subieron sus datos locales
const aviso_carga = 'No se pudieron cargar tus carreras desde la nube.';
const aviso_importacion = 'Algunos datos locales no se pudieron subir. Se reintentará al volver a entrar.';
let en_curso: Promise<boolean> | null = null; // Evita dos cargas simultáneas

// FUNCIONES
// Id de Supabase para un registro: conserva los UUID y convierte los ids antiguos
function id_valido(id_val: string)
{
    return es_uuid(id_val) ? id_val : crear_uuid();
}

// Clave que identifica una meta equivalente (misma clase y periodo o distancia)
function clave_meta(meta_val: MetaCarrera)
{
    return meta_val.clase === 'tiempo' ? `tiempo:${meta_val.distancia}` : `${meta_val.clase}:${meta_val.periodo}`;
}

// Correos que ya importaron sus datos locales en este navegador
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

// ¿Ya se importaron los datos locales de este correo?
function ya_importado(correo_val: string)
{
    return leer_importados()[correo_val] === true;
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

// Sube una sola vez los datos que ya vivían en localStorage, sin duplicar lo que ya está en Supabase
async function importar_locales(atleta_val: UsuarioAtleta, atleta_id: string, programadas_val: CarreraProgramada[], metas_val: MetaCarrera[]): Promise<boolean>
{
    let correcto_val = true; // Todas las escrituras fueron bien

    // Carreras: el upsert no duplica las que ya tenían UUID
    for (const carrera_val of atleta_val.datos.carreras)
    {
        correcto_val = (await guardar_carrera_bd({ ...carrera_val, id: id_valido(carrera_val.id) }, atleta_id)) && correcto_val;
    }

    // Carreras programadas: una por día, como en la app
    const fechas_val = new Set(programadas_val.map((item_val) => item_val.fecha));

    for (const programada_val of atleta_val.datos.plan_carreras)
    {
        if (fechas_val.has(programada_val.fecha))
        {
            continue;
        }

        const nueva_val = { ...programada_val, id: id_valido(programada_val.id) };
        correcto_val = (await guardar_programada_bd(nueva_val, atleta_id)) && correcto_val;
        fechas_val.add(nueva_val.fecha);
    }

    // Metas: sin duplicar las equivalentes
    const claves_val = new Set(metas_val.map(clave_meta));

    for (const meta_val of atleta_val.datos.metas_carrera)
    {
        if (claves_val.has(clave_meta(meta_val)))
        {
            continue;
        }

        const nueva_val = { ...meta_val, id: id_valido(meta_val.id) };
        correcto_val = (await guardar_meta_bd(nueva_val, atleta_id)) && correcto_val;
        claves_val.add(clave_meta(nueva_val));
    }

    return correcto_val;
}

// Deja en el store lo que hay en Supabase y reconstruye las sesiones de Running del historial
function aplicar_en_store(carreras_val: Carrera[], programadas_val: CarreraProgramada[], metas_val: MetaCarrera[])
{
    const carreras_orden = [...carreras_val].sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha)); // De la más antigua a la más reciente
    const programadas_orden = [...programadas_val].sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha)); // Calendario ordenado

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.carreras = carreras_orden;
        copia_val.datos.plan_carreras = programadas_orden;
        copia_val.datos.metas_carrera = metas_val;

        // Las sesiones de Running se reconstruyen desde las carreras: reflejan ediciones y borrados de la nube
        copia_val.datos.historial = copia_val.datos.historial.filter((sesion_val) => !(sesion_val.tipo === 'Running' && sesion_val.id_carrera));
        copia_val.datos.historial.push(...carreras_orden.map(carrera_a_historial));
    });
}

// Carga Running desde Supabase; en la primera visita sube los datos que ya estaban en este navegador
async function sincronizar_interno(): Promise<boolean>
{
    const estado_val = useCuenta.getState(); // Estado actual
    const correo_val = estado_val.correo_activo; // Sesión de la app
    const atleta_val = correo_val ? estado_val.usuarios[correo_val] as UsuarioAtleta | undefined : undefined; // Atleta activo

    if (!correo_val || !atleta_val || atleta_val.rol !== 'atleta')
    {
        return false;
    }

    const atleta_id = await atleta_id_actual(); // Dueño de las filas

    if (!atleta_id)
    {
        return false;
    }

    let carreras_val = await cargar_carreras_bd(atleta_id); // Carreras de la nube
    let programadas_val = await cargar_programadas_bd(atleta_id); // Programadas de la nube
    let metas_val = await cargar_metas_bd(atleta_id); // Metas de la nube

    if (!carreras_val || !programadas_val || !metas_val)
    {
        notificar(aviso_carga, 'aviso');

        return false;
    }

    // Primera vez en este navegador: se sube lo local antes de reemplazarlo
    if (!ya_importado(correo_val))
    {
        if (!(await importar_locales(atleta_val, atleta_id, programadas_val, metas_val)))
        {
            notificar(aviso_importacion, 'aviso');

            return false;
        }

        carreras_val = await cargar_carreras_bd(atleta_id) ?? carreras_val;
        programadas_val = await cargar_programadas_bd(atleta_id) ?? programadas_val;
        metas_val = await cargar_metas_bd(atleta_id) ?? metas_val;
        marcar_importado(correo_val);
    }

    aplicar_en_store(carreras_val, programadas_val, metas_val);

    return true;
}

// Punto de entrada: una sola carga a la vez por pestaña
export function sincronizar_running(): Promise<boolean>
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
