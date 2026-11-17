'use client';

// IMPORTACIONES
import { obtener_supabase } from '@/servicios/supabase'; // Cliente de Supabase
import { clave_fecha } from '@/lib/fechas'; // Fecha local de la nota
import type { NotaCoach } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
// Fila de notas_coach tal como la devuelve Supabase
interface FilaNotaBd
{
    id: string;
    atleta_id: string;
    coach_id: string;
    ejercicio: string | null;
    texto: string;
    creado_en: string;
}

// VARIABLES
const columnas_nota = 'id, atleta_id, coach_id, ejercicio, texto, creado_en'; // Columnas que usa la app

// FUNCIONES
// Fila de Supabase a la nota que usa la interfaz
function nota_desde_bd(fila_val: FilaNotaBd, nombre_coach: string): NotaCoach
{
    return {
        id: fila_val.id,
        fecha: clave_fecha(new Date(fila_val.creado_en)),
        creado: fila_val.creado_en,
        coach: nombre_coach,
        coach_id: fila_val.coach_id,
        ejercicio: fila_val.ejercicio,
        texto: fila_val.texto,
    };
}

// Notas de varios atletas agrupadas por atleta (la RLS deja al atleta las suyas y al coach las que escribió); null si falla
export async function cargar_notas_coach_bd(atleta_ids: string[]): Promise<Map<string, NotaCoach[]> | null>
{
    const mapa_val = new Map<string, NotaCoach[]>(); // Notas de cada atleta

    if (!atleta_ids.length)
    {
        return mapa_val;
    }

    const { data, error } = await obtener_supabase().from('notas_coach').select(columnas_nota).in('atleta_id', atleta_ids).order('creado_en', { ascending: false }); // Recientes primero

    if (error)
    {
        return null;
    }

    const filas_val = data as FilaNotaBd[]; // Notas visibles
    const coach_ids = [...new Set(filas_val.map((fila_val) => fila_val.coach_id))]; // Coaches que escribieron
    const nombres_val = new Map<string, string>(); // Coach → nombre

    if (coach_ids.length)
    {
        const { data: perfiles_val } = await obtener_supabase().from('perfiles').select('id, nombre').in('id', coach_ids); // La RLS deja leer al coach vinculado

        (perfiles_val ?? []).forEach((perfil_val) => nombres_val.set(perfil_val.id, perfil_val.nombre));
    }

    for (const fila_val of filas_val)
    {
        mapa_val.set(fila_val.atleta_id, [...(mapa_val.get(fila_val.atleta_id) ?? []), nota_desde_bd(fila_val, nombres_val.get(fila_val.coach_id) ?? 'Coach')]);
    }

    return mapa_val;
}

// Guarda la nota del coach para un atleta con vínculo activo; devuelve la nota guardada o null
export async function insertar_nota_coach_bd(coach_id: string, atleta_id: string, nombre_coach: string, ejercicio_val: string | null, texto_val: string): Promise<NotaCoach | null>
{
    const supabase_val = obtener_supabase(); // Cliente
    const { data: vinculo_val } = await supabase_val.from('vinculos').select('id').eq('coach_id', coach_id).eq('atleta_id', atleta_id).eq('estado', 'activa').maybeSingle(); // La nota cuelga del vínculo

    if (!vinculo_val)
    {
        return null;
    }

    const { data, error } = await supabase_val
        .from('notas_coach')
        .insert({ vinculo_id: vinculo_val.id, atleta_id, coach_id, ejercicio: ejercicio_val, texto: texto_val })
        .select(columnas_nota)
        .single(); // Fila creada

    return error || !data ? null : nota_desde_bd(data as FilaNotaBd, nombre_coach);
}

// Borra una nota del coach
export async function borrar_nota_coach_bd(id_nota: string): Promise<boolean>
{
    const { error } = await obtener_supabase().from('notas_coach').delete().eq('id', id_nota); // La RLS solo deja al autor

    return !error;
}
