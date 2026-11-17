// IMPORTACIONES
import { estacion_de_catalogo } from '@/lib/calculos_hyrox'; // Estaciones de HYROX en el catálogo
import { obtener_supabase } from '@/servicios/supabase'; // Cliente de Supabase del navegador
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Comentarios por segundo
import type { VideoTecnica } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
// Comentario anclado a un segundo del video
interface FilaComentarioRevision
{
    segundo: number;
    texto: string;
}

// Revisión con el ejercicio y la carrera incrustados por PostgREST
export interface FilaRevisionBd
{
    id: string;
    atleta_id: string;
    coach_id: string | null;
    ejercicio_id: string | null;
    carrera_id: string | null;
    escenario: string;
    sesion_id: string | null;
    video_ruta: string;
    peso_kg: number | string | null;
    reps: number | null;
    nota: string | null;
    estado: string;
    calificacion: number | null;
    retroalimentacion: string | null;
    revisada_en: string | null;
    vista_por_atleta: boolean;
    creado_en: string;
    ejercicios: { nombre: string } | null;
    carreras: { titulo: string; fecha: string; tipo: string } | null;
    revisiones_comentarios: FilaComentarioRevision[];
}

// Datos para insertar una revisión nueva
export interface RevisionNuevaBd
{
    id: string;
    atleta_id: string;
    coach_id: string;
    ejercicio_id: string | null;
    carrera_id: string | null;
    escenario: 'fuerza' | 'running';
    video_ruta: string;
    peso_kg: number | null;
    reps: number | null;
    nota: string | null;
}

// VARIABLES
const select_revision = '*, ejercicios(nombre), carreras(titulo, fecha, tipo), revisiones_comentarios(segundo, texto)'; // Revisión con contexto y comentarios
const bucket_videos = 'videos_tecnica'; // Bucket privado de videos

// FUNCIONES
// Fila de Supabase al video que usa la interfaz
export function revision_desde_bd(fila_val: FilaRevisionBd): VideoTecnica
{
    const es_running = fila_val.escenario === 'running'; // Video de running
    const titulo_val = es_running ? fila_val.carreras?.titulo || 'Running' : fila_val.ejercicios?.nombre || 'Ejercicio'; // Contexto visible
    const es_hyrox = !es_running && Boolean(estacion_de_catalogo(titulo_val)); // Video de una estación de HYROX

    return {
        id: fila_val.id,
        fecha: fila_val.creado_en.slice(0, 10),
        ejercicio: titulo_val,
        peso: Number(fila_val.peso_kg ?? 0),
        reps: fila_val.reps ?? 0,
        nota: fila_val.nota ?? undefined,
        estado: fila_val.estado === 'revisada' ? 'Calificado' : 'Pendiente',
        calificacion: fila_val.calificacion ?? 0,
        comentarios: [...fila_val.revisiones_comentarios]
            .sort((a_val, b_val) => a_val.segundo - b_val.segundo)
            .map((comentario_val) => [formatear_tiempo(comentario_val.segundo), comentario_val.texto] as [string, string]),
        imagen: null,
        visto: fila_val.vista_por_atleta,
        archivo: fila_val.video_ruta.split('/').pop(),
        retroalimentacion: fila_val.retroalimentacion ?? undefined,
        revisado: fila_val.revisada_en?.slice(0, 10),
        ruta: fila_val.video_ruta,
        escenario: es_running ? 'Running' : es_hyrox ? 'HYROX' : 'Fuerza',
        carrera_id: fila_val.carrera_id,
    };
}

// Revisiones de los atletas, agrupadas por atleta; null si falla la lectura
export async function cargar_revisiones_bd(atleta_ids: string[]): Promise<Map<string, VideoTecnica[]> | null>
{
    const mapa_val = new Map<string, VideoTecnica[]>(); // Atleta → videos

    if (!atleta_ids.length)
    {
        return mapa_val;
    }

    const { data, error } = await obtener_supabase()
        .from('revisiones')
        .select(select_revision)
        .in('atleta_id', atleta_ids)
        .order('creado_en', { ascending: true }); // De la más antigua a la más reciente

    if (error)
    {
        return null;
    }

    for (const fila_val of data as unknown as FilaRevisionBd[])
    {
        mapa_val.set(fila_val.atleta_id, [...(mapa_val.get(fila_val.atleta_id) ?? []), revision_desde_bd(fila_val)]);
    }

    return mapa_val;
}

