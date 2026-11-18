// IMPORTACIONES
import type { CategoriaHyrox, RamaHyrox } from '@/tipos/dominio'; // Categorías y ramas de carrera

// TIPOS
export interface EstacionHyrox
{
    numero: number;
    nombre: string;
    detalle: string;
    catalogo: string; // Nombre del ejercicio en el catálogo de Supabase (videos de técnica)
    unidad: 'erg' | 'sled' | 'body' | 'carry';
    critica?: boolean;
    metros_erg?: number;
    carga?: keyof CargasHyrox; // Peso que usa, según la categoría y la rama
    sled?: boolean; // Suma al volumen de sleds
}

// Pesos oficiales de las estaciones con carga, en kg (farmers: cada mancuerna)
export interface CargasHyrox
{
    sled_push: number;
    sled_pull: number;
    farmers: number;
    sandbag: number;
    wall_ball: number;
}

// VARIABLES
// Las 8 estaciones en orden de carrera (ST_DEF de legacy)
export const estaciones_hyrox: readonly EstacionHyrox[] = [
    { numero: 1, nombre: 'SkiErg 1000m', detalle: 'Ski ergómetro', catalogo: 'SkiErg', unidad: 'erg', critica: true, metros_erg: 1000 },
    { numero: 2, nombre: 'Sled Push 50m', detalle: '152 kg', catalogo: 'Sled push', unidad: 'sled', critica: true, carga: 'sled_push', sled: true },
    { numero: 3, nombre: 'Sled Pull 50m', detalle: '103 kg', catalogo: 'Sled pull', unidad: 'sled', carga: 'sled_pull', sled: true },
    { numero: 4, nombre: 'Burpee Broad Jumps 80m', detalle: 'Sin peso', catalogo: 'Burpee broad jump', unidad: 'body', critica: true },
    { numero: 5, nombre: 'Remo 1000m', detalle: 'Remo ergómetro', catalogo: 'Remo ergómetro', unidad: 'erg', metros_erg: 1000 },
    { numero: 6, nombre: 'Farmers Carry 200m', detalle: '2 × 24 kg', catalogo: 'Farmers carry', unidad: 'carry', carga: 'farmers' },
    { numero: 7, nombre: 'Sandbag Lunges 100m', detalle: '20 kg', catalogo: 'Sandbag lunges', unidad: 'carry', carga: 'sandbag' },
    { numero: 8, nombre: 'Wall Balls 100 reps', detalle: '6 kg', catalogo: 'Wall balls', unidad: 'body', carga: 'wall_ball' },
];

export const categorias_hyrox: readonly CategoriaHyrox[] = ['Open', 'Pro', 'Doubles', 'Relay'];

export const ramas_hyrox: readonly RamaHyrox[] = ['Hombres', 'Mujeres'];

// Pesos oficiales de la temporada 2025/26. Doubles y Relay compiten con los pesos de Open.
// Verificar contra el rulebook oficial de HYROX al cambiar de temporada.
export const cargas_hyrox: Record<'Open' | 'Pro', Record<RamaHyrox, CargasHyrox>> = {
    Open: {
        Hombres: { sled_push: 152, sled_pull: 103, farmers: 24, sandbag: 20, wall_ball: 6 },
        Mujeres: { sled_push: 102, sled_pull: 78, farmers: 16, sandbag: 10, wall_ball: 4 },
    },
    Pro: {
        Hombres: { sled_push: 202, sled_pull: 153, farmers: 32, sandbag: 30, wall_ball: 9 },
        Mujeres: { sled_push: 152, sled_pull: 103, farmers: 24, sandbag: 20, wall_ball: 6 },
    },
};

// Simulacros de ejemplo del dashboard legacy, del más reciente al más antiguo.
// En legacy tenían fechas fijas; aquí se fechan cada 14 días hacia atrás desde hace 3 días.
export const simulacros_semilla = [
    { tiempos_estaciones: [268, 135, 142, 225, 275, 88, 192, 290], splits_carrera: [248, 252, 255, 260, 256, 254, 258, 262], tiempos_roxzone: [32, 28, 35, 30, 34, 29, 31, 33], notas: '' },
    { tiempos_estaciones: [280, 151, 138, 213, 268, 82, 185, 285], splits_carrera: [244, 250, 248, 255, 252, 250, 254, 258], tiempos_roxzone: [30, 27, 32, 29, 31, 28, 30, 31], notas: 'PR personal' },
    { tiempos_estaciones: [285, 148, 144, 230, 272, 90, 195, 295], splits_carrera: [252, 256, 258, 264, 260, 257, 262, 266], tiempos_roxzone: [34, 30, 36, 32, 35, 30, 33, 34], notas: '' },
    { tiempos_estaciones: [292, 155, 150, 238, 280, 95, 200, 300], splits_carrera: [256, 260, 262, 268, 264, 261, 265, 270], tiempos_roxzone: [35, 31, 37, 33, 36, 31, 34, 35], notas: '' },
    { tiempos_estaciones: [300, 160, 155, 245, 288, 98, 208, 308], splits_carrera: [260, 264, 266, 272, 268, 265, 270, 274], tiempos_roxzone: [38, 33, 40, 35, 38, 33, 36, 38], notas: 'Primer simulacro' },
];
