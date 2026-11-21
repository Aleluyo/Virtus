// IMPORTACIONES
import { normalizar } from '@/lib/formato'; // Minúsculas sin acentos
import type { Extremidad, Figura, Musculo, PoseFigura } from '@/lib/figuras'; // Pose y figura del atleta
import type { EjercicioMaquina, Maquina } from '@/datos/maquinas'; // Ejercicio y máquina del escáner

// TIPOS
export type PatronMovimiento = typeof patrones_movimiento[number];

export type Implemento = typeof implementos[number];

// Movimiento base: un ejercicio es un patrón con implemento, inclinación y lado
interface BasePatron
{
    poses: readonly PoseFigura[]; // Reposo, contracción y vuelta al reposo
    duracion: number; // Segundos por ciclo
    musculos: readonly Musculo[]; // Se usan si el ejercicio no dice su músculo foco
    cadera_fija: boolean; // Sentado, recostado o en bisagra fija: la cadera no se mueve
    pies_en_suelo: boolean; // Los tobillos tocan el suelo en todas las poses
    implemento: Implemento; // El más común del movimiento
}

export interface DatosFiguraEjercicio
{
    patron: PatronMovimiento; // Movimiento que se dibuja
    implemento: Implemento; // Aparato o peso que se dibuja
    ejercicio: string; // Ejercicio que muestra la figura
    figura: Figura;
    esfuerzo: readonly number[]; // Por pose: 0 en reposo, 1 en la contracción (sube la columna de pesas)
    cadera_fija: boolean;
    pies_en_suelo: boolean;
}

// VARIABLES
// Movimientos base que sabe dibujar la figura; Gemini elige uno por ejercicio
export const patrones_movimiento = [
    'empuje_piernas',
    'sentadilla',
    'bisagra_cadera',
    'extension_rodilla',
    'flexion_rodilla',
    'abduccion',
    'gemelos',
    'empuje_horizontal',
    'empuje_vertical',
    'aperturas',
    'tiron_vertical',
    'tiron_horizontal',
    'curl_biceps',
    'extension_triceps',
    'elevacion_lateral',
    'abdominales',
] as const;

// Con qué se hace el ejercicio
export const implementos = ['maquina', 'polea', 'barra', 'mancuerna', 'peso_corporal'] as const;

// Pose inicial de cada movimiento; los ángulos de brazos y piernas salen de cinemática inversa para que manos y pies lleguen al aparato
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
const bisagra_ini = pose(96, 108, 4, [-4, -4], [0, 0]); // De pie con la barra colgando frente a los muslos
const bisagra_abajo = pose(84, 111, 55, [-45, -4], [-24, 24]); // Cadera atrás y torso a 55°; los tobillos no se mueven
const curl_biceps_ini = pose(96, 108, 0, [0, -8], [0, 0]); // Brazos colgando
const triceps_ini = pose(96, 108, 8, [-12, -110], [0, 0]); // Codos pegados y antebrazos arriba
const lateral_ini = pose(96, 108, 0, [0, -10], [0, 0]); // Brazos a los lados
const gemelos_ini = pose(96, 108, 0, [0, -6], [0, 0]); // De pie, talones abajo
const abdominales_ini = pose(84, 138, -6, [10, -140], [-90, 90]); // Sentado con las manos al pecho

