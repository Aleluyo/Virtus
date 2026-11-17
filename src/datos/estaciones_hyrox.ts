// IMPORTACIONES
import type { CategoriaHyrox } from '@/tipos/dominio'; // Categorías de carrera

// TIPOS
export interface EstacionHyrox
{
    numero: number;
    nombre: string;
    detalle: string;
    unidad: 'erg' | 'sled' | 'body' | 'carry';
    critica?: boolean;
    metros_erg?: number;
    carga_kg?: number;
}

// VARIABLES
// Las 8 estaciones en orden de carrera (ST_DEF de legacy)
export const estaciones_hyrox: readonly EstacionHyrox[] = [
    { numero: 1, nombre: 'SkiErg 1000m', detalle: 'Ski ergómetro', unidad: 'erg', critica: true, metros_erg: 1000 },
    { numero: 2, nombre: 'Sled Push 50m', detalle: '160 kg', unidad: 'sled', critica: true, carga_kg: 160 },
    { numero: 3, nombre: 'Sled Pull 50m', detalle: '160 kg', unidad: 'sled', carga_kg: 160 },
    { numero: 4, nombre: 'Burpee Broad Jumps 80m', detalle: 'Sin peso', unidad: 'body', critica: true },
    { numero: 5, nombre: 'Remo 1000m', detalle: 'Remo ergómetro', unidad: 'erg', metros_erg: 1000 },
    { numero: 6, nombre: 'Farmers Carry 200m', detalle: '24 kg c/u', unidad: 'carry' },
    { numero: 7, nombre: 'Sandbag Lunges 100m', detalle: '15 kg', unidad: 'carry' },
    { numero: 8, nombre: 'Wall Balls 100 reps', detalle: '6 kg', unidad: 'body' },
];

export const categorias_hyrox: readonly CategoriaHyrox[] = ['Open', 'Pro', 'Doubles', 'Relay'];

// Simulacros de ejemplo del dashboard legacy, del más reciente al más antiguo.
// En legacy tenían fechas fijas; aquí se fechan cada 14 días hacia atrás desde hace 3 días.
export const simulacros_semilla = [
    { tiempos_estaciones: [268, 135, 142, 225, 275, 88, 192, 290], splits_carrera: [248, 252, 255, 260, 256, 254, 258, 262], tiempos_roxzone: [32, 28, 35, 30, 34, 29, 31, 33], notas: '' },
    { tiempos_estaciones: [280, 151, 138, 213, 268, 82, 185, 285], splits_carrera: [244, 250, 248, 255, 252, 250, 254, 258], tiempos_roxzone: [30, 27, 32, 29, 31, 28, 30, 31], notas: 'PR personal' },
    { tiempos_estaciones: [285, 148, 144, 230, 272, 90, 195, 295], splits_carrera: [252, 256, 258, 264, 260, 257, 262, 266], tiempos_roxzone: [34, 30, 36, 32, 35, 30, 33, 34], notas: '' },
    { tiempos_estaciones: [292, 155, 150, 238, 280, 95, 200, 300], splits_carrera: [256, 260, 262, 268, 264, 261, 265, 270], tiempos_roxzone: [35, 31, 37, 33, 36, 31, 34, 35], notas: '' },
    { tiempos_estaciones: [300, 160, 155, 245, 288, 98, 208, 308], splits_carrera: [260, 264, 266, 272, 268, 265, 270, 274], tiempos_roxzone: [38, 33, 40, 35, 38, 33, 36, 38], notas: 'Primer simulacro' },
];
