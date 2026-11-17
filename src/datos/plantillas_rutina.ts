// IMPORTACIONES
import type { DiaEntrenamiento, DiaPlan, Disciplina, EjercicioDia, Nivel, SplitVirtus } from '@/tipos/dominio'; // Tipos del plan semanal y del catálogo de splits

// VARIABLES
// Plan semanal de lunes a domingo por disciplina: [tipo de día, título, detalle]
export const planes_semanales: Record<Disciplina, readonly DiaPlan[]> = {
    Hipertrofia: [
        ['fuerza', 'Upper Body', 'Hipertrofia · 6 ejercicios'],
        ['fuerza', 'Lower Body', 'Hipertrofia · 6 ejercicios'],
        ['descanso', 'Descanso', 'Movilidad 15 min'],
        ['fuerza', 'Upper Body', 'Hipertrofia · 6 ejercicios'],
        ['fuerza', 'Lower Body', 'Hipertrofia · 6 ejercicios'],
        ['descanso', 'Descanso activo', 'Movilidad o cardio ligero'],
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

// Ejercicio de un día del catálogo. Descanso: 180 s si el rango llega a 5 reps o menos, 120 s en compuestos y
// 60 s en aislamiento. Si el ejercicio ya está en Upper o Lower se reutiliza su peso base; los nuevos empiezan
// en 0 kg para que el atleta capture su peso real (desde la segunda vez se usa su "última vez").
function ej(nombre_val: string, series_val: number, reps_val: string, musculo_val: string, compuesto_val: boolean): EjercicioDia
{
    const tope_val = Number(reps_val.split('–').pop()); // Repeticiones máximas del rango
    const base_val = [...ejercicios_superior, ...ejercicios_inferior].find(([nombre_item]) => nombre_item === nombre_val); // Ejercicio ya existente

    return {
        nombre: nombre_val,
        series: series_val,
        reps: reps_val,
        musculo: musculo_val,
        descanso_seg: tope_val <= 5 ? 180 : compuesto_val ? 120 : 60,
        peso: base_val ? base_val[3] : 0,
    };
}

// Día de entrenamiento; sin músculos explícitos se toman los de sus ejercicios, en orden
function dia(nombre_val: string, ejercicios_val: EjercicioDia[], musculos_val?: string[]): DiaEntrenamiento
{
    return { nombre: nombre_val, musculos: musculos_val ?? [...new Set(ejercicios_val.map((ejercicio_val) => ejercicio_val.musculo))], ejercicios: ejercicios_val };
}

// Upper Body y Lower Body tal como estaban: mismos ejercicios, series, reps y pesos
const musculos_upper: Record<string, [string, boolean]> = {
    'Press banca inclinado': ['Pecho', true], 'Remo con barra': ['Espalda', true], 'Press militar': ['Hombro', true],
    'Dominadas lastradas': ['Espalda', true], 'Curl con barra': ['Bíceps', false], 'Extensión de tríceps en polea': ['Tríceps', false],
}; // Músculo y si es compuesto
const musculos_lower: Record<string, [string, boolean]> = {
    'Sentadilla trasera': ['Cuádriceps', true], 'Peso muerto rumano': ['Isquios', true], 'Prensa de pierna 45°': ['Cuádriceps', true],
    'Zancadas con mancuerna': ['Glúteo', true], 'Curl femoral': ['Isquios', false], 'Elevación de talones': ['Pantorrilla', false],
}; // Músculo y si es compuesto

// Nombres del catálogo que ya existían en la app con otro nombre (se reutilizan para no partir historial ni récords):
// Sentadilla con barra → Sentadilla trasera · Press inclinado con barra → Press banca inclinado · Prensa de piernas →
// Prensa de pierna 45° · Desplantes con mancuernas → Zancadas con mancuerna · Elevación de pantorrillas de pie →
// Elevación de talones · Press militar con barra → Press militar · Jalón al pecho agarre cerrado → Jalón agarre cerrado
export const dias_entrenamiento: readonly DiaEntrenamiento[] = [
    dia('Upper Body', ejercicios_superior.map(([nombre_val, series_val, reps_val]) => ej(nombre_val, series_val, String(reps_val), ...musculos_upper[nombre_val])), ['Pecho', 'Espalda', 'Hombro', 'Brazos']),
    dia('Lower Body', ejercicios_inferior.map(([nombre_val, series_val, reps_val]) => ej(nombre_val, series_val, String(reps_val), ...musculos_lower[nombre_val])), ['Cuádriceps', 'Isquios', 'Glúteo', 'Pantorrilla']),

    // 1) Full Body
    dia('Full Body A', [
        ej('Sentadilla trasera', 3, '6–8', 'Cuádriceps', true), ej('Press de banca', 3, '6–8', 'Pecho', true), ej('Remo con barra', 3, '8–10', 'Espalda', true),
        ej('Press militar con mancuernas', 3, '8–10', 'Hombro', true), ej('Curl femoral', 3, '10–12', 'Isquios', false), ej('Curl con barra', 2, '10–12', 'Bíceps', false),
    ]),
    dia('Full Body B', [
        ej('Peso muerto rumano', 3, '8–10', 'Isquios', true), ej('Press inclinado con mancuernas', 3, '8–10', 'Pecho', true), ej('Jalón al pecho', 3, '8–12', 'Espalda', true),
        ej('Zancadas con mancuerna', 3, '10–12', 'Glúteo', true), ej('Elevaciones laterales', 3, '12–15', 'Hombro', false), ej('Extensión de tríceps en polea', 2, '10–12', 'Tríceps', false),
    ]),
    dia('Full Body C', [
        ej('Prensa de pierna 45°', 3, '10–12', 'Cuádriceps', true), ej('Fondos en paralelas', 3, '8–12', 'Pecho', true), ej('Remo con mancuerna a una mano', 3, '8–12', 'Espalda', true),
        ej('Hip thrust', 3, '8–12', 'Glúteo', true), ej('Face pull', 3, '12–15', 'Hombro', false), ej('Elevación de talones', 3, '12–15', 'Pantorrilla', false),
    ]),

    // 2) Push/Pull/Legs (también en el híbrido y en PPL de 6 días)
    dia('Push', [
        ej('Press de banca', 4, '6–8', 'Pecho', true), ej('Press inclinado con mancuernas', 3, '8–10', 'Pecho', true), ej('Press militar con mancuernas', 3, '8–10', 'Hombro', true),
        ej('Elevaciones laterales', 3, '12–15', 'Hombro', false), ej('Cruces en polea', 3, '12–15', 'Pecho', false), ej('Extensión de tríceps en polea', 3, '10–12', 'Tríceps', false),
    ]),
    dia('Pull', [
        ej('Jalón al pecho', 4, '8–10', 'Espalda', true), ej('Remo con barra', 3, '8–10', 'Espalda', true), ej('Remo sentado en polea', 3, '10–12', 'Espalda', true),
        ej('Face pull', 3, '12–15', 'Hombro', false), ej('Curl con barra', 3, '8–12', 'Bíceps', false), ej('Curl martillo', 3, '10–12', 'Bíceps', false),
    ]),
    dia('Legs', [
        ej('Sentadilla trasera', 4, '6–8', 'Cuádriceps', true), ej('Peso muerto rumano', 3, '8–10', 'Isquios', true), ej('Prensa de pierna 45°', 3, '10–12', 'Cuádriceps', true),
        ej('Curl femoral', 3, '10–12', 'Isquios', false), ej('Extensión de cuádriceps', 3, '12–15', 'Cuádriceps', false), ej('Elevación de talones', 4, '12–15', 'Pantorrilla', false),
    ]),

    // 3) Clásico 3 días
    dia('Pecho y Tríceps', [
        ej('Press de banca', 4, '6–8', 'Pecho', true), ej('Press inclinado con mancuernas', 3, '8–10', 'Pecho', true), ej('Aperturas con mancuernas', 3, '10–12', 'Pecho', false),
        ej('Fondos en paralelas', 3, '8–12', 'Tríceps', true), ej('Press francés', 3, '8–10', 'Tríceps', false), ej('Extensión de tríceps en polea', 3, '10–12', 'Tríceps', false),
    ]),
    dia('Espalda y Bíceps', [
        ej('Jalón al pecho', 4, '8–10', 'Espalda', true), ej('Remo con barra', 3, '8–10', 'Espalda', true), ej('Remo con mancuerna a una mano', 3, '10–12', 'Espalda', true),
        ej('Face pull', 3, '12–15', 'Hombro', false), ej('Curl con barra', 3, '8–10', 'Bíceps', false), ej('Curl martillo', 3, '10–12', 'Bíceps', false),
    ]),
    dia('Pierna y Hombro', [
        ej('Sentadilla trasera', 4, '6–8', 'Cuádriceps', true), ej('Prensa de pierna 45°', 3, '10–12', 'Cuádriceps', true), ej('Peso muerto rumano', 3, '8–10', 'Isquios', true),
        ej('Curl femoral', 3, '10–12', 'Isquios', false), ej('Press militar con mancuernas', 3, '8–10', 'Hombro', true), ej('Elevaciones laterales', 3, '12–15', 'Hombro', false),
        ej('Elevación de talones', 3, '12–15', 'Pantorrilla', false),
    ]),

    // 4) PHUL
    dia('Upper Fuerza', [
        ej('Press de banca', 4, '3–5', 'Pecho', true), ej('Remo con barra', 4, '3–5', 'Espalda', true), ej('Press inclinado con mancuernas', 3, '6–10', 'Pecho', true),
        ej('Jalón al pecho', 3, '6–10', 'Espalda', true), ej('Press militar', 3, '5–8', 'Hombro', true), ej('Curl con barra', 3, '6–10', 'Bíceps', false),
        ej('Press francés', 3, '6–10', 'Tríceps', false),
    ]),
    dia('Lower Fuerza', [
        ej('Sentadilla trasera', 4, '3–5', 'Cuádriceps', true), ej('Peso muerto', 4, '3–5', 'Isquios', true), ej('Prensa de pierna 45°', 4, '10–15', 'Cuádriceps', true),
        ej('Curl femoral', 3, '6–10', 'Isquios', false), ej('Elevación de talones', 4, '6–10', 'Pantorrilla', false),
    ]),
    dia('Upper Hipertrofia', [
        ej('Press banca inclinado', 4, '8–12', 'Pecho', true), ej('Aperturas con mancuernas', 3, '8–12', 'Pecho', false), ej('Remo sentado en polea', 4, '8–12', 'Espalda', true),
        ej('Remo con mancuerna a una mano', 3, '8–12', 'Espalda', true), ej('Elevaciones laterales', 3, '8–12', 'Hombro', false), ej('Curl inclinado con mancuernas', 3, '8–12', 'Bíceps', false),
        ej('Extensión de tríceps en polea', 3, '8–12', 'Tríceps', false),
    ]),
    dia('Lower Hipertrofia', [
        ej('Sentadilla frontal', 4, '8–12', 'Cuádriceps', true), ej('Zancadas con barra', 3, '8–12', 'Glúteo', true), ej('Extensión de cuádriceps', 3, '10–15', 'Cuádriceps', false),
        ej('Curl femoral', 3, '10–15', 'Isquios', false), ej('Elevación de talones sentado', 4, '8–12', 'Pantorrilla', false), ej('Elevación de talones en prensa', 3, '8–12', 'Pantorrilla', false),
    ]),

    // 5) Bro Split
    dia('Pecho', [
        ej('Press de banca', 4, '6–8', 'Pecho', true), ej('Press inclinado con mancuernas', 3, '8–10', 'Pecho', true), ej('Fondos en paralelas', 3, '8–12', 'Pecho', true),
        ej('Aperturas con mancuernas', 3, '10–12', 'Pecho', false), ej('Cruces en polea', 3, '12–15', 'Pecho', false),
    ]),
    dia('Espalda', [
        ej('Dominadas', 4, '6–10', 'Espalda', true), ej('Remo con barra', 3, '8–10', 'Espalda', true), ej('Jalón agarre cerrado', 3, '10–12', 'Espalda', true),
        ej('Remo con mancuerna a una mano', 3, '10–12', 'Espalda', true), ej('Pullover en polea', 3, '12–15', 'Espalda', false),
    ]),
    dia('Hombro', [
        ej('Press militar', 4, '6–8', 'Hombro', true), ej('Press Arnold', 3, '8–10', 'Hombro', true), ej('Elevaciones laterales', 4, '12–15', 'Hombro', false),
        ej('Pájaros (elevaciones posteriores)', 3, '12–15', 'Hombro', false), ej('Encogimientos con mancuernas', 3, '10–12', 'Espalda', false),
    ]),
    dia('Pierna', [
        ej('Sentadilla trasera', 4, '6–8', 'Cuádriceps', true), ej('Prensa de pierna 45°', 3, '10–12', 'Cuádriceps', true), ej('Peso muerto rumano', 3, '8–10', 'Isquios', true),
        ej('Extensión de cuádriceps', 3, '12–15', 'Cuádriceps', false), ej('Curl femoral', 3, '10–12', 'Isquios', false), ej('Elevación de talones', 4, '12–15', 'Pantorrilla', false),
    ]),
    dia('Brazos', [
        ej('Curl con barra', 3, '8–10', 'Bíceps', false), ej('Press francés', 3, '8–10', 'Tríceps', false), ej('Curl martillo', 3, '10–12', 'Bíceps', false),
        ej('Extensión de tríceps en polea', 3, '10–12', 'Tríceps', false), ej('Curl predicador', 3, '10–12', 'Bíceps', false), ej('Extensión de tríceps sobre la cabeza', 3, '10–12', 'Tríceps', false),
    ]),

    // 8) Arnold Split
    dia('Pecho y Espalda', [
        ej('Press de banca', 4, '6–8', 'Pecho', true), ej('Dominadas', 4, '6–10', 'Espalda', true), ej('Press inclinado con mancuernas', 3, '8–10', 'Pecho', true),
        ej('Remo con barra', 3, '8–10', 'Espalda', true), ej('Aperturas con mancuernas', 3, '10–12', 'Pecho', false), ej('Pullover con mancuerna', 3, '10–12', 'Espalda', false),
    ]),
    dia('Hombro y Brazos', [
        ej('Press militar', 4, '6–8', 'Hombro', true), ej('Elevaciones laterales', 3, '12–15', 'Hombro', false), ej('Pájaros (elevaciones posteriores)', 3, '12–15', 'Hombro', false),
        ej('Curl con barra', 3, '8–10', 'Bíceps', false), ej('Press francés', 3, '8–10', 'Tríceps', false), ej('Curl inclinado con mancuernas', 3, '10–12', 'Bíceps', false),
        ej('Extensión de tríceps en polea', 3, '10–12', 'Tríceps', false),
    ]),
    dia('Pierna y Abdomen', [
        ej('Sentadilla trasera', 4, '6–8', 'Cuádriceps', true), ej('Zancadas con mancuerna', 3, '10–12', 'Glúteo', true), ej('Peso muerto rumano', 3, '8–10', 'Isquios', true),
        ej('Curl femoral', 3, '10–12', 'Isquios', false), ej('Extensión de cuádriceps', 3, '12–15', 'Cuádriceps', false), ej('Elevación de talones', 4, '12–15', 'Pantorrilla', false),
        ej('Crunch en polea', 3, '12–15', 'Core', false),
    ]),
];

// Split de la plantilla cuando el atleta aún no elige uno (el plan que todos tenían)
export const split_por_defecto = 'upper_lower';

// Catálogo de splits: la semana de lunes a domingo apunta a los días de dias_entrenamiento (null = descanso)
export const splits_virtus: readonly SplitVirtus[] = [
    { id: 'full_body', nombre: 'Full Body', descripcion: 'Todo el cuerpo en cada sesión. Ideal para empezar.', nivel: 'Principiante', dias_semana: 3, frecuencia: 'Cada músculo 3 veces por semana', semana: ['Full Body A', null, 'Full Body B', null, 'Full Body C', null, null] },
    { id: 'ppl_3', nombre: 'Push/Pull/Legs (3 días)', descripcion: 'Empuje, jalón y pierna en días separados.', nivel: 'Principiante-Intermedio', dias_semana: 3, frecuencia: 'Cada músculo 1 vez por semana', semana: ['Push', null, 'Pull', null, 'Legs', null, null] },
    { id: 'clasico_3', nombre: 'Clásico 3 días', descripcion: 'Pecho con tríceps, espalda con bíceps y pierna con hombro.', nivel: 'Principiante-Intermedio', dias_semana: 3, frecuencia: 'Cada músculo 1 vez por semana', semana: ['Pecho y Tríceps', null, 'Espalda y Bíceps', null, 'Pierna y Hombro', null, null] },
    { id: 'upper_lower', nombre: 'Upper/Lower', descripcion: 'Torso y pierna en días alternos.', nivel: 'Intermedio', dias_semana: 4, frecuencia: 'Cada músculo 2 veces por semana', semana: ['Upper Body', 'Lower Body', null, 'Upper Body', 'Lower Body', null, null] },
    { id: 'phul', nombre: 'PHUL', descripcion: 'Dos días de fuerza (pocas repeticiones, más peso) y dos de hipertrofia.', nivel: 'Intermedio-Avanzado', dias_semana: 4, frecuencia: 'Cada músculo 2 veces por semana', semana: ['Upper Fuerza', 'Lower Fuerza', null, 'Upper Hipertrofia', 'Lower Hipertrofia', null, null] },
    { id: 'bro_split', nombre: 'Bro Split', descripcion: 'Un grupo muscular por día (rutina Weider).', nivel: 'Intermedio', dias_semana: 5, frecuencia: 'Cada músculo 1 vez por semana', semana: ['Pecho', 'Espalda', 'Hombro', 'Pierna', 'Brazos', null, null] },
    { id: 'upper_lower_ppl', nombre: 'Upper/Lower + PPL (híbrido)', descripcion: 'Upper/Lower al inicio de la semana y Push/Pull/Legs al final.', nivel: 'Intermedio', dias_semana: 5, frecuencia: 'Cada músculo 2 veces por semana', semana: ['Upper Body', 'Lower Body', null, 'Push', 'Pull', 'Legs', null] },
    { id: 'ppl_6', nombre: 'Push/Pull/Legs (6 días)', descripcion: 'El ciclo Push/Pull/Legs dos veces por semana.', nivel: 'Intermedio', dias_semana: 6, frecuencia: 'Cada músculo 2 veces por semana', semana: ['Push', 'Pull', 'Legs', 'Push', 'Pull', 'Legs', null] },
    { id: 'arnold', nombre: 'Arnold Split', descripcion: 'Pecho-Espalda, Hombro-Brazos y Pierna, dos veces por semana.', nivel: 'Avanzado', dias_semana: 6, frecuencia: 'Cada músculo 2 veces por semana', semana: ['Pecho y Espalda', 'Hombro y Brazos', 'Pierna y Abdomen', 'Pecho y Espalda', 'Hombro y Brazos', 'Pierna y Abdomen', null] },
];

// Grupos musculares que se pueden marcar al crear un split
export const grupos_musculares = ['Pecho', 'Espalda', 'Hombro', 'Bíceps', 'Tríceps', 'Cuádriceps', 'Isquios', 'Glúteo', 'Pantorrilla', 'Core'] as const;

// Grupos musculares que se pueden marcar en cada tipo de split del plan personalizado (Core sirve para todos).
// También deciden qué ejercicios ofrece el catálogo al armar una variante de ese tipo.
export const grupos_por_tipo: Record<string, readonly string[]> = {
    'Upper Body': ['Pecho', 'Espalda', 'Hombro', 'Bíceps', 'Tríceps', 'Core'],
    'Lower Body': ['Cuádriceps', 'Isquios', 'Glúteo', 'Pantorrilla', 'Core'],
    'Full Body': grupos_musculares,
    'Push': ['Pecho', 'Hombro', 'Tríceps', 'Core'],
    'Pull': ['Espalda', 'Bíceps', 'Hombro', 'Core'],
    'Legs': ['Cuádriceps', 'Isquios', 'Glúteo', 'Pantorrilla', 'Core'],
    'Pecho': ['Pecho', 'Hombro', 'Tríceps', 'Core'],
    'Espalda': ['Espalda', 'Bíceps', 'Hombro', 'Core'],
    'Hombro': ['Hombro', 'Espalda', 'Core'],
    'Brazos': ['Bíceps', 'Tríceps', 'Core'],
    'Pierna': ['Cuádriceps', 'Isquios', 'Glúteo', 'Pantorrilla', 'Core'],
};

// Grupos musculares marcados de inicio en una variante nueva de cada tipo
export const grupos_split_propio: Record<string, readonly string[]> = {
    'Upper Body': ['Pecho', 'Espalda', 'Hombro', 'Bíceps', 'Tríceps'],
    'Lower Body': ['Cuádriceps', 'Isquios', 'Glúteo', 'Pantorrilla'],
    'Full Body': ['Pecho', 'Espalda', 'Hombro', 'Cuádriceps', 'Isquios', 'Glúteo'],
    'Push': ['Pecho', 'Hombro', 'Tríceps'],
    'Pull': ['Espalda', 'Bíceps'],
    'Legs': ['Cuádriceps', 'Isquios', 'Glúteo', 'Pantorrilla'],
    'Pecho': ['Pecho'],
    'Espalda': ['Espalda'],
    'Hombro': ['Hombro'],
    'Brazos': ['Bíceps', 'Tríceps'],
    'Pierna': ['Cuádriceps', 'Isquios', 'Glúteo', 'Pantorrilla'],
};

// Título de la sesión que guarda una marca registrada a mano en Récords
export const titulo_marca = 'Marca personal';

// Opciones del onboarding y del perfil
export const disciplinas: readonly Disciplina[] = ['Hipertrofia', 'Running', 'HYROX'];
export const niveles: readonly Nivel[] = ['Principiante', 'Intermedio', 'Avanzado'];
export const objetivos = ['Volumen', 'Definición', 'Resistencia'] as const;
export const especialidades = ['Fuerza', 'Running', 'HYROX'] as const;

// Notas posibles en los ejercicios de los datos de demostración
export const notas_demo = ['Cansancio', 'Molestia en el hombro', 'Dormí poco', 'Poco tiempo', 'Calor en el gimnasio'];
