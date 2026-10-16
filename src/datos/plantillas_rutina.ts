// IMPORTACIONES
import type { DiaPlan, Disciplina, Nivel } from '@/tipos/dominio'; // Tipos del plan semanal

// VARIABLES
// Plan semanal de lunes a domingo por disciplina: [tipo de día, título, detalle]
export const planes_semanales: Record<Disciplina, readonly DiaPlan[]> = {
    Hipertrofia: [
        ['fuerza', 'Upper Body', 'Hipertrofia · 6 ejercicios'],
        ['fuerza', 'Lower Body', 'Hipertrofia · 6 ejercicios'],
        ['descanso', 'Descanso', 'Movilidad 15 min'],
        ['fuerza', 'Upper Body', 'Hipertrofia · 6 ejercicios'],
        ['fuerza', 'Lower Body', 'Hipertrofia · 6 ejercicios'],
        ['running', 'Rodaje suave', '5 km · zona 2'],
        ['descanso', 'Descanso', 'Recuperación'],
    ],
    Running: [
        ['fuerza', 'Fuerza tren inferior', '5 ejercicios'],
        ['running', 'Series', '6 × 800 m'],
        ['running', 'Rodaje', '8 km · zona 2'],
        ['fuerza', 'Upper Body', '5 ejercicios'],
        ['descanso', 'Descanso', 'Recuperación'],
        ['running', 'Tirada larga', '14 km'],
        ['descanso', 'Descanso', 'Movilidad 15 min'],
    ],
    HYROX: [
        ['fuerza', 'Fuerza + estaciones', '6 ejercicios'],
        ['running', 'Carrera a ritmo', '6 km'],
        ['hyrox', 'Estaciones', 'Trineo, remo y wall balls'],
        ['fuerza', 'Upper Body', '6 ejercicios'],
        ['hyrox', 'Compromised run', '4 × (1 km + estación)'],
        ['hyrox', 'Simulacro parcial', '4 estaciones'],
        ['descanso', 'Descanso', 'Recuperación'],
    ],
};

// Multiplicador de cargas por nivel
export const factores_nivel: Record<Nivel, number> = {
    Principiante: 0.62,
    Intermedio: 1,
    Avanzado: 1.3,
};

// Ejercicios de tren superior: [nombre, series, reps, peso base en kg]
export const ejercicios_superior = [
    ['Press banca inclinado', 4, 8, 72.5],
    ['Remo con barra', 4, 10, 60],
    ['Press militar', 3, 10, 40],
    ['Dominadas lastradas', 3, 8, 5],
    ['Curl con barra', 3, 12, 27.5],
    ['Extensión de tríceps en polea', 3, 12, 25],
] as const;

// Ejercicios de tren inferior: [nombre, series, reps, peso base en kg]
export const ejercicios_inferior = [
    ['Sentadilla trasera', 4, 6, 100],
    ['Peso muerto rumano', 4, 8, 90],
    ['Prensa de pierna 45°', 3, 12, 180],
    ['Zancadas con mancuerna', 3, 10, 20],
    ['Curl femoral', 3, 12, 40],
    ['Elevación de talones', 4, 15, 60],
] as const;

// Encabezado del split de cada plantilla
export const encabezados_split: Record<string, string> = {
    'Upper Body': 'UPPER — Pecho · Espalda · Hombro · Brazos',
    'Lower Body': 'LOWER — Cuádriceps · Isquios · Glúteo · Pantorrilla',
};

// Opciones del onboarding y del perfil
export const disciplinas: readonly Disciplina[] = ['Hipertrofia', 'Running', 'HYROX'];
export const niveles: readonly Nivel[] = ['Principiante', 'Intermedio', 'Avanzado'];
export const objetivos = ['Volumen', 'Definición', 'Resistencia'] as const;
export const especialidades = ['Fuerza', 'Running', 'HYROX'] as const;

// Notas posibles en los ejercicios de los datos de demostración
export const notas_demo = ['Cansancio', 'Molestia en el hombro', 'Dormí poco', 'Poco tiempo', 'Calor en el gimnasio'];