// Ciclo reposo → contracción → reposo de cada movimiento
const bases_patron: Record<PatronMovimiento, BasePatron> = {
    empuje_piernas: { poses: [prensa_ini, pose(62, 146, -55, [1, -14], [-148, 36]), prensa_ini], duracion: 2.4, musculos: ['muslo', 'gluteo'], cadera_fija: true, pies_en_suelo: false, implemento: 'maquina' },
    sentadilla: { poses: [smith_ini, pose(81.8, 136, 18, [-16, -146], [-78, 109]), smith_ini], duracion: 2.4, musculos: ['muslo', 'gluteo'], cadera_fija: false, pies_en_suelo: true, implemento: 'maquina' },
    bisagra_cadera: { poses: [bisagra_ini, bisagra_abajo, bisagra_ini], duracion: 2.4, musculos: ['muslo', 'gluteo', 'espalda'], cadera_fija: false, pies_en_suelo: true, implemento: 'barra' },
    extension_rodilla: { poses: [extension_ini, pose(84, 128, -8, [11, -46], [-90, 12]), extension_ini], duracion: 2, musculos: ['muslo'], cadera_fija: true, pies_en_suelo: false, implemento: 'maquina' },
    flexion_rodilla: { poses: [curl_ini, pose(84, 128, -8, [11, -46], [-90, 100]), curl_ini], duracion: 2, musculos: ['muslo', 'pantorrilla'], cadera_fija: true, pies_en_suelo: false, implemento: 'maquina' },
    // Vista lateral de un movimiento de frente: al abrir, la rodilla cercana baja y la lejana sube
    abduccion: { poses: [abductores_ini, { ...abductores_ini, pierna_a: [-84, 84], pierna_b: [-98, 98] }, abductores_ini], duracion: 1.8, musculos: ['gluteo'], cadera_fija: true, pies_en_suelo: false, implemento: 'maquina' },
    // shortcut: el pie no gira sobre la punta, la figura sube completa; dibujar el pie como segmento si se ve raro
    gemelos: { poses: [gemelos_ini, pose(96, 100, 0, [0, -6], [0, 0]), gemelos_ini], duracion: 1.6, musculos: ['pantorrilla'], cadera_fija: false, pies_en_suelo: false, implemento: 'maquina' },
    empuje_horizontal: { poses: [pecho_ini, pose(70, 138, -6, [-69, -22], [-90, 90]), pecho_ini], duracion: 2, musculos: ['pecho', 'brazo'], cadera_fija: true, pies_en_suelo: true, implemento: 'maquina' },
    empuje_vertical: { poses: [hombro_ini, pose(80, 138, -4, [-160, -20], [-90, 90]), hombro_ini], duracion: 2, musculos: ['deltoide', 'brazo'], cadera_fija: true, pies_en_suelo: true, implemento: 'maquina' },
    // Vista lateral de un movimiento de frente: los brazos van de abiertos a juntos al frente
    aperturas: { poses: [contractora_ini, pose(80, 138, -4, [-78, -28], [-90, 90]), contractora_ini], duracion: 2.2, musculos: ['pecho'], cadera_fija: true, pies_en_suelo: true, implemento: 'maquina' },
    tiron_vertical: { poses: [jalon_ini, pose(88, 138, -16, [19, -139], [-90, 90]), jalon_ini], duracion: 2.2, musculos: ['espalda', 'brazo'], cadera_fija: true, pies_en_suelo: true, implemento: 'maquina' },
    tiron_horizontal: { poses: [remo_ini, pose(56, 146, -4, [18, -112], [-109, 42]), remo_ini], duracion: 2.2, musculos: ['espalda', 'brazo'], cadera_fija: true, pies_en_suelo: false, implemento: 'polea' },
    curl_biceps: { poses: [curl_biceps_ini, pose(96, 108, 0, [-10, -140], [0, 0]), curl_biceps_ini], duracion: 2, musculos: ['brazo'], cadera_fija: false, pies_en_suelo: true, implemento: 'mancuerna' },
    extension_triceps: { poses: [triceps_ini, pose(96, 108, 8, [-12, -4], [0, 0]), triceps_ini], duracion: 1.8, musculos: ['brazo'], cadera_fija: false, pies_en_suelo: true, implemento: 'polea' },
    // Vista lateral de un movimiento de lado: se lee como elevación al frente
    elevacion_lateral: { poses: [lateral_ini, pose(96, 108, 0, [-82, -10], [0, 0]), lateral_ini], duracion: 2, musculos: ['deltoide'], cadera_fija: false, pies_en_suelo: true, implemento: 'mancuerna' },
    abdominales: { poses: [abdominales_ini, pose(84, 138, 34, [10, -140], [-90, 90]), abdominales_ini], duracion: 1.8, musculos: ['torso'], cadera_fija: true, pies_en_suelo: true, implemento: 'maquina' },
};

