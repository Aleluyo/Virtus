'use client';

// IMPORTACIONES
import { useEffect, useState } from 'react'; // URL firmada del video
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { modificar_activo, modificar_usuario } from '@/servicios/cuenta'; // Escritura de usuarios
import { usuario_id_actual } from '@/servicios/coach_repositorio'; // Coach de respaldo
import { borrar_video_bd, calificar_revision_bd, cargar_ejercicio_id_bd, guardar_comentarios_bd, insertar_revision_bd, marcar_revisiones_vistas_bd, subir_video_bd, url_firmada_bd } from '@/servicios/revisiones_repositorio'; // Supabase
import { vinculo_activo_bd } from '@/servicios/mensajes_repositorio'; // Coach activo
import { clave_fecha, obtener_hoy } from '@/lib/fechas'; // Fechas
import { formatear_numero } from '@/lib/formato'; // Formato de números
import { parsear_tiempo } from '@/lib/formato_tiempo'; // Comentarios por segundo
import { crear_uuid } from '@/lib/numeros'; // Id de la revisión
import type { UsuarioAtleta, VideoTecnica } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
export interface DatosVideoNuevo
{
    ejercicio: string; // Ejercicio de fuerza o título de la carrera
    peso: number;
    reps: number;
    nota: string;
    escenario?: 'Fuerza' | 'Running' | 'HYROX'; // Por defecto, fuerza. HYROX: ejercicio es el nombre de la estación en el catálogo
    carrera_id?: string | null; // Carrera vinculada (running)
}

// VARIABLES
const tipos_video = ['video/mp4', 'video/quicktime', 'video/webm']; // Formatos aceptados
const maximo_video_mb = 50; // Tamaño máximo, igual al del bucket videos_tecnica y al límite global de Storage
const aviso_sin_sesion = 'Inicia sesión para enviar tu video.';
const aviso_sin_coach = 'Vincula a tu coach antes de enviar un video.';
const aviso_subida = 'No se pudo subir el video. Revisa tu conexión e inténtalo de nuevo.';
const aviso_guardado = 'No se pudo guardar la revisión. Revisa tu conexión e inténtalo de nuevo.';
const aviso_revision = 'No se pudo guardar la revisión en la nube.';

// Videos subidos en esta pestaña: id → URL blob (para verlos al instante)
const urls_videos = new Map<string, string>();
// URLs firmadas ya pedidas: ruta → URL temporal
const urls_firmadas = new Map<string, string>();

// Al cerrar sesión o cambiar de cuenta se olvidan los videos de la cuenta anterior.
// Vive aquí y no en cerrar_sesion porque este servicio ya importa servicios/cuenta.
useCuenta.subscribe((estado_val, previo_val) =>
{
    if (estado_val.correo_activo === previo_val.correo_activo)
    {
        return;
    }

    urls_videos.forEach((url_val) => URL.revokeObjectURL(url_val));
    urls_videos.clear();
    urls_firmadas.clear();
});

// FUNCIONES
// URL local del video subido en esta pestaña, si existe
export function url_video(id_video: string)
{
    return urls_videos.get(id_video) ?? null;
}

// URL reproducible de un video: blob local o URL firmada de Supabase
export function useUrlVideo(video: VideoTecnica)
{
    const local_val = url_video(video.id); // Video recién subido
    const cache_val = video.ruta ? urls_firmadas.get(video.ruta) ?? null : null; // URL ya pedida en esta pestaña
    const [firma_val, set_firma_val] = useState<{ ruta: string; url: string } | null>(null); // URL firmada pedida en este montaje

    useEffect(() =>
    {
        if (!video.ruta || local_val || urls_firmadas.has(video.ruta))
        {
            return;
        }

        const ruta_val = video.ruta; // Ruta pedida
        let vigente_val = true; // Evita actualizar un componente desmontado

        url_firmada_bd(ruta_val).then((firmada_val) =>
        {
            if (!firmada_val)
            {
                return;
            }

            urls_firmadas.set(ruta_val, firmada_val);

            if (vigente_val)
            {
                set_firma_val({ ruta: ruta_val, url: firmada_val });
            }
        });

        return () =>
        {
            vigente_val = false;
        };
    }, [local_val, video.id, video.ruta]);

    if (local_val)
    {
        return local_val;
    }

    if (cache_val)
    {
        return cache_val;
    }

    return firma_val && firma_val.ruta === video.ruta ? firma_val.url : null;
}

// Error de formato o tamaño del archivo de video, o cadena vacía
export function validar_archivo_video(archivo_val: File)
{
    if (!tipos_video.includes(archivo_val.type))
    {
        return 'Formato no válido. Sube un video MP4, MOV o WEBM.';
    }

    if (archivo_val.size > maximo_video_mb * 1048576)
    {
        return `El video pesa ${formatear_numero(archivo_val.size / 1048576, 0)} MB. El máximo es ${maximo_video_mb} MB.`;
    }

    return '';
}

