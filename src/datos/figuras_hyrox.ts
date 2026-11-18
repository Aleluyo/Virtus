// TIPOS
// Ángulos en grados respecto al segmento padre. 0 = colgando hacia abajo; negativo = hacia delante (la figura mira a la derecha).
// Rodilla positiva dobla la espinilla hacia atrás; codo negativo dobla el antebrazo hacia delante; torso positivo inclina hacia delante.
export type Extremidad = readonly [number, number]; // [hombro o cadera, codo o rodilla]

export interface PoseFigura
{
    x: number; // Cadera en el lienzo de 200 × 200
    y: number;
    torso: number;
    brazo_a: Extremidad; // Lado cercano
    brazo_b: Extremidad; // Lado lejano
    pierna_a: Extremidad;
    pierna_b: Extremidad;
}

export type Musculo = 'muslo' | 'pantorrilla' | 'brazo' | 'antebrazo' | 'torso';

export type EscenaFigura = 'carrera' | 'skierg' | 'sled_push' | 'sled_pull' | 'burpee' | 'remo' | 'farmers' | 'sandbag' | 'wall_balls';

export interface FiguraHyrox
{
    duracion: number; // Segundos por ciclo
    poses: readonly PoseFigura[]; // La última vuelve a la primera para un ciclo continuo
    musculos: readonly Musculo[]; // Segmentos resaltados en lima
    avance?: boolean; // El suelo se desplaza (estaciones con recorrido)
}

// VARIABLES
// Medidas de los segmentos
export const medidas_figura = { torso: 46, brazo: 24, antebrazo: 22, muslo: 30, espinilla: 30, cabeza: 8 };

// Atajos de poses repetidas
const de_pie = { torso: 0, brazo_a: [4, -10], brazo_b: [-4, -10], pierna_a: [0, 0], pierna_b: [0, 0] } as const;
const sentadilla = { torso: 34, pierna_a: [-80, 108], pierna_b: [-76, 104] } as const;

// Carrera: apoyo, impulso de rodilla, apoyo con la otra pierna
const carrera_1: PoseFigura = { x: 96, y: 106, torso: 10, brazo_a: [42, -95], brazo_b: [-48, -95], pierna_a: [-38, 22], pierna_b: [28, 95] };
const carrera_2: PoseFigura = { x: 96, y: 102, torso: 10, brazo_a: [0, -95], brazo_b: [0, -95], pierna_a: [6, 18], pierna_b: [-34, 112] };
const carrera_3: PoseFigura = { x: 96, y: 106, torso: 10, brazo_a: [-48, -95], brazo_b: [42, -95], pierna_a: [28, 95], pierna_b: [-38, 22] };
const carrera_4: PoseFigura = { x: 96, y: 102, torso: 10, brazo_a: [0, -95], brazo_b: [0, -95], pierna_a: [-34, 112], pierna_b: [6, 18] };