// Postura distinta con barra o mancuerna: el remo libre se hace de pie en bisagra, no sentado
const bases_libres: Partial<Record<PatronMovimiento, BasePatron>> = {
    tiron_horizontal: { poses: [bisagra_abajo, pose(84, 111, 55, [20, -80], [-24, 24]), bisagra_abajo], duracion: 2, musculos: ['espalda', 'brazo'], cadera_fija: true, pies_en_suelo: true, implemento: 'barra' },
};

// Movimientos con respaldo que se puede inclinar o acostar
const patrones_inclinables: readonly PatronMovimiento[] = ['empuje_horizontal', 'empuje_vertical', 'aperturas'];

// Palabras clave del nombre de un ejercicio o máquina y su movimiento; lo específico va primero (femoral antes que curl)
const patrones_por_palabra: readonly (readonly [RegExp, PatronMovimiento])[] = [
    [/femoral|isquio|leg curl/, 'flexion_rodilla'],
    [/cuadricep|extension de pierna|leg extension/, 'extension_rodilla'],
    [/tricep|pushdown|frances/, 'extension_triceps'],
    [/bicep|curl|predicador|scott/, 'curl_biceps'],
    [/talon|gemelo|pantorrilla|calf/, 'gemelos'],
    [/abdomin|crunch|encogimiento/, 'abdominales'],
    [/peso muerto|rumano|hip thrust|deadlift|buenos dias/, 'bisagra_cadera'],
    [/lateral|pajaro/, 'elevacion_lateral'],
    [/prensa|leg press/, 'empuje_piernas'],
    [/hack|sentadilla|squat|smith|pendulo|zancada|lunge|bulgara/, 'sentadilla'],
    [/jalon|pulldown|dominada/, 'tiron_vertical'],
    [/remo|row/, 'tiron_horizontal'],
    [/contractora|pec deck|apertura|fly|cruce/, 'aperturas'],
    [/hombro|shoulder|militar/, 'empuje_vertical'],
    [/pecho|chest|banca|bench|fondos/, 'empuje_horizontal'],
    [/abduc|aduc/, 'abduccion'],
    [/press/, 'empuje_horizontal'], // "Press" sin más (inclinado, declinado, plano) suele ser de pecho
];

// Palabras clave del implemento en el nombre del ejercicio
const implementos_por_palabra: readonly (readonly [RegExp, Implemento])[] = [
    [/mancuerna|dumbbell/, 'mancuerna'],
    [/polea|cable/, 'polea'],
    [/con barra|barbell/, 'barra'],
    [/peso corporal|dominada|fondos/, 'peso_corporal'],
];

// Movimiento por grupo muscular cuando el nombre no dice nada
const patron_por_grupo: Record<string, PatronMovimiento> = {
    'Tren inferior': 'sentadilla',
    'Tren superior': 'empuje_horizontal',
    Pecho: 'empuje_horizontal',
    Espalda: 'tiron_horizontal',
    Hombro: 'empuje_vertical',
    Brazos: 'curl_biceps',
    Core: 'abdominales',
};

// Músculos que nombra la IA o el catálogo y el segmento de la figura que se resalta
const musculos_por_palabra: readonly (readonly [RegExp, Musculo])[] = [
    [/cuadricep|isquio|femoral|aductor|abductor/, 'muslo'],
    [/glute/, 'gluteo'],
    [/gemelo|pantorrilla|soleo/, 'pantorrilla'],
    [/pectoral|pecho/, 'pecho'],
    [/dorsal|espalda|trapecio|romboide|lumbar/, 'espalda'],
    [/deltoide|hombro/, 'deltoide'],
    [/bicep|tricep/, 'brazo'],
    [/antebrazo/, 'antebrazo'],
    [/abdomin|core|oblicuo/, 'torso'],
];

// FUNCIONES
// Pose con el lado lejano un poco desfasado del cercano para que se lean las dos extremidades
function pose(x: number, y: number, torso: number, brazo: Extremidad, pierna: Extremidad): PoseFigura
{
    return { x, y, torso, brazo_a: brazo, brazo_b: [brazo[0] + 4, brazo[1]], pierna_a: pierna, pierna_b: [pierna[0] + 2, pierna[1]] };
}

// Primer valor cuya palabra clave aparece en el texto
function por_palabra<T>(lista_val: readonly (readonly [RegExp, T])[], texto_val: string)
{
    const normal_val = normalizar(texto_val); // Sin acentos

    return lista_val.find(([patron_val]) => patron_val.test(normal_val))?.[1];
}

