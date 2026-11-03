'use client';

// IMPORTACIONES
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { modificar_activo } from '@/servicios/cuenta'; // Escritura del usuario activo
import { carrera_a_historial, etiqueta_meta, progreso_meta } from '@/lib/calculos_running'; // Lógica de running
import { formatear_fecha, obtener_hoy } from '@/lib/fechas'; // Fechas
import { crear_id } from '@/lib/numeros'; // Ids
import type { Carrera, CarreraProgramada, MetaCarrera, PeriodoMeta, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// FUNCIONES
// Carreras del atleta leídas del store en el momento (para calcular metas antes y después)
function carreras_y_metas()
{
    const estado_val = useCuenta.getState(); // Estado actual
    const atleta_val = estado_val.usuarios[estado_val.correo_activo ?? ''] as UsuarioAtleta | undefined; // Atleta activo

    return { carreras: atleta_val?.datos.carreras ?? [], metas: atleta_val?.datos.metas_carrera ?? [] };
}

// Guarda (alta o edición) una carrera y su sesión del historial; devuelve las metas que se cumplieron con ella (saveRun de legacy)
export function guardar_carrera(carrera_val: Carrera): MetaCarrera[]
{
    const hoy_val = obtener_hoy(); // Fecha de referencia
    const antes_val = carreras_y_metas(); // Estado previo
    const cumplidas_antes = new Set(antes_val.metas.filter((meta_val) => progreso_meta(meta_val, antes_val.carreras, hoy_val).cumplida).map((meta_val) => meta_val.id)); // Metas ya cumplidas

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        const datos_val = copia_val.datos; // Datos del atleta
        const indice_carrera = datos_val.carreras.findIndex((item_val) => item_val.id === carrera_val.id); // ¿Edición?
        const indice_sesion = datos_val.historial.findIndex((sesion_val) => sesion_val.id_carrera === carrera_val.id); // Sesión enlazada

        if (indice_carrera >= 0)
        {
            datos_val.carreras[indice_carrera] = carrera_val;
        }
        else
        {
            datos_val.carreras.push(carrera_val);
        }

        // La carrera programada de ese día se conserva: si se borra la carrera, vuelve a quedar pendiente
        if (indice_sesion >= 0)
        {
            datos_val.historial[indice_sesion] = carrera_a_historial(carrera_val);
        }
        else
        {
            datos_val.historial.push(carrera_a_historial(carrera_val));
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

// Elimina una carrera y su sesión del historial
export function eliminar_carrera(id_carrera: string)
{
    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.carreras = copia_val.datos.carreras.filter((carrera_val) => carrera_val.id !== id_carrera);
        copia_val.datos.historial = copia_val.datos.historial.filter((sesion_val) => sesion_val.id_carrera !== id_carrera);
    });
}

// Programa (alta o edición) una carrera futura; avisa si reemplaza otra del mismo día
export function programar_carrera(programada_val: CarreraProgramada, id_original: string | null)
{
    let reemplazo_val = false; // Había otra carrera ese día

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        const datos_val = copia_val.datos; // Datos del atleta

        reemplazo_val = datos_val.plan_carreras.some((item_val) => item_val.fecha === programada_val.fecha && item_val.id !== id_original);
        datos_val.plan_carreras = datos_val.plan_carreras.filter((item_val) => item_val.id !== id_original && item_val.fecha !== programada_val.fecha);
        datos_val.plan_carreras.push(programada_val);
        datos_val.plan_carreras.sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha));
    });
    notificar(`Carrera programada · ${formatear_fecha(programada_val.fecha)}${reemplazo_val ? ' (reemplaza la anterior)' : ''}`);
}

// Quita una carrera programada
export function quitar_programada(id_programada: string)
{
    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.plan_carreras = copia_val.datos.plan_carreras.filter((item_val) => item_val.id !== id_programada);
    });
    notificar('Carrera programada eliminada');
}

// Guarda las metas de km semanal y mensual (null quita la meta) (openKmGoals de legacy)
export function guardar_metas_km(valores_val: Record<PeriodoMeta, number | null>)
{
    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        // Cada periodo
        for (const periodo_val of ['semana', 'mes'] as const)
        {
            const existente_val = copia_val.datos.metas_carrera.find((meta_val) => meta_val.clase === 'km' && meta_val.periodo === periodo_val); // Meta actual
            const valor_val = valores_val[periodo_val]; // Nuevo objetivo

            if (valor_val == null)
            {
                copia_val.datos.metas_carrera = copia_val.datos.metas_carrera.filter((meta_val) => meta_val !== existente_val);
            }
            else if (existente_val)
            {
                existente_val.objetivo = valor_val;
            }
            else
            {
                copia_val.datos.metas_carrera.push({ id: crear_id('g'), clase: 'km', periodo: periodo_val, objetivo: valor_val });
            }
        }
    });
    notificar('Metas guardadas');
}

// Crea una meta, actualiza la que se está editando o la existente del mismo tipo y periodo o distancia
export function guardar_meta(meta_val: MetaCarrera)
{
    let actualizada_val = false; // Ya existía

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        const metas_val = copia_val.datos.metas_carrera; // Metas del atleta
        const indice_id = metas_val.findIndex((item_val) => item_val.id === meta_val.id); // La misma meta editada
        const indice_igual = metas_val.findIndex((item_val) => item_val.id !== meta_val.id && item_val.clase === meta_val.clase && (meta_val.clase === 'tiempo' ? item_val.distancia === meta_val.distancia : item_val.periodo === meta_val.periodo)); // Meta equivalente

        // Edición: reemplaza la meta y quita una equivalente duplicada
        if (indice_id >= 0)
        {
            metas_val[indice_id] = meta_val;
            actualizada_val = true;

            if (indice_igual >= 0)
            {
                metas_val.splice(indice_igual, 1);
            }
        }
        // Alta: si ya existe una equivalente, se actualiza en lugar de duplicarse
        else if (indice_igual >= 0)
        {
            metas_val[indice_igual] = { ...meta_val, id: metas_val[indice_igual].id };
            actualizada_val = true;
        }
        else
        {
            metas_val.push(meta_val);
        }
    });
    notificar(actualizada_val ? 'Meta actualizada' : 'Meta creada');
}

// Elimina una meta
export function eliminar_meta(id_meta: string)
{
    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.metas_carrera = copia_val.datos.metas_carrera.filter((meta_val) => meta_val.id !== id_meta);
    });
    notificar('Meta eliminada');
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
