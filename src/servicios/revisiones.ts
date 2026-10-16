'use client';

// IMPORTACIONES
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { modificar_activo, modificar_usuario } from '@/servicios/cuenta'; // Escritura de usuarios
import { clave_fecha, obtener_hoy } from '@/lib/fechas'; // Fechas
import { formatear_numero } from '@/lib/formato'; // Formato de números
import type { UsuarioAtleta, VideoTecnica } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
export interface DatosVideoNuevo
{
    ejercicio: string;
    peso: number;
    reps: number;
    nota: string;
}

// VARIABLES
const tipos_video = ['video/mp4', 'video/quicktime', 'video/webm']; // Formatos aceptados
const maximo_video_mb = 200; // Tamaño máximo

// shortcut: el video subido solo vive en esta pestaña como URL blob (legacy tampoco lo guardaba); se sube a Supabase Storage en la siguiente etapa.
const urls_videos = new Map<string, string>(); // id del video → URL blob

// FUNCIONES
// URL local del video subido en esta pestaña, si existe
export function url_video(id_video: string)
{
    return urls_videos.get(id_video) ?? null;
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
        return `El video pesa ${formatear_numero(archivo_val.size / 1048576, 0)} MB. El máximo es 200 MB.`;
    }

    return '';
}

// El atleta envía un video a revisión (estado Pendiente)
export function enviar_video(archivo_val: File, datos_val: DatosVideoNuevo)
{
    const id_video = 'v' + Date.now(); // Id del video

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.videos.push({
            id: id_video,
            fecha: clave_fecha(obtener_hoy()),
            ejercicio: datos_val.ejercicio,
            peso: datos_val.peso,
            reps: datos_val.reps,
            nota: datos_val.nota,
            estado: 'Pendiente',
            calificacion: 0,
            comentarios: [],
            imagen: null,
            visto: true,
            archivo: archivo_val.name,
        });
    });
    urls_videos.set(id_video, URL.createObjectURL(archivo_val));
    notificar('Video enviado a tu coach');
}

// Marca como vistas las revisiones nuevas del atleta activo (al abrir Coach)
export function marcar_revisiones_vistas()
{
    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.videos.forEach((video_val) =>
        {
            video_val.visto = true;
        });
    });
}

// Califica o actualiza la revisión de un video y avisa al atleta (sendFeedback y sendReview de legacy)
export function calificar_video(correo_atleta: string, id_video: string, cambios_val: Pick<VideoTecnica, 'retroalimentacion'> & Partial<Pick<VideoTecnica, 'calificacion' | 'comentarios'>>)
{
    const coach_val = useCuenta.getState().usuarios[useCuenta.getState().correo_activo ?? '']; // Coach que revisa

    modificar_usuario<UsuarioAtleta>(correo_atleta, (copia_val) =>
    {
        const video_val = copia_val.datos.videos.find((item_val) => item_val.id === id_video); // Video revisado

        if (!video_val)
        {
            return;
        }

        video_val.estado = 'Calificado';
        video_val.retroalimentacion = cambios_val.retroalimentacion;
        video_val.calificacion = cambios_val.calificacion ?? video_val.calificacion ?? 0;
        video_val.comentarios = cambios_val.comentarios ?? video_val.comentarios ?? [];
        video_val.visto = false;
        video_val.coach = coach_val?.nombre;
        video_val.revisado = clave_fecha(obtener_hoy());
    });
}