// Segmentos de la figura que corresponden a un texto de músculos ("Glúteo / Isquios" → muslo y glúteo)
export function musculos_de_texto(texto_val: string): Musculo[]
{
    const normal_val = normalizar(texto_val); // Sin acentos

    return musculos_por_palabra.filter(([patron_val]) => patron_val.test(normal_val)).map(([, musculo_val]) => musculo_val);
}

// Grados que se recuesta el respaldo: inclinado -40, en banca o con peso libre acostado (-84); 0 en el resto
function inclinacion_de(patron_val: PatronMovimiento, libre_val: boolean, nombre_normal: string)
{
    if (!patrones_inclinables.includes(patron_val))
    {
        return 0;
    }

    if (/inclinad/.test(nombre_normal))
    {
        return -40;
    }

    // El press y las aperturas con peso libre se hacen en banca plana; el press de hombro libre sigue sentado
    if (/banca|bench|acostad|tumbad|declinad|suelo|piso/.test(nombre_normal) || (libre_val && patron_val !== 'empuje_vertical'))
    {
        return -84;
    }

    return 0;
}

// Figura de un patrón con sus parámetros: implemento, inclinación del respaldo, un solo brazo y músculo foco
function figura_de_patron(patron_val: PatronMovimiento,
    implemento_val: Implemento,
    nombre_val: string,
    musculo_foco: string
): DatosFiguraEjercicio
{
    const nombre_normal = normalizar(nombre_val); // Para buscar variantes en el nombre
    const libre_val = implemento_val === 'barra' || implemento_val === 'mancuerna'; // Peso libre
    const base_val = (libre_val ? bases_libres[patron_val] : undefined) ?? bases_patron[patron_val]; // Postura del movimiento
    const giro_val = inclinacion_de(patron_val, libre_val, nombre_normal); // Respaldo recostado
    const unilateral_val = /una mano|un brazo|unilateral|alterno/.test(nombre_normal); // El brazo lejano descansa
    const foco_val = musculos_de_texto(musculo_foco); // Músculos que pide el ejercicio
    const poses_val = base_val.poses.map((pose_val) => ({
        ...pose_val,
        torso: pose_val.torso + giro_val,
        brazo_b: unilateral_val ? base_val.poses[0].brazo_b : pose_val.brazo_b,
    })); // Poses con los parámetros aplicados

    return {
        patron: patron_val,
        implemento: implemento_val,
        ejercicio: nombre_val,
        figura: { duracion: base_val.duracion, poses: poses_val, musculos: foco_val.length > 0 ? foco_val : base_val.musculos },
        esfuerzo: [0, 1, 0], // Todos los patrones son reposo → contracción → reposo
        cadera_fija: base_val.cadera_fija,
        pies_en_suelo: base_val.pies_en_suelo,
    };
}

// Figura de un ejercicio: el patrón que trae (catálogo o IA), o el que dice su nombre, el de la máquina o el de su grupo; nunca queda sin figura
export function figura_de_ejercicio(ejercicio_val: EjercicioMaquina | undefined, maquina_val: Maquina): DatosFiguraEjercicio
{
    const nombre_val = ejercicio_val?.nombre ?? maquina_val.nombre; // Ejercicio que se muestra
    const patron_dato = patrones_movimiento.find((patron_item) => patron_item === ejercicio_val?.patron); // Solo si es un patrón válido
    const implemento_dato = implementos.find((implemento_item) => implemento_item === ejercicio_val?.implemento); // Solo si es un implemento válido
    const patron_val = patron_dato
        ?? por_palabra(patrones_por_palabra, nombre_val)
        ?? por_palabra(patrones_por_palabra, maquina_val.nombre)
        ?? patron_por_grupo[maquina_val.grupo]
        ?? 'sentadilla';
    const implemento_val = implemento_dato ?? por_palabra(implementos_por_palabra, nombre_val) ?? bases_patron[patron_val].implemento;

    return figura_de_patron(patron_val, implemento_val, nombre_val, ejercicio_val?.musculo ?? '');
}
