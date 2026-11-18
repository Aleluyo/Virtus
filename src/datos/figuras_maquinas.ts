// IMPORTACIONES
import { normalizar } from '@/lib/formato'; // Minúsculas sin acentos
import type { Extremidad, Figura, PoseFigura } from '@/lib/figuras'; // Pose y figura del atleta

// TIPOS
export type EscenaMaquina = 'prensa' | 'jalon' | 'press_pecho' | 'contractora' | 'remo_polea' | 'extension' | 'curl_femoral' | 'press_hombro' | 'abductores' | 'smith';

export interface DatosFiguraMaquina
{
    escena: EscenaMaquina; // Aparato que se dibuja
    ejercicio: string; // Ejercicio que muestra la figura
    figura: Figura;
    esfuerzo: readonly number[]; // Por pose: 0 en reposo, 1 en la contracción (sube la columna de pesas)
    cadera_fija: boolean; // Sentado o recostado: la cadera no se mueve del asiento
    pies_en_suelo: boolean; // Los tobillos tocan el suelo en todas las poses
}

// VARIABLES
// Pose inicial de cada máquina; los ángulos de brazos y piernas salen de cinemática inversa para que manos y pies lleguen al aparato
const extension_ini = pose(84, 128, -8, [11, -46], [-90, 90]); // Rodilla a 90°, manos en el agarre del asiento
const curl_ini = pose(84, 128, -8, [11, -46], [-90, 12]); // Piernas casi extendidas
const jalon_ini = pose(88, 138, -10, [-148, -30], [-90, 90]); // Brazos arriba en la barra
const pecho_ini = pose(70, 138, -6, [60, -144], [-90, 90]); // Manos junto al pecho, codos atrás
const contractora_ini = pose(80, 138, -4, [30, -60], [-90, 90]); // Brazos abiertos
const remo_ini = pose(56, 146, -4, [-63, -27], [-109, 42]); // Brazos estirados hacia la polea
const hombro_ini = pose(80, 138, -4, [-30, -150], [-90, 90]); // Manos a la altura de los hombros
const abductores_ini: PoseFigura = { x: 84, y: 134, torso: 0, brazo_a: [3, -46], brazo_b: [7, -46], pierna_a: [-90, 90], pierna_b: [-88, 88] }; // Rodillas juntas
const prensa_ini = pose(62, 146, -55, [1, -14], [-188, 116]); // Rodillas al pecho
const smith_ini = pose(96, 108, 0, [2, -146], [0, 0]); // De pie con la barra en los hombros