// El atleta envía un video a revisión: sube el archivo a Storage y guarda la fila en Supabase
export async function enviar_video(atleta: UsuarioAtleta, archivo_val: File, datos_val: DatosVideoNuevo): Promise<boolean>
{
    const escenario_val = datos_val.escenario ?? 'Fuerza'; // Tipo de video
    const es_running = escenario_val === 'Running'; // Sin ejercicio ni peso
    const es_hyrox = escenario_val === 'HYROX'; // Estación: peso y repeticiones opcionales
    const es_nube = Boolean(atleta.id); // Atleta con cuenta de Supabase
    const id_video = crear_uuid(); // Id de la revisión y del archivo
    let ruta_val: string | null = null; // Ruta en Storage
    let ejercicio_id: string | null = null; // Ejercicio de fuerza

    if (es_nube)
    {
        const vinculo_val = await vinculo_activo_bd(atleta.id!); // Coach activo (una solicitud pendiente a otro coach no cuenta)

        if (!vinculo_val)
        {
            notificar(aviso_sin_coach, 'aviso');

            return false;
        }

        if (!es_running)
        {
            ejercicio_id = await cargar_ejercicio_id_bd(datos_val.ejercicio); // El catálogo usa ids

            if (!ejercicio_id)
            {
                notificar('No encontramos ese ejercicio en el catálogo.', 'aviso');

                return false;
            }
        }

        ruta_val = await subir_video_bd(atleta.id!, id_video, archivo_val); // Archivo privado

        if (!ruta_val)
        {
            notificar(aviso_subida, 'aviso');

            return false;
        }

        const guardado_val = await insertar_revision_bd({
            id: id_video,
            atleta_id: atleta.id!,
            coach_id: vinculo_val.coach_id,
            ejercicio_id,
            carrera_id: es_running ? datos_val.carrera_id ?? null : null,
            escenario: es_running ? 'running' : 'fuerza',
            video_ruta: ruta_val,
            peso_kg: es_running || (es_hyrox && !(datos_val.peso > 0)) ? null : datos_val.peso,
            reps: es_running || (es_hyrox && !(datos_val.reps > 0)) ? null : datos_val.reps,
            nota: datos_val.nota || null,
        }); // Fila de la revisión

        if (!guardado_val)
        {
            await borrar_video_bd(ruta_val); // El archivo sin fila quedaría huérfano
            notificar(aviso_guardado, 'aviso');

            return false;
        }
    }
    else
    {
        notificar(aviso_sin_sesion, 'aviso');

        return false;
    }

    const video_val: VideoTecnica = {
        id: id_video,
        fecha: clave_fecha(obtener_hoy()),
        ejercicio: es_running ? datos_val.ejercicio || 'Running' : datos_val.ejercicio,
        peso: es_running ? 0 : datos_val.peso,
        reps: es_running ? 0 : datos_val.reps,
        nota: datos_val.nota,
        estado: 'Pendiente',
        calificacion: 0,
        comentarios: [],
        imagen: null,
        visto: true,
        archivo: archivo_val.name,
        ruta: ruta_val ?? undefined,
        escenario: escenario_val,
        carrera_id: es_running ? datos_val.carrera_id ?? null : null,
    }; // Video visible al instante

    urls_videos.set(id_video, URL.createObjectURL(archivo_val));
    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.videos.push(video_val);
    });
    notificar('Video enviado a tu coach');

    return true;
}

// Marca como vistas las revisiones nuevas del atleta (al abrir Coach)
export async function marcar_revisiones_vistas(atleta_id?: string)
{
    if (atleta_id)
    {
        await marcar_revisiones_vistas_bd(atleta_id);
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.videos.forEach((video_val) =>
        {
            video_val.visto = true;
        });
    });
}

// Califica o actualiza la revisión de un video y avisa al atleta (sendFeedback y sendReview de legacy)
export async function calificar_video(atleta: UsuarioAtleta, video: VideoTecnica, cambios_val: Pick<VideoTecnica, 'retroalimentacion'> & Partial<Pick<VideoTecnica, 'calificacion' | 'comentarios'>>): Promise<boolean>
{
    const estado_val = useCuenta.getState(); // Estado actual
    const coach_val = estado_val.correo_activo ? estado_val.usuarios[estado_val.correo_activo] : undefined; // Coach que revisa
    const coach_id = coach_val?.rol === 'coach' ? coach_val.id ?? await usuario_id_actual() : null; // Autor de los comentarios
    const calificacion_val = cambios_val.calificacion ?? video.calificacion ?? 0; // Nota de técnica
    const comentarios_val = cambios_val.comentarios ?? video.comentarios ?? []; // Comentarios por segundo
    const retro_val = cambios_val.retroalimentacion ?? ''; // Comentario general

    // Video en la nube: primero Supabase y luego el store
    if (video.ruta)
    {
        if (!(await calificar_revision_bd(video.id, calificacion_val || 3, retro_val)))
        {
            notificar(aviso_revision, 'aviso');

            return false;
        }

        if (coach_id && cambios_val.comentarios)
        {
            const filas_val = comentarios_val.map(([tiempo_val, texto_val]) => ({ segundo: parsear_tiempo(tiempo_val), texto: texto_val })); // "01:23" → 83

            if (!(await guardar_comentarios_bd(video.id, coach_id, filas_val)))
            {
                notificar('Se guardó el feedback, pero no los comentarios por segundo.', 'aviso');
            }
        }
    }

    modificar_usuario<UsuarioAtleta>(atleta.correo, (copia_val) =>
    {
        const video_val = copia_val.datos.videos.find((item_val) => item_val.id === video.id); // Video revisado

        if (!video_val)
        {
            return;
        }

        video_val.estado = 'Calificado';
        video_val.retroalimentacion = retro_val;
        video_val.calificacion = calificacion_val;
        video_val.comentarios = comentarios_val;
        video_val.visto = false;
        video_val.coach = coach_val?.nombre;
        video_val.revisado = clave_fecha(obtener_hoy());
    });

    return true;
}
