// IMPORTACIONES
import { constructor_sesion } from './constructor_sesion'; // Armado y validación de la sesión
import { nombres_split_propio, tipo_de_split, tipos_split } from './calculos_entrenamiento'; // Upper y Lower del plan personalizado
import type { EjercicioRutina, PlanSemanalPropio, Rutina, SesionHistorial, TipoSplit } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
// Tipo de día en Supabase
export type TipoDiaBd = 'fuerza' | 'running' | 'hyrox' | 'descanso';

// Fila de sesiones tal como se escribe en Supabase
export interface SesionBd
{
    id: string;
    atleta_id: string;
    fecha: string;
    titulo: string;
    estado: 'completada';
    duracion_min: number;
    rpe: number | null;
    sensaciones: number | null;
    pump: number | null;
    molestia: number | null;
    notas: string | null;
    completada_en: string;
}

// Fila de sesiones_ejercicios tal como se escribe en Supabase
export interface SesionEjercicioBd
{
    id: string;
    sesion_id: string;
    atleta_id: string;
    ejercicio_id: string;
    orden: number;
    nota: string | null;
    reps_objetivo: string | null;
}

// Fila de series tal como se escribe en Supabase
export interface SerieBd
{
    id: string;
    sesion_ejercicio_id: string;
    atleta_id: string;
    numero: number;
    reps: number;
    peso_kg: number;
    peso_asignado_kg: number;
    completada: true;
}

// Sesión con sus filas hijas, lista para escribirse
export interface SesionCompletaBd
{
    sesion: SesionBd;
    ejercicios: SesionEjercicioBd[];
    series: SerieBd[];
}

// Series tal como las devuelve PostgREST (numeric puede llegar como texto)
export interface FilaSerie
{
    numero: number;
    reps: number | null;
    peso_kg: number | string | null;
    peso_asignado_kg: number | string | null;
    completada: boolean;
}

// Ejercicio de la sesión con su nombre y sus series anidadas
export interface FilaSesionEjercicio
{
    orden: number;
    nota: string | null;
    reps_objetivo?: string | null; // Ausente si la migración 000007 aún no se aplica
    ejercicios: { nombre: string } | null;
    series: FilaSerie[];
}

// Sesión con sus ejercicios anidados
export interface FilaSesion
{
    id: string;
    fecha: string;
    titulo: string;
    duracion_min: number | null;
    rpe: number | null;
    sensaciones: number | null;
    notas: string | null;
    sesiones_ejercicios: FilaSesionEjercicio[];
}

// Filas de rutinas, rutinas_dias y rutinas_ejercicios tal como se escriben
export interface RutinaBd
{
    id: string;
    propietario_id: string;
    nombre: string;
    descripcion: string | null;
}

export interface DiaBd
{
    id: string;
    rutina_id: string;
    propietario_id: string;
    orden: number;
    tipo_dia: TipoDiaBd;
    titulo: string;
    detalle: string;
}

export interface RutinaEjercicioBd
{
    id: string;
    dia_id: string;
    propietario_id: string;
    ejercicio_id: string;
    orden: number;
    series_objetivo: number;
    reps_objetivo: number;
    reps_objetivo_max: number | null;
    peso_objetivo_kg: number;
}

// Rutina con sus días y ejercicios anidados, como la devuelve PostgREST
export interface FilaRutina
{
    id: string;
    nombre: string;
    descripcion: string | null;
    rutinas_dias: {
        orden: number;
        tipo_dia: string;
        titulo: string;
        detalle: string;
        rutinas_ejercicios: {
            orden: number;
            series_objetivo: number;
            reps_objetivo: number;
            reps_objetivo_max: number | null;
            peso_objetivo_kg: number | string | null;
            ejercicios: { nombre: string } | null;
        }[];
    }[];
}

// VARIABLES
// La tabla rutinas guarda dos cosas: cada split (un solo día con sus ejercicios) y el plan semanal propio
// (siete días sin ejercicios cuyo detalle es el id del split). El plan se distingue por esta descripción.
export const marcador_plan = 'virtus:plan_semanal';
export const nombre_plan = 'Plan semanal';
const separador_grupos = ' · '; // Grupos musculares dentro de la descripción del split

