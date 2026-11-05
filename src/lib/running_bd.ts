// IMPORTACIONES
import type { Carrera, CarreraProgramada, MetaCarrera, TipoCarrera } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
// Enum de tipo de carrera en Supabase
export type TipoCarreraBd = 'rodaje' | 'series' | 'tempo' | 'tirada_larga' | 'competencia' | 'libre';

// Fila de carreras tal como se escribe en Supabase
export interface CarreraBd
{
    id: string;
    atleta_id: string;
    fecha: string;
    tipo: TipoCarreraBd;
    titulo: string;
    distancia_km: number;
    duracion_seg: number;
    pulso_medio: number | null;
    calorias: number | null;
    calorias_auto: boolean;
    sensaciones: number | null;
    notas: string | null;
}

// Fila de carreras tal como la devuelve PostgREST (numeric puede llegar como texto)
export interface FilaCarrera
{
    id: string;
    atleta_id?: string;
    fecha: string;
    tipo: string;
    titulo: string;
    distancia_km: number | string;
    duracion_seg: number;
    pulso_medio: number | null;
    calorias: number | null;
    calorias_auto: boolean;
    sensaciones: number | null;
    notas: string | null;
}

// Fila de carreras programadas tal como se escribe en Supabase
export interface CarreraProgramadaBd
{
    id: string;
    atleta_id: string;
    fecha: string;
    tipo: TipoCarreraBd;
    titulo: string;
    distancia_km: number | null;
    notas: string | null;
}

// Fila de carreras programadas tal como la devuelve PostgREST
export interface FilaCarreraProgramada
{
    id: string;
    atleta_id?: string;
    fecha: string;
    tipo: string;
    titulo: string;
    distancia_km: number | string | null;
    notas: string | null;
}

// Fila de metas de running tal como se escribe en Supabase
export interface MetaRunningBd
{
    id: string;
    atleta_id: string;
    clase: MetaCarrera['clase'];
    periodo: 'semana' | 'mes' | null;
    distancia_km: number | null;
    objetivo: number;
}

// Fila de metas de running tal como la devuelve PostgREST
export interface FilaMetaRunning
{
    id: string;
    atleta_id?: string;
    clase: string;
    periodo: string | null;
    distancia_km: number | string | null;
    objetivo: number | string;
}

// VARIABLES
// Tipo visible ↔ enum de la BD (el enum no admite mayúsculas ni espacios)
const tipos_bd: Record<TipoCarrera, TipoCarreraBd> = {
    Rodaje: 'rodaje',
    Series: 'series',
    Tempo: 'tempo',
    'Tirada larga': 'tirada_larga',
    Competencia: 'competencia',
    Libre: 'libre',
}; // Tipos de carrera en la base

// Enum de la BD ↔ tipo visible
const tipos_dominio = Object.fromEntries(Object.entries(tipos_bd).map(([clave_val, valor_val]) => [valor_val, clave_val])) as Record<TipoCarreraBd, TipoCarrera>;

// FUNCIONES
// Tipo visible al enum de Supabase
export function tipo_carrera_a_bd(tipo_val: TipoCarrera): TipoCarreraBd
{
    return tipos_bd[tipo_val];
}

// Enum de Supabase al tipo visible; un valor desconocido cae en 'Libre'
export function tipo_carrera_desde_bd(valor_val: string | null | undefined): TipoCarrera
{
    return tipos_dominio[valor_val as TipoCarreraBd] ?? 'Libre';
}

// Número de PostgREST (puede llegar como texto) con respaldo si viene vacío o inválido
function a_numero(valor_val: number | string | null | undefined, respaldo_val = 0)
{
    if (valor_val == null || valor_val === '')
    {
        return respaldo_val;
    }

    const numero_val = Number(valor_val); // Texto o número convertido

    return Number.isFinite(numero_val) ? numero_val : respaldo_val;
}

// Texto vacío se guarda como null (la BD usa null para "sin notas")
function texto_o_null(texto_val: string)
{
    return texto_val.trim() ? texto_val.trim() : null;
}

