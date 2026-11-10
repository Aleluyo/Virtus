'use client';

// IMPORTACIONES
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { modificar_activo } from '@/servicios/cuenta'; // Escritura del usuario activo
import { atleta_id_actual, eliminar_carrera_bd, eliminar_meta_bd, eliminar_programada_bd, guardar_carrera_bd, guardar_meta_bd, guardar_programada_bd, limpiar_programadas_bd } from '@/servicios/running_repositorio'; // Persistencia en Supabase
import { carrera_a_historial, etiqueta_meta, progreso_meta } from '@/lib/calculos_running'; // Lógica de running
import { formatear_fecha, obtener_hoy } from '@/lib/fechas'; // Fechas
import { crear_uuid, es_uuid } from '@/lib/numeros'; // Ids de Supabase
import type { Carrera, CarreraProgramada, MetaCarrera, PeriodoMeta, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
// Avisos cuando no se puede escribir en Supabase
const aviso_sesion = 'Inicia sesión para guardar tus datos.';
const aviso_guardado = 'No se pudo guardar en la nube. Revisa tu conexión e inténtalo de nuevo.';
const aviso_borrado = 'No se pudo eliminar en la nube. Revisa tu conexión e inténtalo de nuevo.';

// FUNCIONES
// Id de Supabase para un registro: conserva los UUID y convierte los ids antiguos ('r...', 'p...', 'g...')
function id_valido(id_val: string)
{
    return es_uuid(id_val) ? id_val : crear_uuid();
}

// Carreras y metas del atleta leídas del store en el momento (para calcular metas antes y después)
function carreras_y_metas()
{
    const estado_val = useCuenta.getState(); // Estado actual
    const atleta_val = estado_val.usuarios[estado_val.correo_activo ?? ''] as UsuarioAtleta | undefined; // Atleta activo

    return { carreras: atleta_val?.datos.carreras ?? [], metas: atleta_val?.datos.metas_carrera ?? [] };
}

// Guarda (alta o edición) una carrera en Supabase y en el store; devuelve las metas cumplidas (saveRun de legacy)
export async function guardar_carrera(carrera_val: Carrera): Promise<MetaCarrera[] | null>
{
    const atleta_id = await atleta_id_actual(); // Dueño de la fila

    if (!atleta_id)
    {
        notificar(aviso_sesion, 'aviso');

        return null;
    }

    const carrera_nueva: Carrera = { ...carrera_val, id: id_valido(carrera_val.id) }; // Carrera con id de Supabase

    if (!(await guardar_carrera_bd(carrera_nueva, atleta_id)))
    {
        notificar(aviso_guardado, 'aviso');

        return null;
    }

    const hoy_val = obtener_hoy(); // Fecha de referencia
    const antes_val = carreras_y_metas(); // Estado previo
    const cumplidas_antes = new Set(antes_val.metas.filter((meta_val) => progreso_meta(meta_val, antes_val.carreras, hoy_val).cumplida).map((meta_val) => meta_val.id)); // Metas ya cumplidas

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        const datos_val = copia_val.datos; // Datos del atleta
        const indice_carrera = datos_val.carreras.findIndex((item_val) => item_val.id === carrera_val.id || item_val.id === carrera_nueva.id); // Alta, edición o cambio de id
        const indice_sesion = datos_val.historial.findIndex((sesion_val) => sesion_val.id_carrera === carrera_val.id || sesion_val.id_carrera === carrera_nueva.id); // Sesión enlazada

        if (indice_carrera >= 0)
        {
            datos_val.carreras[indice_carrera] = carrera_nueva;
        }
        else
        {
            datos_val.carreras.push(carrera_nueva);
        }

        // La carrera programada de ese día se conserva: si se borra la carrera, vuelve a quedar pendiente
        if (indice_sesion >= 0)
        {
            datos_val.historial[indice_sesion] = carrera_a_historial(carrera_nueva);
        }
        else
        {
            datos_val.historial.push(carrera_a_historial(carrera_nueva));
        }
    });

    const despues_val = carreras_y_metas(); // Estado nuevo

    return despues_val.metas.filter((meta_val) => !cumplidas_antes.has(meta_val.id) && progreso_meta(meta_val, despues_val.carreras, hoy_val).cumplida);
}

// Mensaje de la notificación al guardar, con la meta cumplida si hubo
export function mensaje_carrera_guardada(base_val: string, metas_val: MetaCarrera[])
{
    return base_val + (metas_val.length ? ` · Meta cumplida: ${etiqueta_meta(metas_val[0])}` : '');
}