// Figura del ejercicio principal de cada máquina, por el nombre del catálogo (src/datos/maquinas.ts)
export const figuras_maquinas: Record<string, DatosFiguraMaquina> = {
    'Prensa de piernas 45°': {
        escena: 'prensa',
        ejercicio: 'Prensa 45° clásica',
        figura: { duracion: 2.4, poses: [prensa_ini, pose(62, 146, -55, [1, -14], [-148, 36]), prensa_ini], musculos: ['muslo', 'pantorrilla'] },
        esfuerzo: [0, 1, 0],
        cadera_fija: true,
        pies_en_suelo: false,
    },
    'Jalón al pecho': {
        escena: 'jalon',
        ejercicio: 'Jalón al pecho agarre ancho',
        figura: { duracion: 2.2, poses: [jalon_ini, pose(88, 138, -16, [19, -139], [-90, 90]), jalon_ini], musculos: ['brazo', 'antebrazo', 'torso'] },
        esfuerzo: [0, 1, 0],
        cadera_fija: true,
        pies_en_suelo: true,
    },
    'Press de pecho en máquina': {
        escena: 'press_pecho',
        ejercicio: 'Press de pecho en máquina',
        figura: { duracion: 2, poses: [pecho_ini, pose(70, 138, -6, [-69, -22], [-90, 90]), pecho_ini], musculos: ['brazo', 'antebrazo', 'torso'] },
        esfuerzo: [0, 1, 0],
        cadera_fija: true,
        pies_en_suelo: true,
    },
    // Vista lateral de un movimiento de frente: los brazos van de abiertos a juntos al frente
    'Aperturas en contractora': {
        escena: 'contractora',
        ejercicio: 'Aperturas en contractora',
        figura: { duracion: 2.2, poses: [contractora_ini, pose(80, 138, -4, [-78, -28], [-90, 90]), contractora_ini], musculos: ['brazo', 'torso'] },
        esfuerzo: [0, 1, 0],
        cadera_fija: true,
        pies_en_suelo: true,
    },
    'Remo sentado en polea': {
        escena: 'remo_polea',
        ejercicio: 'Remo agarre neutro',
        figura: { duracion: 2.2, poses: [remo_ini, pose(56, 146, -4, [18, -112], [-109, 42]), remo_ini], musculos: ['brazo', 'antebrazo', 'torso'] },
        esfuerzo: [0, 1, 0],
        cadera_fija: true,
        pies_en_suelo: false,
    },
    'Extensión de cuádriceps': {
        escena: 'extension',
        ejercicio: 'Extensión de cuádriceps',
        figura: { duracion: 2, poses: [extension_ini, pose(84, 128, -8, [11, -46], [-90, 12]), extension_ini], musculos: ['muslo'] },
        esfuerzo: [0, 1, 0],
        cadera_fija: true,
        pies_en_suelo: false,
    },
    'Curl femoral sentado': {
        escena: 'curl_femoral',
        ejercicio: 'Curl femoral sentado',
        figura: { duracion: 2, poses: [curl_ini, pose(84, 128, -8, [11, -46], [-90, 100]), curl_ini], musculos: ['muslo', 'pantorrilla'] },
        esfuerzo: [0, 1, 0],
        cadera_fija: true,
        pies_en_suelo: false,
    },
    'Press de hombro en máquina': {
        escena: 'press_hombro',
        ejercicio: 'Press de hombro en máquina',
        figura: { duracion: 2, poses: [hombro_ini, pose(80, 138, -4, [-160, -20], [-90, 90]), hombro_ini], musculos: ['brazo', 'antebrazo'] },
        esfuerzo: [0, 1, 0],
        cadera_fija: true,
        pies_en_suelo: true,
    },
    // Vista lateral de un movimiento de frente: al abrir, la rodilla cercana baja y la lejana sube
    'Abductores en máquina': {
        escena: 'abductores',
        ejercicio: 'Abducción en máquina',
        figura: { duracion: 1.8, poses: [abductores_ini, { ...abductores_ini, pierna_a: [-84, 84], pierna_b: [-98, 98] }, abductores_ini], musculos: ['muslo'] },
        esfuerzo: [0, 1, 0],
        cadera_fija: true,
        pies_en_suelo: false,
    },
    'Máquina Smith': {
        escena: 'smith',
        ejercicio: 'Sentadilla en Smith',
        figura: { duracion: 2.4, poses: [smith_ini, pose(81.8, 136, 18, [-16, -146], [-78, 109]), smith_ini], musculos: ['muslo', 'pantorrilla', 'torso'] },
        esfuerzo: [0, 1, 0],
        cadera_fija: false,
        pies_en_suelo: true,
    },
};

// Palabras clave del nombre de una máquina que generó la IA y la máquina del catálogo con el movimiento más parecido; lo específico va primero
const maquinas_parecidas: readonly (readonly [RegExp, string])[] = [
    [/prensa|leg press/, 'Prensa de piernas 45°'],
    [/hack|sentadilla|squat|smith|pendulo|zancada|lunge/, 'Máquina Smith'],
    [/jalon|pulldown|dominada/, 'Jalón al pecho'],
    [/remo|row/, 'Remo sentado en polea'],
    [/contractora|pec deck|apertura|fly/, 'Aperturas en contractora'],
    [/femoral|isquio|leg curl/, 'Curl femoral sentado'],
    [/cuadricep|extension de pierna|leg extension/, 'Extensión de cuádriceps'],
    [/hombro|shoulder|militar/, 'Press de hombro en máquina'],
    [/pecho|chest|banca|bench/, 'Press de pecho en máquina'],
    [/abduc|aduc/, 'Abductores en máquina'],
];

// FUNCIONES
// Figura de una máquina: la suya si está en el catálogo o la del movimiento más parecido; null si no se parece a ninguna
export function figura_de_maquina(nombre_val: string): DatosFiguraMaquina | null
{
    const nombre_normal = normalizar(nombre_val); // Sin acentos para comparar

    if (figuras_maquinas[nombre_val])
    {
        return figuras_maquinas[nombre_val];
    }

    const parecida_val = maquinas_parecidas.find(([patron_val]) => patron_val.test(nombre_normal)); // Primera coincidencia

    return parecida_val ? figuras_maquinas[parecida_val[1]] : null;
}

// Pose con el lado lejano un poco desfasado del cercano para que se lean las dos extremidades
function pose(x: number, y: number, torso: number, brazo: Extremidad, pierna: Extremidad): PoseFigura
{
    return { x, y, torso, brazo_a: brazo, brazo_b: [brazo[0] + 4, brazo[1]], pierna_a: pierna, pierna_b: [pierna[0] + 2, pierna[1]] };
}