// FUNCIONES
// Número de PostgREST (numeric llega como texto) o 0
function a_numero(valor_val: number | string | null | undefined)
{
    return Number(valor_val) || 0;
}

// Valor entre 1 y 10, o null si no aplica (la BD rechaza 0)
function escala_10(valor_val: number | null | undefined)
{
    return valor_val && valor_val >= 1 ? Math.min(10, Math.round(valor_val)) : null;
}

// "10–12" → [10, 12]; "10" → [10, null]
function rango_reps(ejercicio_val: EjercicioRutina): [number, number | null]
{
    const numeros_val = (ejercicio_val.reps_objetivo ?? '').match(/\d+/g)?.map(Number) ?? []; // Números del texto
    const minimo_val = numeros_val[0] || ejercicio_val.reps || 10; // Reps mínimas
    const maximo_val = numeros_val[1] && numeros_val[1] > minimo_val ? numeros_val[1] : null; // Reps máximas

    return [minimo_val, maximo_val];
}

// Nombres de ejercicio distintos de una lista de sesiones y rutinas
export function nombres_ejercicios(sesiones_val: SesionHistorial[], rutinas_val: Rutina[])
{
    const nombres_val = new Set<string>(); // Nombres sin repetir

    sesiones_val.forEach((sesion_val) => sesion_val.ejercicios?.forEach((ejercicio_val) => nombres_val.add(ejercicio_val.nombre)));
    rutinas_val.forEach((rutina_val) => rutina_val.ejercicios.forEach((ejercicio_val) => nombres_val.add(ejercicio_val.nombre)));

    return [...nombres_val];
}

// ¿La fila es el plan semanal y no un split?
export function es_fila_plan(fila_val: Pick<FilaRutina, 'descripcion'>)
{
    return fila_val.descripcion === marcador_plan;
}

// Sesión de fuerza → filas de sesiones, sesiones_ejercicios y series.
// ids_ejercicios traduce cada nombre a su id del catálogo; crear_id genera los UUID de las filas hijas.
export function sesion_a_bd(sesion_val: SesionHistorial, atleta_id: string, ids_ejercicios: Map<string, string>, crear_id: () => string, completada_en: string): SesionCompletaBd
{
    const sesion_id = sesion_val.id_sesion ?? crear_id(); // Id de la sesión
    const ejercicios_val: SesionEjercicioBd[] = []; // Filas de ejercicios
    const series_val: SerieBd[] = []; // Filas de series

    // Cada ejercicio con sus series, en orden
    (sesion_val.ejercicios ?? []).forEach((ejercicio_val, indice_val) =>
    {
        const ejercicio_id = ids_ejercicios.get(ejercicio_val.nombre); // Id del catálogo

        if (!ejercicio_id)
        {
            throw new Error(`Falta el id del ejercicio ${ejercicio_val.nombre}.`);
        }

        const fila_id = crear_id(); // Id del ejercicio en la sesión

        ejercicios_val.push({ id: fila_id, sesion_id, atleta_id, ejercicio_id, orden: indice_val + 1, nota: ejercicio_val.nota || null, reps_objetivo: ejercicio_val.reps_objetivo ? String(ejercicio_val.reps_objetivo).slice(0, 20) : null });

        // Series del ejercicio
        ejercicio_val.series.forEach((serie_val, numero_val) =>
        {
            series_val.push({ id: crear_id(), sesion_ejercicio_id: fila_id, atleta_id, numero: numero_val + 1, reps: serie_val.reps, peso_kg: serie_val.peso, peso_asignado_kg: serie_val.peso_asignado ?? ejercicio_val.peso_asignado ?? 0, completada: true });
        });
    });

    return {
        sesion: {
            id: sesion_id,
            atleta_id,
            fecha: sesion_val.fecha,
            titulo: sesion_val.titulo.slice(0, 80),
            estado: 'completada',
            duracion_min: Math.max(0, Math.min(1440, Math.round(sesion_val.duracion_min || 0))),
            rpe: escala_10(sesion_val.rpe),
            sensaciones: escala_10(sesion_val.sensaciones),
            pump: escala_10(sesion_val.pump),
            molestia: escala_10(sesion_val.molestia),
            notas: sesion_val.notas || null,
            completada_en,
        },
        ejercicios: ejercicios_val,
        series: series_val,
    };
}