// Elimina una carrera de Supabase y su sesión del store
export async function eliminar_carrera(id_carrera: string): Promise<boolean>
{
    if (es_uuid(id_carrera))
    {
        const atleta_id = await atleta_id_actual(); // Dueño de la fila

        if (!atleta_id)
        {
            notificar(aviso_sesion, 'aviso');

            return false;
        }

        if (!(await eliminar_carrera_bd(id_carrera, atleta_id)))
        {
            notificar(aviso_borrado, 'aviso');

            return false;
        }
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.carreras = copia_val.datos.carreras.filter((carrera_val) => carrera_val.id !== id_carrera);
        copia_val.datos.historial = copia_val.datos.historial.filter((sesion_val) => sesion_val.id_carrera !== id_carrera);
    });

    return true;
}

// Programa (alta o edición) una carrera futura en Supabase y en el store; avisa si reemplaza otra del mismo día
export async function programar_carrera(programada_val: CarreraProgramada, id_original: string | null): Promise<boolean>
{
    const atleta_id = await atleta_id_actual(); // Dueño de la fila

    if (!atleta_id)
    {
        notificar(aviso_sesion, 'aviso');

        return false;
    }

    const programada_nueva: CarreraProgramada = { ...programada_val, id: id_valido(programada_val.id) }; // Programada con id de Supabase

    // Se guarda primero la nueva y después se quitan las demás del día: si algo falla, la anterior sigue en pie
    if (!(await guardar_programada_bd(programada_nueva, atleta_id)) || !(await limpiar_programadas_bd(programada_nueva.fecha, atleta_id, programada_nueva.id)))
    {
        notificar(aviso_guardado, 'aviso');

        return false;
    }

    let reemplazo_val = false; // Había otra carrera ese día

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        const datos_val = copia_val.datos; // Datos del atleta

        reemplazo_val = datos_val.plan_carreras.some((item_val) => item_val.fecha === programada_nueva.fecha && item_val.id !== id_original);
        datos_val.plan_carreras = datos_val.plan_carreras.filter((item_val) => item_val.id !== id_original && item_val.fecha !== programada_nueva.fecha);
        datos_val.plan_carreras.push(programada_nueva);
        datos_val.plan_carreras.sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha));
    });
    notificar(`Carrera programada · ${formatear_fecha(programada_nueva.fecha)}${reemplazo_val ? ' (reemplaza la anterior)' : ''}`);

    return true;
}

// Quita una carrera programada de Supabase y del store
export async function quitar_programada(id_programada: string): Promise<boolean>
{
    if (es_uuid(id_programada))
    {
        const atleta_id = await atleta_id_actual(); // Dueño de la fila

        if (!atleta_id)
        {
            notificar(aviso_sesion, 'aviso');

            return false;
        }

        if (!(await eliminar_programada_bd(id_programada, atleta_id)))
        {
            notificar(aviso_borrado, 'aviso');

            return false;
        }
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.plan_carreras = copia_val.datos.plan_carreras.filter((item_val) => item_val.id !== id_programada);
    });
    notificar('Carrera programada eliminada');

    return true;
}

// Guarda las metas de km semanal y mensual en Supabase y en el store (null quita la meta) (openKmGoals de legacy)
export async function guardar_metas_km(valores_val: Record<PeriodoMeta, number | null>): Promise<boolean>
{
    const atleta_id = await atleta_id_actual(); // Dueño de las filas

    if (!atleta_id)
    {
        notificar(aviso_sesion, 'aviso');

        return false;
    }

    const metas_viejas = carreras_y_metas().metas; // Metas actuales
    const finales_val: MetaCarrera[] = []; // Metas que quedan
    const borradas_val: string[] = []; // Metas que se eliminan

    // Cada periodo
    for (const periodo_val of ['semana', 'mes'] as const)
    {
        const existente_val = metas_viejas.find((meta_val) => meta_val.clase === 'km' && meta_val.periodo === periodo_val); // Meta actual
        const valor_val = valores_val[periodo_val]; // Nuevo objetivo

        if (valor_val == null)
        {
            if (existente_val)
            {
                borradas_val.push(existente_val.id);
            }
        }
        else if (existente_val)
        {
            finales_val.push({ ...existente_val, id: id_valido(existente_val.id), objetivo: valor_val });
        }
        else
        {
            finales_val.push({ id: crear_uuid(), clase: 'km', periodo: periodo_val, objetivo: valor_val });
        }
    }

    // Primero se eliminan las que ya no van
    for (const id_meta of borradas_val)
    {
        if (es_uuid(id_meta) && !(await eliminar_meta_bd(id_meta, atleta_id)))
        {
            notificar(aviso_borrado, 'aviso');

            return false;
        }
    }

    // Después se guardan las que quedan
    for (const meta_val of finales_val)
    {
        if (!(await guardar_meta_bd(meta_val, atleta_id)))
        {
            notificar(aviso_guardado, 'aviso');

            return false;
        }
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.metas_carrera = copia_val.datos.metas_carrera.filter((meta_val) => meta_val.clase !== 'km');
        copia_val.datos.metas_carrera.push(...finales_val);
    });
    notificar('Metas guardadas');

    return true;
}

