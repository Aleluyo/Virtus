'use client';

// IMPORTACIONES
import { obtener_supabase } from '@/servicios/supabase'; // Cliente de Supabase
import { angulo_a_bd, normalizar_angulo } from '@/lib/calculos_avance'; // Ángulos de la interfaz y de la base
import type { FotoProgreso } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
// Fila de fotos_progreso tal como la devuelve Supabase
interface FilaFotoBd
{
    id: string;
    atleta_id: string;
    fecha: string;
    angulo: string;
    foto_ruta: string;
    nota: string | null;
}

// Foto nueva lista para insertar
export interface FotoNuevaBd
{
    id: string;
    atleta_id: string;
    fecha: string;
    foto: FotoProgreso;
}

// VARIABLES
const bucket_fotos = 'fotos_progreso'; // Bucket privado de fotos
const columnas_foto = 'id, atleta_id, fecha, angulo, foto_ruta, nota'; // Columnas que usa la app
const segundos_url = 3600; // Las URL firmadas duran una hora

// FUNCIONES
// Fila de Supabase a la foto que usa la interfaz
function foto_desde_bd(fila_val: FilaFotoBd): FotoProgreso
{
    return {
        id: fila_val.id,
        fecha: fila_val.fecha,
        angulo: normalizar_angulo(fila_val.angulo),
        ruta: fila_val.foto_ruta,
        ...(fila_val.nota ? { nota: fila_val.nota } : {}),
    };
}

// Fotos de varios atletas agrupadas por atleta (el coach solo recibe las de sus vinculados); null si falla
export async function cargar_fotos_bd(atleta_ids: string[]): Promise<Map<string, FotoProgreso[]> | null>
{
    const mapa_val = new Map<string, FotoProgreso[]>(); // Fotos de cada atleta

    if (!atleta_ids.length)
    {
        return mapa_val;
    }

    const { data, error } = await obtener_supabase()
        .from('fotos_progreso')
        .select(columnas_foto)
        .in('atleta_id', atleta_ids)
        .order('fecha', { ascending: true }); // De la más antigua a la más reciente

    if (error)
    {
        return null;
    }

    for (const fila_val of data as FilaFotoBd[])
    {
        mapa_val.set(fila_val.atleta_id, [...(mapa_val.get(fila_val.atleta_id) ?? []), foto_desde_bd(fila_val)]);
    }

    return mapa_val;
}

// Sube la imagen a la carpeta del atleta; devuelve la ruta o null si falla
export async function subir_archivo_foto_bd(atleta_id: string, foto_id: string, imagen_val: Blob): Promise<string | null>
{
    const ruta_val = `${atleta_id}/${foto_id}.jpg`; // La RLS exige la carpeta del dueño
    const { error } = await obtener_supabase()
        .storage
        .from(bucket_fotos)
        .upload(ruta_val, imagen_val, { contentType: 'image/jpeg', upsert: false }); // Sin sobrescribir

    return error ? null : ruta_val;
}

// Inserta la fila de la foto ya subida
export async function insertar_foto_bd(nueva_val: FotoNuevaBd): Promise<boolean>
{
    const { error } = await obtener_supabase().from('fotos_progreso').insert({
        id: nueva_val.id,
        atleta_id: nueva_val.atleta_id,
        fecha: nueva_val.fecha,
        angulo: angulo_a_bd[nueva_val.foto.angulo],
        foto_ruta: nueva_val.foto.ruta ?? '',
        nota: nueva_val.foto.nota ?? null,
    }); // La RLS valida dueño y carpeta; el índice único, una por ángulo y día

    return !error;
}

// Borra archivos del bucket; la limpieza es best-effort
export async function borrar_archivos_fotos_bd(rutas_val: string[]): Promise<void>
{
    if (rutas_val.length)
    {
        await obtener_supabase().storage.from(bucket_fotos).remove(rutas_val);
    }
}

// Borra la fila de la foto y después su archivo; devuelve si la fila se borró
export async function borrar_foto_bd(foto_id: string, ruta_val: string | undefined): Promise<boolean>
{
    const { error } = await obtener_supabase().from('fotos_progreso').delete().eq('id', foto_id); // La RLS solo deja al dueño

    if (error)
    {
        return false;
    }

    if (ruta_val)
    {
        await borrar_archivos_fotos_bd([ruta_val]);
    }

    return true;
}

// URL firmadas (una hora) de varias fotos en una sola llamada; las que fallan no aparecen
export async function urls_firmadas_fotos_bd(rutas_val: string[]): Promise<Map<string, string>>
{
    const mapa_val = new Map<string, string>(); // Ruta → URL

    if (!rutas_val.length)
    {
        return mapa_val;
    }

    const { data, error } = await obtener_supabase().storage.from(bucket_fotos).createSignedUrls(rutas_val, segundos_url);

    for (const firma_val of error ? [] : data ?? [])
    {
        if (firma_val.path && firma_val.signedUrl && !firma_val.error)
        {
            mapa_val.set(firma_val.path, firma_val.signedUrl);
        }
    }

    return mapa_val;
}

// Rutas de todos los archivos de la carpeta del atleta (también los que ya no tienen fila)
export async function rutas_carpeta_fotos_bd(atleta_id: string): Promise<string[]>
{
    const { data, error } = await obtener_supabase().storage.from(bucket_fotos).list(atleta_id, { limit: 1000 });

    return error ? [] : (data ?? []).map((archivo_val) => `${atleta_id}/${archivo_val.name}`);
}
