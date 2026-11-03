// IMPORTACIONES
import type { TipoCarrera } from '@/tipos/dominio'; // Tipos de carrera

// VARIABLES
// Límites de captura: permiten ultradistancias y carreras de más de 24 horas
export const km_maximos = 1000;
export const horas_maximas = 99;
export const ritmo_minimo_seg = 120;

export const tipos_carrera: readonly TipoCarrera[] = ['Rodaje', 'Series', 'Tempo', 'Tirada larga', 'Competencia', 'Libre'];

// Distancias de competencia: [km, nombre]
export const distancias_carrera = [
    [5, '5 km'],
    [10, '10 km'],
    [21.0975, 'Media maratón'],
    [42.195, 'Maratón'],
] as const;

// Periodos del filtro de la bitácora: [clave, texto]
export const periodos_bitacora = [
    ['todo', 'Todo'],
    ['semana', 'Esta semana'],
    ['mes', 'Este mes'],
    ['30', 'Últimos 30 días'],
    ['90', 'Últimos 3 meses'],
    ['anio', 'Este año'],
] as const;

// Días completos de la semana para el análisis de constancia
export const nombres_dias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

// Colores del donut de kilómetros por tipo
export const colores_dona = ['#CCFF00', '#4D9FFF', '#A3A3A3', '#F5F5F5', '#6B6B6B', '#A8D400'];