// Revisiones del atleta con sesión; null si falla la lectura
export async function cargar_revisiones_atleta_bd(atleta_id: string): Promise<VideoTecnica[] | null>
{
    const { data, error } = await obtener_supabase()
        .from('revisiones')
        .select(select_revision)
        .eq('atleta_id', atleta_id)
        .order('creado_en', { ascending: true }); // Recientes al final

    return error ? null : (data as unknown as FilaRevisionBd[]).map(revision_desde_bd);
}

// Id del ejercicio del catálogo por nombre; null si no existe o falla la lectura
export async function cargar_ejercicio_id_bd(nombre_val: string): Promise<string | null>
{
    const { data, error } = await obtener_supabase()
        .from('ejercicios')
        .select('id')
        .eq('nombre', nombre_val)
        .limit(1)
        .maybeSingle(); // El catálogo del sistema está disponible para todos

    return error ? null : data?.id ?? null;
}

// Sube el video a la carpeta del atleta; devuelve la ruta o null si falla
export async function subir_video_bd(atleta_id: string, id_revision: string, archivo_val: File): Promise<string | null>
{
    const extension_val = (archivo_val.name.split('.').pop() || 'mp4').toLowerCase(); // Extensión del archivo
    const ruta_val = `${atleta_id}/${id_revision}.${extension_val}`; // La RLS exige la carpeta del dueño
    const { error } = await obtener_supabase()
        .storage
        .from(bucket_videos)
        .upload(ruta_val, archivo_val, { contentType: archivo_val.type, upsert: false }); // Sin sobrescribir

    return error ? null : ruta_val;
}

// Inserta la revisión ya con el video en Storage
export async function insertar_revision_bd(revision_val: RevisionNuevaBd): Promise<boolean>
{
    const { error } = await obtener_supabase().from('revisiones').insert(revision_val); // La RLS valida coach activo y contexto

    return !error;
}

// Borra el archivo subido si la revisión no se pudo guardar
export async function borrar_video_bd(ruta_val: string): Promise<void>
{
    await obtener_supabase().storage.from(bucket_videos).remove([ruta_val]); // Limpieza best-effort
}

// URL firmada temporal para reproducir un video privado; null si falla
export async function url_firmada_bd(ruta_val: string): Promise<string | null>
{
    const { data, error } = await obtener_supabase().storage.from(bucket_videos).createSignedUrl(ruta_val, 3600); // Una hora

    return error ? null : data.signedUrl;
}

// Marca como vistas las revisiones calificadas del atleta
export async function marcar_revisiones_vistas_bd(atleta_id: string): Promise<boolean>
{
    const { error } = await obtener_supabase()
        .from('revisiones')
        .update({ vista_por_atleta: true })
        .eq('atleta_id', atleta_id)
        .eq('vista_por_atleta', false); // Solo las nuevas

    return !error;
}

// Guarda la retroalimentación del coach en Supabase
export async function calificar_revision_bd(revision_id: string, calificacion_val: number, retroalimentacion_val: string): Promise<boolean>
{
    const { error } = await obtener_supabase()
        .from('revisiones')
        .update({
            estado: 'revisada',
            calificacion: Math.min(5, Math.max(1, Math.round(calificacion_val))),
            retroalimentacion: retroalimentacion_val,
        })
        .eq('id', revision_id); // El trigger pone revisada_en

    return !error;
}

// Reemplaza los comentarios por segundo de una revisión
export async function guardar_comentarios_bd(revision_id: string, autor_id: string, comentarios_val: { segundo: number; texto: string }[]): Promise<boolean>
{
    const supabase_val = obtener_supabase(); // Cliente
    const { error: error_borrado } = await supabase_val.from('revisiones_comentarios').delete().eq('revision_id', revision_id); // Versión anterior

    if (error_borrado || !comentarios_val.length)
    {
        return !error_borrado;
    }

    const filas_val = comentarios_val.map((comentario_val) => ({
        revision_id,
        autor_id,
        segundo: Math.max(0, Math.round(comentario_val.segundo)),
        texto: comentario_val.texto,
    })); // Comentarios nuevos

    const { error } = await supabase_val.from('revisiones_comentarios').insert(filas_val); // Solo el coach asignado puede

    return !error;
}
