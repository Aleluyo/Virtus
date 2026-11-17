// IMPORTACIONES
import { categorias_hyrox, estaciones_hyrox } from '@/datos/estaciones_hyrox'; // Categorías y estaciones en orden
import type { CategoriaHyrox, RamaHyrox, SesionHistorial, Simulacro } from '@/tipos/dominio'; // Tipos de dominio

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

// Bloque HYROX rápido tal como se escribe y se lee en Supabase
export interface FilaBloque
{
    id: string;
    atleta_id: string;
    fecha: string;
    titulo: string;
    tiempo_seg: number;
    pulso_medio: number | null;
    sensaciones: number | null;
}

// FUNCIONES
// Bloque de la BD a la sesión del historial
export function bloque_a_historial(fila_val: FilaBloque): SesionHistorial
{
    return {
        fecha: fila_val.fecha,
        tipo: 'HYROX',
        titulo: fila_val.titulo,
        duracion_min: Math.round(fila_val.tiempo_seg / 60),
        tiempo_seg: fila_val.tiempo_seg,
        pulso: fila_val.pulso_medio ?? 0,
        sensaciones: fila_val.sensaciones ?? 0,
        id_bloque: fila_val.id,
    };
}

// Sesión HYROX del historial a la fila de Supabase; null si no tiene un tiempo válido.
// Pulso y sensaciones fuera de rango se guardan como null, el título se recorta a 80 caracteres.
export function historial_a_bloque(sesion_val: SesionHistorial, id_val: string, atleta_id: string): FilaBloque | null
{
    const tiempo_val = Math.round(sesion_val.tiempo_seg ?? sesion_val.duracion_min * 60); // Segundos del bloque

    if (!(tiempo_val >= 1 && tiempo_val <= 14400))
    {
        return null;
    }

    return {
        id: id_val,
        atleta_id,
        fecha: sesion_val.fecha,
        titulo: (sesion_val.titulo.trim() || 'Bloque HYROX').slice(0, 80),
        tiempo_seg: tiempo_val,
        pulso_medio: sesion_val.pulso && sesion_val.pulso >= 60 && sesion_val.pulso <= 220 ? Math.round(sesion_val.pulso) : null,
        sensaciones: sesion_val.sensaciones >= 1 && sesion_val.sensaciones <= 10 ? Math.round(sesion_val.sensaciones) : null,
    };
}

// Historial con los bloques de la nube: reemplaza los bloques ya subidos (así un bloque borrado en la nube desaparece)
// y conserva todo lo demás, incluidos los bloques pendientes de subir
export function combinar_historial_bloques(local_val: SesionHistorial[], bloques_val: FilaBloque[]): SesionHistorial[]
{
    const pendientes_val = new Set(local_val.filter((sesion_val) => sesion_val.tipo === 'HYROX' && sesion_val.pendiente_nube).map((sesion_val) => sesion_val.id_bloque)); // Ids sin subir
    const conservadas_val = local_val.filter((sesion_val) => !(sesion_val.tipo === 'HYROX' && sesion_val.id_bloque && !sesion_val.pendiente_nube)); // Todo menos lo ya subido

    return [...conservadas_val, ...bloques_val.filter((bloque_val) => !pendientes_val.has(bloque_val.id)).map(bloque_a_historial)].sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha));
}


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