// Crea una meta en Supabase y en el store, actualiza la que se edita o la existente del mismo tipo y periodo o distancia
export async function guardar_meta(meta_val: MetaCarrera): Promise<boolean>
{
    const atleta_id = await atleta_id_actual(); // Dueño de la fila

    if (!atleta_id)
    {
        notificar(aviso_sesion, 'aviso');

        return false;
    }

    const metas_val = [...carreras_y_metas().metas]; // Metas del atleta
    const meta_nueva: MetaCarrera = { ...meta_val, id: id_valido(meta_val.id) }; // Meta con id de Supabase
    const indice_id = metas_val.findIndex((item_val) => item_val.id === meta_val.id || item_val.id === meta_nueva.id); // La misma meta editada
    const igual_val = metas_val.find((item_val) => item_val.id !== meta_val.id && item_val.id !== meta_nueva.id && item_val.clase === meta_nueva.clase && (meta_nueva.clase === 'tiempo' ? item_val.distancia === meta_nueva.distancia : item_val.periodo === meta_nueva.periodo)) ?? null; // Meta equivalente
    let aplicada_val = meta_nueva; // Meta que se guarda
    let duplicada_val: MetaCarrera | null = null; // Equivalente que se quita

    // Edición: reemplaza la meta y quita una equivalente duplicada
    if (indice_id >= 0)
    {
        metas_val[indice_id] = meta_nueva;

        if (igual_val)
        {
            duplicada_val = igual_val;
            metas_val.splice(metas_val.indexOf(igual_val), 1);
        }
    }
    // Alta: si ya existe una equivalente, se actualiza en lugar de duplicarse
    else if (igual_val)
    {
        aplicada_val = { ...meta_nueva, id: id_valido(igual_val.id) };
        metas_val[metas_val.indexOf(igual_val)] = aplicada_val;
    }
    else
    {
        metas_val.push(meta_nueva);
    }

    if (duplicada_val && es_uuid(duplicada_val.id) && !(await eliminar_meta_bd(duplicada_val.id, atleta_id)))
    {
        notificar(aviso_borrado, 'aviso');

        return false;
    }

    if (!(await guardar_meta_bd(aplicada_val, atleta_id)))
    {
        notificar(aviso_guardado, 'aviso');

        return false;
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.metas_carrera = metas_val;
    });
    notificar(indice_id >= 0 || igual_val ? 'Meta actualizada' : 'Meta creada');

    return true;
}

// Elimina una meta de Supabase y del store
export async function eliminar_meta(id_meta: string): Promise<boolean>
{
    if (es_uuid(id_meta))
    {
        const atleta_id = await atleta_id_actual(); // Dueño de la fila

        if (!atleta_id)
        {
            notificar(aviso_sesion, 'aviso');

            return false;
        }

        if (!(await eliminar_meta_bd(id_meta, atleta_id)))
        {
            notificar(aviso_borrado, 'aviso');

            return false;
        }
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.metas_carrera = copia_val.datos.metas_carrera.filter((meta_val) => meta_val.id !== id_meta);
    });
    notificar('Meta eliminada');

    return true;
}

// Descarga un texto como archivo (exportCSV de legacy)
export function descargar_archivo(contenido_val: string, nombre_val: string, tipo_val: string)
{
    const enlace_val = document.createElement('a'); // Enlace temporal

    enlace_val.href = URL.createObjectURL(new Blob([contenido_val], { type: tipo_val }));
    enlace_val.download = nombre_val;
    document.body.appendChild(enlace_val);
    enlace_val.click();
    enlace_val.remove();
    setTimeout(() => URL.revokeObjectURL(enlace_val.href), 1000);
}
