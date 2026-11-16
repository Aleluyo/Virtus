// IMPORTACIONES
import { obtener_supabase } from '@/servicios/supabase'; // Cliente de Supabase del navegador
import { es_fila_plan, nombres_ejercicios, plan_a_bd, plan_desde_bd, rutina_a_bd, rutina_desde_bd, sesion_a_bd, sesion_desde_bd } from '@/lib/entrenamiento_bd'; // Adaptador dominio ↔ tablas
import { crear_uuid } from '@/lib/numeros'; // Ids de las filas
import type { FilaRutina, FilaSesion, SesionEjercicioBd } from '@/lib/entrenamiento_bd'; // Filas de Supabase
import type { Borrador, PlanSemanalPropio, Rutina, SesionHistorial } from '@/tipos/dominio'; // Tipos de dominio
import type { Json } from '@/tipos/supabase'; // JSON de Postgres

// TIPOS
export interface RutinasNube
{
    rutinas: Rutina[];
    plan: PlanSemanalPropio | null;
}

// VARIABLES
const columna_inexistente = 'PGRST204'; // PostgREST no conoce la columna (migración 000007 sin aplicar)
const select_sesion = 'id, fecha, titulo, duracion_min, rpe, sensaciones, notas, sesiones_ejercicios(*, ejercicios(nombre), series(numero, reps, peso_kg, peso_asignado_kg, completada))'; // Sesión con hijas
// Las tablas hijas tienen dos FK hacia su padre (la simple y la compuesta con propietario_id); sin nombrar una,
// PostgREST responde PGRST201 ("more than one relationship") y la carga falla
const select_rutina = 'id, nombre, descripcion, rutinas_dias!rutinas_dias_rutina_id_fkey(orden, tipo_dia, titulo, detalle, rutinas_ejercicios!rutinas_ejercicios_dia_id_fkey(orden, series_objetivo, reps_objetivo, reps_objetivo_max, peso_objetivo_kg, ejercicios(nombre)))'; // Rutina con hijas

// FUNCIONES
// Id de cada ejercicio por nombre: usa el del catálogo del sistema o el propio, y crea los que falten como propios
async function ids_ejercicios_bd(nombres_val: string[], atleta_id: string): Promise<Map<string, string> | null>
{
    const ids_val = new Map<string, string>(); // Nombre → id

    if (!nombres_val.length)
    {
        return ids_val;
    }

    const { data, error } = await obtener_supabase().from('ejercicios').select('id, nombre, propietario_id').in('nombre', nombres_val); // Sistema y propios (la RLS filtra)

    if (error)
    {
        return null;
    }

    // El del sistema gana sobre el propio
    for (const fila_val of data)
    {
        if (fila_val.propietario_id === null || !ids_val.has(fila_val.nombre))
        {
            ids_val.set(fila_val.nombre, fila_val.id);
        }
    }

    const faltantes_val = nombres_val.filter((nombre_val) => !ids_val.has(nombre_val)).map((nombre_val) => ({ nombre: nombre_val, propietario_id: atleta_id })); // Ejercicios nuevos

    if (faltantes_val.length)
    {
        const { data: nuevos_val, error: error_nuevos } = await obtener_supabase().from('ejercicios').upsert(faltantes_val, { onConflict: 'propietario_id,nombre' }).select('id, nombre'); // Alta como propios

        if (error_nuevos)
        {
            return null;
        }

        nuevos_val.forEach((fila_val) => ids_val.set(fila_val.nombre, fila_val.id));
    }

    return ids_val;
}

// Inserta los ejercicios de una sesión; si la BD aún no tiene reps_objetivo, los inserta sin esa columna
async function insertar_ejercicios_sesion(filas_val: SesionEjercicioBd[])
{
    const { error } = await obtener_supabase().from('sesiones_ejercicios').insert(filas_val); // Con reps objetivo

    if (error?.code !== columna_inexistente)
    {
        return !error;
    }

    const { error: error_sin } = await obtener_supabase().from('sesiones_ejercicios').insert(filas_val.map((fila_val) => ({ id: fila_val.id, sesion_id: fila_val.sesion_id, atleta_id: fila_val.atleta_id, ejercicio_id: fila_val.ejercicio_id, orden: fila_val.orden, nota: fila_val.nota }))); // Sin la columna nueva

    return !error_sin;
}

// Guarda (alta o reemplazo) una sesión de fuerza completada con sus ejercicios y series.
// shortcut: son varias escrituras sin transacción; si una falla la sesión queda pendiente y se reescribe completa en la próxima carga. Un RPC la haría atómica.
export async function guardar_sesion_bd(sesion_val: SesionHistorial, atleta_id: string): Promise<boolean>
{
    const ids_val = await ids_ejercicios_bd(nombres_ejercicios([sesion_val], []), atleta_id); // Ids del catálogo

    if (!ids_val)
    {
        return false;
    }

    const filas_val = sesion_a_bd(sesion_val, atleta_id, ids_val, crear_uuid, new Date().toISOString()); // Filas a escribir
    const cliente_val = obtener_supabase(); // Cliente

    if ((await cliente_val.from('sesiones').upsert(filas_val.sesion, { onConflict: 'id' })).error)
    {
        return false;
    }

    // Reemplaza los ejercicios anteriores (las series se borran en cascada)
    if ((await cliente_val.from('sesiones_ejercicios').delete().eq('sesion_id', filas_val.sesion.id).eq('atleta_id', atleta_id)).error)
    {
        return false;
    }

    if (filas_val.ejercicios.length && !(await insertar_ejercicios_sesion(filas_val.ejercicios)))
    {
        return false;
    }

    return !filas_val.series.length || !(await cliente_val.from('series').insert(filas_val.series)).error;
}