// Carrera de la BD al dominio; pulso, calorías y sensaciones nulos vuelven como 0
export function carrera_desde_bd(fila_val: FilaCarrera): Carrera
{
    return {
        id: fila_val.id,
        fecha: fila_val.fecha,
        km: a_numero(fila_val.distancia_km),
        tiempo_seg: fila_val.duracion_seg,
        pulso: fila_val.pulso_medio ?? 0,
        titulo: fila_val.titulo,
        tipo: tipo_carrera_desde_bd(fila_val.tipo),
        calorias: fila_val.calorias ?? 0,
        calorias_auto: fila_val.calorias_auto,
        notas: fila_val.notas ?? '',
        sensaciones: fila_val.sensaciones ?? 0,
    };
}

// Carrera del dominio a la fila de Supabase (pulso o sensaciones fuera de rango se guardan como null)
export function carrera_a_bd(carrera_val: Carrera, atleta_id: string): CarreraBd
{
    return {
        id: carrera_val.id,
        atleta_id,
        fecha: carrera_val.fecha,
        tipo: tipo_carrera_a_bd(carrera_val.tipo),
        titulo: carrera_val.titulo,
        distancia_km: carrera_val.km,
        duracion_seg: carrera_val.tiempo_seg,
        pulso_medio: carrera_val.pulso > 0 ? carrera_val.pulso : null,
        calorias: carrera_val.calorias >= 0 ? carrera_val.calorias : null,
        calorias_auto: carrera_val.calorias_auto,
        sensaciones: carrera_val.sensaciones >= 1 && carrera_val.sensaciones <= 10 ? carrera_val.sensaciones : null,
        notas: texto_o_null(carrera_val.notas),
    };
}

// Carrera programada de la BD al dominio; sin distancia vuelve null
export function programada_desde_bd(fila_val: FilaCarreraProgramada): CarreraProgramada
{
    return {
        id: fila_val.id,
        fecha: fila_val.fecha,
        tipo: tipo_carrera_desde_bd(fila_val.tipo),
        titulo: fila_val.titulo,
        km: fila_val.distancia_km == null ? null : a_numero(fila_val.distancia_km),
        notas: fila_val.notas ?? '',
    };
}

// Carrera programada del dominio a la fila de Supabase; una distancia vacía se guarda como null
export function programada_a_bd(programada_val: CarreraProgramada, atleta_id: string): CarreraProgramadaBd
{
    return {
        id: programada_val.id,
        atleta_id,
        fecha: programada_val.fecha,
        tipo: tipo_carrera_a_bd(programada_val.tipo),
        titulo: programada_val.titulo,
        distancia_km: programada_val.km != null && programada_val.km > 0 ? programada_val.km : null,
        notas: texto_o_null(programada_val.notas),
    };
}

// Meta de la BD al dominio: las metas de tiempo llevan distancia y las demás, periodo
export function meta_desde_bd(fila_val: FilaMetaRunning): MetaCarrera
{
    const clase_val = fila_val.clase === 'carreras' || fila_val.clase === 'tiempo' ? fila_val.clase : 'km'; // Clase conocida
    const meta_val: MetaCarrera = { id: fila_val.id, clase: clase_val, objetivo: a_numero(fila_val.objetivo) }; // Meta base

    if (clase_val === 'tiempo')
    {
        meta_val.distancia = a_numero(fila_val.distancia_km);
    }
    else
    {
        meta_val.periodo = fila_val.periodo === 'mes' ? 'mes' : 'semana';
    }

    return meta_val;
}

// Meta del dominio a la fila de Supabase, respetando la restricción de la tabla
export function meta_a_bd(meta_val: MetaCarrera, atleta_id: string): MetaRunningBd
{
    return {
        id: meta_val.id,
        atleta_id,
        clase: meta_val.clase,
        periodo: meta_val.clase === 'tiempo' ? null : meta_val.periodo ?? 'semana',
        distancia_km: meta_val.clase === 'tiempo' ? meta_val.distancia ?? null : null,
        objetivo: meta_val.objetivo,
    };
}
