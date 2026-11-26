// IMPORTACIONES
import { obtener_supabase } from '@/servicios/supabase'; // Cliente de Supabase del navegador
import { atleta_desde_bd } from '@/lib/coach_bd'; // Perfil de Supabase al atleta del coach
import { es_fila_plan, plan_desde_bd, rutina_desde_bd, sesion_desde_bd } from '@/lib/entrenamiento_bd'; // Sesiones y rutinas
import { carrera_desde_bd } from '@/lib/running_bd'; // Carreras
import type { FilaCarreraCoach, FilaPerfilAtletaCoach, FilaRutinaCoach, FilaSesionCoach } from '@/lib/coach_bd'; // Filas del coach
import type { RutinasNube } from '@/servicios/entrenamiento_repositorio'; // Splits y plan del atleta
import type { Carrera, PreferenciasCoach, SesionHistorial, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
// Vínculo activo del coach con su atleta
export interface VinculoCoachBd
{
    id: string;
    atleta_id: string;
}

// Preferencias de notificación guardadas en perfiles_coach
export interface PreferenciasCoachBd
{
    videos: boolean;
    entrenos: boolean;
    alertas: boolean;
    fotos: boolean;
    inactividad: number;
}

// VARIABLES
// Las tablas hijas tienen dos FK hacia su padre; sin nombrar una, PostgREST responde PGRST201
const select_atleta = 'id, nombre, creado_en, perfiles_atleta(nivel, objetivo, estatura_cm, perfiles_disciplinas(disciplina, es_principal), registros_peso(fecha, peso_kg))'; // Perfil con disciplinas y pesajes
const select_sesion = 'id, atleta_id, fecha, titulo, duracion_min, rpe, sensaciones, notas, sesiones_ejercicios(*, ejercicios(nombre), series(numero, reps, peso_kg, peso_asignado_kg, completada))'; // Sesión con hijas
const select_rutina = 'id, propietario_id, nombre, descripcion, rutinas_dias!rutinas_dias_rutina_id_fkey(orden, tipo_dia, titulo, detalle, rutinas_ejercicios!rutinas_ejercicios_dia_id_fkey(orden, series_objetivo, reps_objetivo, reps_objetivo_max, peso_objetivo_kg, ejercicios(nombre)))'; // Rutina con hijas

// FUNCIONES
// Id del usuario con sesión abierta (auth.uid()); null si no hay sesión
export async function usuario_id_actual(): Promise<string | null>
{
    const { data, error } = await obtener_supabase().auth.getUser(); // Usuario de Supabase Auth

    return error || !data.user ? null : data.user.id;
}

// Vínculos activos del coach; null si falla la lectura
export async function cargar_vinculos_bd(coach_id: string): Promise<VinculoCoachBd[] | null>
{
    const { data, error } = await obtener_supabase().from('vinculos').select('id, atleta_id').eq('coach_id', coach_id).eq('estado', 'activa'); // Solo los activos

    return error ? null : data;
}

// Perfiles de los atletas vinculados, con sus pesos; null si falla la lectura
export async function cargar_atletas_bd(atleta_ids: string[]): Promise<UsuarioAtleta[] | null>
{
    if (!atleta_ids.length)
    {
        return [];
    }

    const { data, error } = await obtener_supabase().from('perfiles').select(select_atleta).in('id', atleta_ids).order('nombre', { ascending: true }); // Perfiles vinculados (la RLS los limita)

    return error ? null : (data as unknown as FilaPerfilAtletaCoach[]).map(atleta_desde_bd);
}

// Sesiones de fuerza completadas de los atletas, agrupadas por atleta; null si falla la lectura
export async function cargar_sesiones_bd(atleta_ids: string[]): Promise<Map<string, SesionHistorial[]> | null>
{
    const mapa_val = new Map<string, SesionHistorial[]>(); // Atleta → sesiones

    if (!atleta_ids.length)
    {
        return mapa_val;
    }

    const { data, error } = await obtener_supabase().from('sesiones').select(select_sesion).in('atleta_id', atleta_ids).eq('estado', 'completada').order('fecha', { ascending: true }); // Sesiones vinculadas

    if (error)
    {
        return null;
    }

    for (const fila_val of data as unknown as FilaSesionCoach[])
    {
        const sesion_val = sesion_desde_bd(fila_val); // Sesión con series

        if (sesion_val)
        {
            mapa_val.set(fila_val.atleta_id, [...(mapa_val.get(fila_val.atleta_id) ?? []), sesion_val]);
        }
    }

    return mapa_val;
}

// Carreras de los atletas, agrupadas por atleta; null si falla la lectura
export async function cargar_carreras_bd(atleta_ids: string[]): Promise<Map<string, Carrera[]> | null>
{
    const mapa_val = new Map<string, Carrera[]>(); // Atleta → carreras

    if (!atleta_ids.length)
    {
        return mapa_val;
    }

    const { data, error } = await obtener_supabase().from('carreras').select('*').in('atleta_id', atleta_ids).order('fecha', { ascending: true }); // Carreras vinculadas

    if (error)
    {
        return null;
    }

    for (const fila_val of data as unknown as FilaCarreraCoach[])
    {
        mapa_val.set(fila_val.atleta_id, [...(mapa_val.get(fila_val.atleta_id) ?? []), carrera_desde_bd(fila_val)]);
    }

    return mapa_val;
}

// Splits y plan semanal de los atletas, agrupados por atleta; null si falla la lectura
export async function cargar_rutinas_bd(atleta_ids: string[]): Promise<Map<string, RutinasNube> | null>
{
    const mapa_val = new Map<string, RutinasNube>(); // Atleta → rutinas y plan

    if (!atleta_ids.length)
    {
        return mapa_val;
    }

    const { data, error } = await obtener_supabase().from('rutinas').select(select_rutina).in('propietario_id', atleta_ids).order('creado_en', { ascending: true }); // Rutinas vinculadas

    if (error)
    {
        return null;
    }

    const filas_val = data as unknown as FilaRutinaCoach[]; // Rutinas con hijas
    const por_atleta = new Map<string, FilaRutinaCoach[]>(); // Atleta → filas

    for (const fila_val of filas_val)
    {
        por_atleta.set(fila_val.propietario_id, [...(por_atleta.get(fila_val.propietario_id) ?? []), fila_val]);
    }

    // Cada atleta: sus splits y, si existe, su plan semanal
    for (const [atleta_id, rutinas_filas] of por_atleta)
    {
        const rutinas_val = rutinas_filas.filter((fila_val) => !es_fila_plan(fila_val)).map(rutina_desde_bd); // Splits
        const fila_plan = rutinas_filas.find(es_fila_plan); // Plan semanal

        mapa_val.set(atleta_id, { rutinas: rutinas_val, plan: fila_plan ? plan_desde_bd(fila_plan, rutinas_val) : null });
    }

    return mapa_val;
}

// Preferencias de notificación del coach; null si falla la lectura
export async function cargar_preferencias_bd(coach_id: string): Promise<PreferenciasCoachBd | null>
{
    const { data, error } = await obtener_supabase().from('perfiles_coach').select('notif_videos, notif_entrenos, notif_alertas, notif_fotos, dias_inactividad').eq('id', coach_id).single(); // Fila del coach

    if (error)
    {
        return null;
    }

    return { videos: data.notif_videos, entrenos: data.notif_entrenos, alertas: data.notif_alertas, fotos: data.notif_fotos, inactividad: data.dias_inactividad };
}

// Guarda las preferencias de notificación del coach
export async function guardar_preferencias_bd(coach_id: string, preferencias_val: PreferenciasCoach): Promise<boolean>
{
    const { error } = await obtener_supabase().from('perfiles_coach').update({
        notif_videos: preferencias_val.videos,
        notif_entrenos: preferencias_val.entrenos,
        notif_alertas: preferencias_val.alertas,
        notif_fotos: preferencias_val.fotos,
        dias_inactividad: Math.max(1, Math.min(60, Math.round(preferencias_val.inactividad))),
    }).eq('id', coach_id); // Solo el coach con sesión

    return !error;
}

// Claves de los avisos que el coach ya marcó como leídos; null si falla la lectura
export async function cargar_avisos_bd(coach_id: string): Promise<string[] | null>
{
    const { data, error } = await obtener_supabase().from('avisos_vistos').select('clave_evento').eq('coach_id', coach_id); // Avisos del coach

    return error ? null : data.map((fila_val) => fila_val.clave_evento);
}

// Marca avisos como leídos sin duplicar los que ya estaban
export async function marcar_avisos_bd(coach_id: string, claves_val: string[]): Promise<boolean>
{
    const filas_val = [...new Set(claves_val)]
        .filter((clave_val) => clave_val.length > 0 && clave_val.length <= 200)
        .map((clave_val) => ({ coach_id, clave_evento: clave_val })); // Filas nuevas

    if (!filas_val.length)
    {
        return true;
    }

    const { error } = await obtener_supabase().from('avisos_vistos').upsert(filas_val, { onConflict: 'coach_id,clave_evento', ignoreDuplicates: true }); // Solo las que faltan

    return !error;
}