// Una figura por estación, más la de carrera / Roxzone
export const figuras_hyrox: Record<EscenaFigura, FiguraHyrox> = {
    carrera: {
        duracion: 0.9,
        poses: [carrera_1, carrera_2, carrera_3, carrera_4, carrera_1],
        musculos: ['muslo', 'pantorrilla', 'torso'],
        avance: true,
    },
    skierg: {
        duracion: 1.8,
        poses: [
            { x: 92, y: 107, torso: 4, brazo_a: [-168, -8], brazo_b: [-162, -8], pierna_a: [-4, 6], pierna_b: [-4, 6] },
            { x: 86, y: 116, torso: 46, brazo_a: [-28, -14], brazo_b: [-34, -14], pierna_a: [-36, 56], pierna_b: [-32, 52] },
            { x: 92, y: 107, torso: 4, brazo_a: [-168, -8], brazo_b: [-162, -8], pierna_a: [-4, 6], pierna_b: [-4, 6] },
        ],
        musculos: ['brazo', 'antebrazo', 'torso'],
    },
    sled_push: {
        duracion: 1.3,
        poses: [
            { x: 66, y: 114, torso: 62, brazo_a: [-150, 4], brazo_b: [-154, 4], pierna_a: [-55, 75], pierna_b: [12, 22] },
            { x: 66, y: 114, torso: 62, brazo_a: [-150, 4], brazo_b: [-154, 4], pierna_a: [12, 22], pierna_b: [-55, 75] },
            { x: 66, y: 114, torso: 62, brazo_a: [-150, 4], brazo_b: [-154, 4], pierna_a: [-55, 75], pierna_b: [12, 22] },
        ],
        musculos: ['muslo', 'pantorrilla'],
        avance: true,
    },
    sled_pull: {
        duracion: 1.4,
        poses: [
            { x: 70, y: 112, torso: -14, brazo_a: [-70, -4], brazo_b: [36, -120], pierna_a: [-32, 18], pierna_b: [24, 12] },
            { x: 66, y: 114, torso: -20, brazo_a: [36, -120], brazo_b: [-70, -4], pierna_a: [-34, 24], pierna_b: [22, 18] },
            { x: 70, y: 112, torso: -14, brazo_a: [-70, -4], brazo_b: [36, -120], pierna_a: [-32, 18], pierna_b: [24, 12] },
        ],
        musculos: ['brazo', 'antebrazo', 'torso'],
    },
    burpee: {
        duracion: 2.6,
        poses: [
            { x: 86, y: 108, ...de_pie },
            { x: 86, y: 134, ...sentadilla, brazo_a: [-62, 0], brazo_b: [-58, 0] },
            { x: 82, y: 138, torso: 70, brazo_a: [-70, 0], brazo_b: [-66, 0], pierna_a: [66, 0], pierna_b: [64, 0] },
            { x: 86, y: 134, ...sentadilla, brazo_a: [-62, 0], brazo_b: [-58, 0] },
            { x: 92, y: 90, torso: -4, brazo_a: [-172, 0], brazo_b: [-166, 0], pierna_a: [-22, 44], pierna_b: [-8, 56] },
            { x: 86, y: 108, ...de_pie },
        ],
        musculos: ['muslo', 'torso', 'brazo'],
        avance: true,
    },
    remo: {
        duracion: 2.2,
        poses: [
            { x: 104, y: 146, torso: 26, brazo_a: [-102, 0], brazo_b: [-98, 0], pierna_a: [-128, 120], pierna_b: [-126, 118] },
            { x: 72, y: 146, torso: -24, brazo_a: [56, -132], brazo_b: [60, -132], pierna_a: [-82, 0], pierna_b: [-80, 0] },
            { x: 104, y: 146, torso: 26, brazo_a: [-102, 0], brazo_b: [-98, 0], pierna_a: [-128, 120], pierna_b: [-126, 118] },
        ],
        musculos: ['muslo', 'brazo', 'torso'],
    },
    farmers: {
        duracion: 1.2,
        poses: [
            { x: 96, y: 111, torso: 3, brazo_a: [6, 0], brazo_b: [-4, 0], pierna_a: [-22, 10], pierna_b: [18, 32] },
            { x: 96, y: 108, torso: 3, brazo_a: [0, 0], brazo_b: [0, 0], pierna_a: [0, 6], pierna_b: [-14, 40] },
            { x: 96, y: 111, torso: 3, brazo_a: [-4, 0], brazo_b: [6, 0], pierna_a: [18, 32], pierna_b: [-22, 10] },
            { x: 96, y: 108, torso: 3, brazo_a: [0, 0], brazo_b: [0, 0], pierna_a: [-14, 40], pierna_b: [0, 6] },
            { x: 96, y: 111, torso: 3, brazo_a: [6, 0], brazo_b: [-4, 0], pierna_a: [-22, 10], pierna_b: [18, 32] },
        ],
        musculos: ['antebrazo', 'muslo'],
        avance: true,
    },
    sandbag: {
        duracion: 2.6,
        poses: [
            { x: 96, y: 108, torso: 4, brazo_a: [-39, -150], brazo_b: [-35, -150], pierna_a: [0, 0], pierna_b: [0, 0] },
            { x: 96, y: 133, torso: 6, brazo_a: [-39, -150], brazo_b: [-35, -150], pierna_a: [-80, 82], pierna_b: [34, 58] },
            { x: 96, y: 108, torso: 4, brazo_a: [-39, -150], brazo_b: [-35, -150], pierna_a: [0, 0], pierna_b: [0, 0] },
            { x: 96, y: 133, torso: 6, brazo_a: [-39, -150], brazo_b: [-35, -150], pierna_a: [34, 58], pierna_b: [-80, 82] },
            { x: 96, y: 108, torso: 4, brazo_a: [-39, -150], brazo_b: [-35, -150], pierna_a: [0, 0], pierna_b: [0, 0] },
        ],
        musculos: ['muslo', 'pantorrilla'],
        avance: true,
    },
    wall_balls: {
        duracion: 1.8,
        poses: [
            { x: 104, y: 134, ...sentadilla, brazo_a: [-14, -112], brazo_b: [-10, -112] },
            { x: 104, y: 106, torso: 0, brazo_a: [-166, -10], brazo_b: [-162, -10], pierna_a: [-4, 6], pierna_b: [-4, 6] },
            { x: 104, y: 134, ...sentadilla, brazo_a: [-14, -112], brazo_b: [-10, -112] },
        ],
        musculos: ['muslo', 'brazo'],
    },
};

// Escena de cada estación por su número de carrera
export const escena_estacion: Record<number, EscenaFigura> = {
    1: 'skierg',
    2: 'sled_push',
    3: 'sled_pull',
    4: 'burpee',
    5: 'remo',
    6: 'farmers',
    7: 'sandbag',
    8: 'wall_balls',
};

// FUNCIONES
// Dirección de un segmento con ángulo global en grados (0 = hacia abajo)
function direccion(angulo_val: number): [number, number]
{
    const radianes_val = angulo_val * Math.PI / 180; // Ángulo en radianes

    return [-Math.sin(radianes_val), Math.cos(radianes_val)];
}

// Posición de la mano de un brazo en el lienzo (cinemática directa); sirve para cables y cuerdas
export function posicion_mano(pose_val: PoseFigura, brazo_val: Extremidad): [number, number]
{
    const hombro_x = pose_val.x + medidas_figura.torso * Math.sin(pose_val.torso * Math.PI / 180); // Hombro
    const hombro_y = pose_val.y - medidas_figura.torso * Math.cos(pose_val.torso * Math.PI / 180);
    const [brazo_x, brazo_y] = direccion(pose_val.torso + brazo_val[0]); // Brazo
    const [ante_x, ante_y] = direccion(pose_val.torso + brazo_val[0] + brazo_val[1]); // Antebrazo

    return [hombro_x + medidas_figura.brazo * brazo_x + medidas_figura.antebrazo * ante_x, hombro_y + medidas_figura.brazo * brazo_y + medidas_figura.antebrazo * ante_y];
}
