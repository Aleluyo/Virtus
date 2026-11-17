// IMPORTACIONES
import { categorias_hyrox, estaciones_hyrox } from '@/datos/estaciones_hyrox'; // Categorías y estaciones en orden
import type { CategoriaHyrox, RamaHyrox, Simulacro } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
// Enum de categoría en Supabase
export type CategoriaHyroxBd = 'open' | 'pro' | 'doubles' | 'relay';

// Enum de rama en Supabase
export type RamaHyroxBd = 'hombres' | 'mujeres';

// Tramo de un simulacro tal como lo devuelve PostgREST
export interface FilaTramo
{
    tipo_tramo: string;
    orden: number;
    tiempo_seg: number;
}

// Simulacro con sus 24 tramos tal como lo devuelve el select anidado
export interface FilaSimulacro
{
    id: string;
    atleta_id?: string;
    fecha: string;
    categoria: string;
    rama?: string | null;
    notas: string | null;
    simulacros_tramos: FilaTramo[];
}

// Argumentos de la función crear_simulacro de Supabase (guarda el simulacro y sus tramos en una sola transacción)
export interface ArgumentosSimulacro
{
    id: string;
    fecha: string;
    categoria: CategoriaHyroxBd;
    rama: RamaHyroxBd;
    notas: string;
    tiempos_estaciones: number[];
    splits_carrera: number[];
    tiempos_roxzone: number[];
}

// FUNCIONES
// Categoría visible al enum de Supabase (el enum va en minúsculas)
export function categoria_a_bd(categoria_val: CategoriaHyrox): CategoriaHyroxBd
{
    return categoria_val.toLowerCase() as CategoriaHyroxBd;
}

// Enum de Supabase a la categoría visible; un valor desconocido cae en 'Open'
export function categoria_desde_bd(valor_val: string | null | undefined): CategoriaHyrox
{
    return categorias_hyrox.find((categoria_val) => categoria_val.toLowerCase() === valor_val) ?? 'Open';
}

// Rama del enum de Supabase a la visible; sin valor o desconocida cae en 'Hombres'
export function rama_desde_bd(valor_val: string | null | undefined): RamaHyrox
{
    return valor_val === 'mujeres' ? 'Mujeres' : 'Hombres';
}

// Segundos enteros para la tabla de tramos: los tramos hechos valen al menos 1 y los que no se hicieron van en 0
function segundos_bd(lista_val: number[])
{
    return lista_val.map((segundos_val) => (segundos_val > 0 ? Math.max(1, Math.round(segundos_val)) : 0));
}

// Tiempos de un tipo de tramo en orden 1–8; los tramos que no se guardaron (bloque parcial) quedan en 0
function tiempos_tramo(tramos_val: FilaTramo[], tipo_val: string)
{
    return estaciones_hyrox.map((_estacion_val, indice_val) => tramos_val.find((tramo_val) => tramo_val.tipo_tramo === tipo_val && tramo_val.orden === indice_val + 1)?.tiempo_seg ?? 0);
}

// Simulacro o bloque parcial de la BD al dominio; null si no trae ninguna estación
export function simulacro_desde_bd(fila_val: FilaSimulacro): Simulacro | null
{
    const estaciones_val = tiempos_tramo(fila_val.simulacros_tramos, 'estacion'); // 8 estaciones
    const carrera_val = tiempos_tramo(fila_val.simulacros_tramos, 'carrera'); // 8 km
    const roxzone_val = tiempos_tramo(fila_val.simulacros_tramos, 'roxzone'); // 8 transiciones

    if (!estaciones_val.some((segundos_val) => segundos_val > 0))
    {
        return null;
    }

    return {
        id: fila_val.id,
        fecha: fila_val.fecha,
        categoria: categoria_desde_bd(fila_val.categoria),
        rama: rama_desde_bd(fila_val.rama),
        tiempos_estaciones: estaciones_val,
        splits_carrera: carrera_val,
        tiempos_roxzone: roxzone_val,
        notas: fila_val.notas ?? '',
    };
}

// Simulacros y bloques de la BD al dominio, sin los que no traen estaciones
export function simulacros_desde_bd(filas_val: FilaSimulacro[]): Simulacro[]
{
    return filas_val.map(simulacro_desde_bd).filter((simulacro_val): simulacro_val is Simulacro => simulacro_val !== null);
}

// Simulacro del dominio a los argumentos de crear_simulacro
export function simulacro_a_bd(simulacro_val: Simulacro): ArgumentosSimulacro
{
    return {
        id: simulacro_val.id,
        fecha: simulacro_val.fecha,
        categoria: categoria_a_bd(simulacro_val.categoria),
        rama: simulacro_val.rama === 'Mujeres' ? 'mujeres' : 'hombres',
        notas: simulacro_val.notas.trim(),
        tiempos_estaciones: segundos_bd(simulacro_val.tiempos_estaciones),
        splits_carrera: segundos_bd(simulacro_val.splits_carrera),
        tiempos_roxzone: segundos_bd(simulacro_val.tiempos_roxzone),
    };
}