// Fila de sesión con sus hijas → sesión del historial; null si no tiene series completadas
export function sesion_desde_bd(fila_val: FilaSesion): SesionHistorial | null
{
    const constructor_val = constructor_sesion(fila_val.fecha, fila_val.titulo).duracion(fila_val.duracion_min ?? 0).rpe(fila_val.rpe).notas(fila_val.notas ?? ''); // Sesión en armado
    const ejercicios_val = [...fila_val.sesiones_ejercicios].sort((a_val, b_val) => a_val.orden - b_val.orden); // Ejercicios en orden
    let con_series = false; // Algún ejercicio con series

    // Cada ejercicio con sus series completadas
    for (const ejercicio_val of ejercicios_val)
    {
        const series_val = ejercicio_val.series.filter((serie_val) => serie_val.completada && (serie_val.reps ?? 0) > 0).sort((a_val, b_val) => a_val.numero - b_val.numero); // Series válidas

        if (!series_val.length || !ejercicio_val.ejercicios)
        {
            continue;
        }

        constructor_val.ejercicio(ejercicio_val.ejercicios.nombre, a_numero(series_val[0].peso_asignado_kg), ejercicio_val.reps_objetivo || String(series_val[0].reps), ejercicio_val.nota ?? undefined);
        series_val.forEach((serie_val) => constructor_val.serie(a_numero(serie_val.peso_kg), serie_val.reps ?? 0, a_numero(serie_val.peso_asignado_kg)));
        con_series = true;
    }

    if (!con_series)
    {
        return null;
    }

    const sesion_val = constructor_val.construir(); // Sesión con totales

    return { ...sesion_val, sensaciones: fila_val.sensaciones ?? sesion_val.sensaciones, id_sesion: fila_val.id };
}

// Split → filas de rutinas, su único día y sus ejercicios
export function rutina_a_bd(rutina_val: Rutina, atleta_id: string, ids_ejercicios: Map<string, string>, crear_id: () => string)
{
    const dia_id = crear_id(); // Id del día
    const rutina_bd: RutinaBd = { id: rutina_val.id, propietario_id: atleta_id, nombre: rutina_val.nombre.slice(0, 80), descripcion: rutina_val.grupos?.length ? rutina_val.grupos.join(separador_grupos) : null }; // Fila de la rutina
    const dia_bd: DiaBd = { id: dia_id, rutina_id: rutina_val.id, propietario_id: atleta_id, orden: 1, tipo_dia: 'fuerza', titulo: rutina_val.nombre.slice(0, 80), detalle: tipo_de_split(rutina_val) }; // Único día; el detalle guarda si es Upper o Lower

    return {
        rutina: rutina_bd,
        dia: dia_bd,
        ejercicios: rutina_val.ejercicios.map((ejercicio_val, indice_val): RutinaEjercicioBd =>
        {
            const ejercicio_id = ids_ejercicios.get(ejercicio_val.nombre); // Id del catálogo
            const [minimo_val, maximo_val] = rango_reps(ejercicio_val); // Reps objetivo

            if (!ejercicio_id)
            {
                throw new Error(`Falta el id del ejercicio ${ejercicio_val.nombre}.`);
            }

            return { id: crear_id(), dia_id, propietario_id: atleta_id, ejercicio_id, orden: indice_val + 1, series_objetivo: Math.max(1, ejercicio_val.series), reps_objetivo: minimo_val, reps_objetivo_max: maximo_val, peso_objetivo_kg: Math.max(0, ejercicio_val.peso || 0) };
        }),
    };
}

