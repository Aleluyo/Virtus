// TIPOS
// Ángulos en grados respecto al segmento padre. 0 = colgando hacia abajo; negativo = hacia delante (la figura mira a la derecha).
// Rodilla positiva dobla la espinilla hacia atrás; codo negativo dobla el antebrazo hacia delante; torso positivo inclina hacia delante.
export type Extremidad = readonly [number, number]; // [hombro o cadera, codo o rodilla]

export type Punto = readonly [number, number]; // Coordenadas en el lienzo de 200 × 200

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

export type Musculo = 'muslo' | 'pantorrilla' | 'brazo' | 'antebrazo' | 'torso' | 'gluteo' | 'deltoide' | 'pecho' | 'espalda'; // torso = core completo; pecho y espalda son su frente y su parte trasera

export interface Figura
{
    duracion: number; // Segundos por ciclo
    poses: readonly PoseFigura[]; // La última vuelve a la primera para un ciclo continuo
    musculos: readonly Musculo[]; // Segmentos resaltados en lima
    avance?: boolean; // El suelo se desplaza (ejercicios con recorrido)
}

// VARIABLES
// Medidas de los segmentos
export const medidas_figura = { torso: 46, brazo: 24, antebrazo: 22, muslo: 30, espinilla: 30, cabeza: 8 };

// FUNCIONES
// Dirección de un segmento con ángulo global en grados (0 = hacia abajo)
function direccion(angulo_val: number): Punto
{
    const radianes_val = angulo_val * Math.PI / 180; // Ángulo en radianes

    return [-Math.sin(radianes_val), Math.cos(radianes_val)];
}

// Punto al final de un segmento que sale de (x, y) con ángulo global y largo dados
export function avanzar(origen_val: Punto, angulo_val: number, largo_val: number): Punto
{
    const [dir_x, dir_y] = direccion(angulo_val); // Dirección del segmento

    return [origen_val[0] + largo_val * dir_x, origen_val[1] + largo_val * dir_y];
}

// Hombro: el torso sube desde la cadera
export function posicion_hombro(pose_val: PoseFigura): Punto
{
    return avanzar([pose_val.x, pose_val.y], pose_val.torso + 180, medidas_figura.torso);
}

// Codo de un brazo (cinemática directa)
export function posicion_codo(pose_val: PoseFigura, brazo_val: Extremidad): Punto
{
    return avanzar(posicion_hombro(pose_val), pose_val.torso + brazo_val[0], medidas_figura.brazo);
}

// Mano de un brazo; sirve para cables, manijas y barras
export function posicion_mano(pose_val: PoseFigura, brazo_val: Extremidad): Punto
{
    return avanzar(posicion_codo(pose_val, brazo_val), pose_val.torso + brazo_val[0] + brazo_val[1], medidas_figura.antebrazo);
}

// Rodilla de una pierna (el muslo cuelga de la cadera)
export function posicion_rodilla(pose_val: PoseFigura, pierna_val: Extremidad): Punto
{
    return avanzar([pose_val.x, pose_val.y], pierna_val[0], medidas_figura.muslo);
}

// Tobillo de una pierna: donde apoya el pie
export function posicion_tobillo(pose_val: PoseFigura, pierna_val: Extremidad): Punto
{
    return avanzar(posicion_rodilla(pose_val, pierna_val), pierna_val[0] + pierna_val[1], medidas_figura.espinilla);
}

// Distancia entre dos puntos del lienzo
export function distancia(punto_a: Punto, punto_b: Punto)
{
    return Math.hypot(punto_a[0] - punto_b[0], punto_a[1] - punto_b[1]);
}
