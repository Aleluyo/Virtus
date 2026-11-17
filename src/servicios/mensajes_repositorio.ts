// IMPORTACIONES
import { obtener_supabase } from '@/servicios/supabase'; // Cliente de Supabase del navegador
import { comunicacion_desde_bd } from '@/lib/coach_bd'; // Filas de Supabase a mensajes y notas
import type { ComunicacionCoach, FilaMensaje, FilaNotaCoach, VinculoAtleta } from '@/lib/coach_bd'; // Tipos de las filas

// TIPOS
// Vínculo activo entre el coach con sesión y un atleta
interface VinculoActivoBd
{
    id: string;
    coach_id: string;
}

// Fila recién insertada
interface FilaCreada
{
    id: string;
    creado_en: string;
}

// VARIABLES
const columnas_mensaje = 'id, vinculo_id, autor_id, texto, leido_en, creado_en'; // Columnas de mensajes
const columnas_nota = 'id, vinculo_id, atleta_id, coach_id, ejercicio, texto, creado_en'; // Columnas de notas_coach

// FUNCIONES
// Mensajes y notas de los vínculos indicados, agrupados por atleta; null si falla alguna lectura (la RLS limita a los vínculos propios)
export async function cargar_comunicacion_bd(vinculos_val: VinculoAtleta[]): Promise<ComunicacionCoach | null>
{
    if (!vinculos_val.length)
    {
        return { mensajes: new Map(), notas: new Map() };
    }

    const supabase = obtener_supabase(); // Cliente
    const ids_val = vinculos_val.map((vinculo_val) => vinculo_val.id); // Vínculos a leer
    const [mensajes_val, notas_val] = await Promise.all([
        supabase.from('mensajes').select(columnas_mensaje).in('vinculo_id', ids_val),
        supabase.from('notas_coach').select(columnas_nota).in('vinculo_id', ids_val),
    ]); // Las dos tablas en paralelo

    if (mensajes_val.error || notas_val.error)
    {
        return null;
    }

    const filas_mensajes = mensajes_val.data as FilaMensaje[]; // Mensajes
    const filas_notas = notas_val.data as FilaNotaCoach[]; // Notas
    const autores_val = [...new Set([...filas_mensajes.map((fila_val) => fila_val.autor_id), ...filas_notas.map((fila_val) => fila_val.coach_id)])]; // Personas a nombrar
    const nombres_val = new Map<string, string>(); // Id → nombre

    if (autores_val.length)
    {
        const { data, error } = await supabase.from('perfiles').select('id, nombre').in('id', autores_val); // Nombres visibles por el vínculo

        if (error)
        {
            return null;
        }

        data.forEach((perfil_val) => nombres_val.set(perfil_val.id, perfil_val.nombre));
    }

    return comunicacion_desde_bd(vinculos_val, filas_mensajes, filas_notas, nombres_val);
}

// Vínculo ACTIVO del atleta (un atleta tiene como máximo uno): null si no tiene, undefined si no se pudo leer.
// Sirve al coach y al propio atleta, porque la RLS deja ver solo los vínculos propios.
export async function vinculo_activo_bd(atleta_id: string): Promise<VinculoActivoBd | null | undefined>
{
    const { data, error } = await obtener_supabase().from('vinculos').select('id, coach_id').eq('atleta_id', atleta_id).eq('estado', 'activa').maybeSingle(); // Activo, no pendiente

    return error ? undefined : data;
}

// Guarda un mensaje del coach; devuelve la fila creada o null si falla
export async function enviar_mensaje_bd(vinculo_id: string, autor_id: string, texto_val: string): Promise<FilaCreada | null>
{
    const { data, error } = await obtener_supabase().from('mensajes').insert({ vinculo_id, autor_id, texto: texto_val }).select('id, creado_en').single(); // La RLS exige vínculo activo y autor propio

    return error ? null : data;
}

// Marca como leídos los mensajes recibidos; devuelve si se guardó
export async function marcar_mensajes_leidos_bd(ids_val: string[]): Promise<boolean>
{
    if (!ids_val.length)
    {
        return true;
    }

    const { error } = await obtener_supabase().from('mensajes').update({ leido_en: new Date().toISOString() }).in('id', ids_val).is('leido_en', null); // Solo los que faltan

    return !error;
}

// Guarda una nota del coach para el atleta; devuelve la fila creada o null si falla
export async function guardar_nota_bd(nota_val: { vinculo_id: string; atleta_id: string; coach_id: string; ejercicio: string | null; texto: string }): Promise<FilaCreada | null>
{
    const { data, error } = await obtener_supabase().from('notas_coach').insert(nota_val).select('id, creado_en').single(); // La RLS exige vínculo activo del coach

    return error ? null : data;
}

// Borra una nota del coach; devuelve si se borró (la RLS solo deja borrar las propias)
export async function borrar_nota_bd(id_nota: string): Promise<boolean>
{
    const { data, error } = await obtener_supabase().from('notas_coach').delete().eq('id', id_nota).select('id'); // Filas borradas

    return !error && data.length === 1;
}