// Fila de rutina → split
export function rutina_desde_bd(fila_val: FilaRutina): Rutina
{
    const dia_val = [...fila_val.rutinas_dias].sort((a_val, b_val) => a_val.orden - b_val.orden)[0]; // Único día del split
    const ejercicios_val = [...(dia_val?.rutinas_ejercicios ?? [])].sort((a_val, b_val) => a_val.orden - b_val.orden); // Ejercicios en orden

    const tipo_val = tipos_split.find((tipo_item) => tipo_item === dia_val?.detalle); // Upper o Lower guardado

    return {
        id: fila_val.id,
        nombre: fila_val.nombre,
        ...(tipo_val ? { tipo: tipo_val as TipoSplit } : {}),
        grupos: fila_val.descripcion ? fila_val.descripcion.split(separador_grupos).filter(Boolean) : [],
        ejercicios: ejercicios_val.flatMap((ejercicio_val): EjercicioRutina[] => (ejercicio_val.ejercicios
            ? [{
                nombre: ejercicio_val.ejercicios.nombre,
                series: ejercicio_val.series_objetivo,
                reps: ejercicio_val.reps_objetivo,
                ...(ejercicio_val.reps_objetivo_max ? { reps_objetivo: `${ejercicio_val.reps_objetivo}–${ejercicio_val.reps_objetivo_max}` } : {}),
                peso: a_numero(ejercicio_val.peso_objetivo_kg),
            }]
            : [])),
    };
}

// Plan semanal → fila de rutina con sus siete días; el detalle de cada día de fuerza es el id del split
export function plan_a_bd(plan_val: PlanSemanalPropio, rutinas_val: Rutina[], id_plan: string, atleta_id: string, crear_id: () => string)
{
    const rutina_bd: RutinaBd = { id: id_plan, propietario_id: atleta_id, nombre: nombre_plan, descripcion: marcador_plan }; // Fila del plan

    return {
        rutina: rutina_bd,
        dias: Array.from({ length: 7 }, (_, indice_val): DiaBd =>
        {
            const valor_val = plan_val[indice_val]; // Lo elegido ese día
            const rutina_val = rutinas_val.find((rutina_item) => rutina_item.id === valor_val); // Variante elegida
            const tipo_val = valor_val ? nombres_split_propio[valor_val] : undefined; // Upper o Lower sin variante
            const base_val = { id: crear_id(), rutina_id: id_plan, propietario_id: atleta_id, orden: indice_val + 1 }; // Columnas comunes

            // El detalle guarda el id de la variante, o la marca del tipo (tipo:upper / tipo:lower)
            if (rutina_val)
            {
                return { ...base_val, tipo_dia: 'fuerza', titulo: rutina_val.nombre.slice(0, 80), detalle: rutina_val.id };
            }

            return tipo_val ? { ...base_val, tipo_dia: 'fuerza', titulo: tipo_val, detalle: valor_val! } : { ...base_val, tipo_dia: 'descanso', titulo: 'Descanso', detalle: '' };
        }),
    };
}

// Historial con las sesiones de fuerza de la nube: reemplaza las que ya estaban subidas y conserva
// las pendientes (si una pendiente ya llegó a medias a la nube, gana la local, que se volverá a subir)
export function combinar_historial_fuerza(local_val: SesionHistorial[], nube_val: SesionHistorial[])
{
    const pendientes_val = new Set(local_val.filter((sesion_val) => sesion_val.pendiente_nube).map((sesion_val) => sesion_val.id_sesion)); // Ids sin subir
    const conservadas_val = local_val.filter((sesion_val) => !(sesion_val.tipo === 'Fuerza' && sesion_val.id_sesion && !sesion_val.pendiente_nube)); // Todo menos lo ya subido

    return [...conservadas_val, ...nube_val.filter((sesion_val) => !pendientes_val.has(sesion_val.id_sesion))];
}

// Fila del plan semanal → id de la variante, marca de Upper/Lower o null (descanso) de cada día;
// una variante que ya no existe queda como descanso.
export function plan_desde_bd(fila_val: FilaRutina, rutinas_val: Rutina[]): PlanSemanalPropio
{
    return Array.from({ length: 7 }, (_, indice_val) =>
    {
        const dia_val = fila_val.rutinas_dias.find((dia_item) => dia_item.orden === indice_val + 1); // Día de la semana

        if (dia_val?.tipo_dia !== 'fuerza')
        {
            return null;
        }

        if (nombres_split_propio[dia_val.detalle])
        {
            return dia_val.detalle;
        }

        return rutinas_val.some((rutina_val) => rutina_val.id === dia_val.detalle) ? dia_val.detalle : null;
    });
}