// Sesiones de fuerza completadas del atleta, de la más antigua a la más reciente; null si falla la lectura
export async function cargar_sesiones_bd(atleta_id: string): Promise<SesionHistorial[] | null>
{
    const { data, error } = await obtener_supabase().from('sesiones').select(select_sesion).eq('atleta_id', atleta_id).eq('estado', 'completada').order('fecha', { ascending: true }); // Filas del atleta

    if (error)
    {
        return null;
    }

    return (data as unknown as FilaSesion[]).map(sesion_desde_bd).filter((sesion_val): sesion_val is SesionHistorial => sesion_val !== null);
}

// Guarda (alta o edición) un split con su día y sus ejercicios
export async function guardar_rutina_bd(rutina_val: Rutina, atleta_id: string): Promise<boolean>
{
    const ids_val = await ids_ejercicios_bd(nombres_ejercicios([], [rutina_val]), atleta_id); // Ids del catálogo

    if (!ids_val)
    {
        return false;
    }

    const filas_val = rutina_a_bd(rutina_val, atleta_id, ids_val, crear_uuid); // Filas a escribir
    const cliente_val = obtener_supabase(); // Cliente

    if ((await cliente_val.from('rutinas').upsert(filas_val.rutina, { onConflict: 'id' })).error)
    {
        return false;
    }

    // Reemplaza el día anterior (sus ejercicios se borran en cascada)
    if ((await cliente_val.from('rutinas_dias').delete().eq('rutina_id', rutina_val.id).eq('propietario_id', atleta_id)).error)
    {
        return false;
    }

    if ((await cliente_val.from('rutinas_dias').insert(filas_val.dia)).error)
    {
        return false;
    }

    return !filas_val.ejercicios.length || !(await cliente_val.from('rutinas_ejercicios').insert(filas_val.ejercicios)).error;
}

// Elimina un split del atleta
export async function eliminar_rutina_bd(id_rutina: string, atleta_id: string): Promise<boolean>
{
    const { error } = await obtener_supabase().from('rutinas').delete().eq('id', id_rutina).eq('propietario_id', atleta_id); // Solo el del atleta

    return !error;
}

// Guarda el plan semanal personalizado: una rutina marcada con siete días (variante, Upper/Lower o descanso)
export async function guardar_plan_bd(plan_val: PlanSemanalPropio, rutinas_val: Rutina[], atleta_id: string): Promise<boolean>
{
    const cliente_val = obtener_supabase(); // Cliente
    const { data, error } = await cliente_val.from('rutinas').select('id, descripcion').eq('propietario_id', atleta_id); // Rutinas del atleta

    if (error)
    {
        return false;
    }

    const id_plan = data.find(es_fila_plan)?.id ?? crear_uuid(); // Plan existente o nuevo
    const filas_val = plan_a_bd(plan_val, rutinas_val, id_plan, atleta_id, crear_uuid); // Filas a escribir

    if ((await cliente_val.from('rutinas').upsert(filas_val.rutina, { onConflict: 'id' })).error)
    {
        return false;
    }

    if ((await cliente_val.from('rutinas_dias').delete().eq('rutina_id', id_plan).eq('propietario_id', atleta_id)).error)
    {
        return false;
    }

    return !(await cliente_val.from('rutinas_dias').insert(filas_val.dias)).error;
}

// Splits y plan semanal del atleta; null si falla la lectura
export async function cargar_rutinas_bd(atleta_id: string): Promise<RutinasNube | null>
{
    const { data, error } = await obtener_supabase().from('rutinas').select(select_rutina).eq('propietario_id', atleta_id).order('creado_en', { ascending: true }); // Filas del atleta

    if (error)
    {
        return null;
    }

    const filas_val = data as unknown as FilaRutina[]; // Rutinas con hijas
    const rutinas_val = filas_val.filter((fila_val) => !es_fila_plan(fila_val)).map(rutina_desde_bd); // Splits
    const fila_plan = filas_val.find(es_fila_plan); // Plan semanal

    return { rutinas: rutinas_val, plan: fila_plan ? plan_desde_bd(fila_plan, rutinas_val) : null };
}

// Guarda el registro a medias del atleta (uno por atleta: se reemplaza)
export async function guardar_borrador_bd(borrador_val: Borrador, atleta_id: string): Promise<boolean>
{
    const contenido_val: Borrador = { ...borrador_val, en_nube: undefined }; // La marca de subida es solo local (JSON omite undefined)
    const { error } = await obtener_supabase().from('borradores_sesion').upsert({ atleta_id, contenido: contenido_val as unknown as Json }, { onConflict: 'atleta_id' }); // Alta o reemplazo

    return !error;
}

// Registro a medias guardado en la nube: el borrador, null si no hay, o undefined si falla la lectura
export async function cargar_borrador_bd(atleta_id: string): Promise<Borrador | null | undefined>
{
    const { data, error } = await obtener_supabase().from('borradores_sesion').select('contenido').eq('atleta_id', atleta_id).maybeSingle(); // Fila del atleta

    if (error)
    {
        return undefined;
    }

    return data ? data.contenido as unknown as Borrador : null;
}

// Borra el registro a medias (al finalizar o descartar)
export async function eliminar_borrador_bd(atleta_id: string): Promise<boolean>
{
    const { error } = await obtener_supabase().from('borradores_sesion').delete().eq('atleta_id', atleta_id); // Fila del atleta

    return !error;
}
