'use client';

// IMPORTACIONES
import FiguraAtleta from '@/componentes/ui/FiguraAtleta'; // Motor de la figura animada
import { avanzar, posicion_codo, posicion_hombro, posicion_mano, posicion_rodilla, posicion_tobillo } from '@/lib/figuras'; // Cinemática directa
import type { HerramientasFigura } from '@/componentes/ui/FiguraAtleta'; // Ayudas para dibujar aparatos
import type { DatosFiguraEjercicio, PatronMovimiento } from '@/datos/figuras_maquinas'; // Figura de cada ejercicio
import type { PoseFigura, Punto } from '@/lib/figuras'; // Pose y puntos del lienzo

// TIPOS
interface PropsFiguraMaquina
{
    datos: DatosFiguraEjercicio;
    pose_fija?: number; // Índice de pose estática (vista previa y pruebas)
}

type TipoEscena = 'maquina' | 'polea' | 'libre'; // Aparato propio, columna con cable o peso libre

// VARIABLES
// Movimientos con un aparato propio dibujado a la medida
const patrones_con_maquina: readonly PatronMovimiento[] = [
    'empuje_piernas',
    'sentadilla',
    'extension_rodilla',
    'flexion_rodilla',
    'abduccion',
    'gemelos',
    'empuje_horizontal',
    'empuje_vertical',
    'aperturas',
    'tiron_vertical',
    'tiron_horizontal',
    'abdominales',
];

const patrones_solo_maquina: readonly PatronMovimiento[] = ['empuje_piernas', 'extension_rodilla', 'flexion_rodilla', 'abduccion', 'tiron_vertical']; // Sin su máquina no hay movimiento (la dominada se ve como jalón)
const patrones_de_polea: readonly PatronMovimiento[] = ['tiron_horizontal']; // Su máquina ya es una polea
const patrones_polea_alta: readonly PatronMovimiento[] = ['tiron_vertical', 'extension_triceps', 'abdominales']; // El cable baja desde arriba
const patrones_sentados: readonly PatronMovimiento[] = ['empuje_horizontal', 'empuje_vertical', 'aperturas', 'extension_rodilla', 'flexion_rodilla', 'abduccion', 'abdominales', 'tiron_vertical']; // Llevan banco

// FUNCIONES
// Ángulo global de la espinilla cercana
function angulo_espinilla(pose_val: PoseFigura)
{
    return pose_val.pierna_a[0] + pose_val.pierna_a[1];
}

// Mano cercana en cada pose
function manos(herramientas_val: HerramientasFigura)
{
    return herramientas_val.puntos((pose_val) => posicion_mano(pose_val, pose_val.brazo_a));
}

// Qué se dibuja: el aparato propio, una columna con cable o el peso libre
function tipo_escena(datos_val: DatosFiguraEjercicio): TipoEscena
{
    if (patrones_solo_maquina.includes(datos_val.patron))
    {
        return 'maquina';
    }

    if (datos_val.implemento === 'barra' || datos_val.implemento === 'mancuerna' || datos_val.implemento === 'peso_corporal')
    {
        return 'libre';
    }

    // Sin aparato propio (curl, tríceps, elevación lateral, bisagra), la máquina se dibuja como columna con cable
    if (patrones_con_maquina.includes(datos_val.patron) && (datos_val.implemento === 'maquina' || patrones_de_polea.includes(datos_val.patron)))
    {
        return 'maquina';
    }

    return 'polea';
}

// Columna de pesas: marco fijo y placas de arriba que suben con el esfuerzo
function columna(herramientas_val: HerramientasFigura, x: number, arriba: number, esfuerzo: readonly number[])
{
    return (
        <>
            <rect x={x} y={arriba} width={20} height={170 - arriba} rx={3} className="fig-maquina" />
            <line x1={x + 10} y1={arriba + 6} x2={x + 10} y2={160} className="fig-cable" />
            <rect x={x + 3} y={161} width={14} height={6} rx={1} className="fig-pesa" />
            {herramientas_val.seguir(esfuerzo.map((valor_val): Punto => [0, -18 * valor_val]), [0, 1, 2].map((indice_val) => <rect key={indice_val} x={x + 3} y={153 - indice_val * 8} width={14} height={6} rx={1} className="fig-pesa" />))}
        </>
    );
}

// Asiento bajo la cadera con su poste al suelo
function asiento(cadera_val: Punto, frente_val: number)
{
    return (
        <>
            <line x1={cadera_val[0]} y1={cadera_val[1] + 10} x2={cadera_val[0]} y2={170} className="fig-poste" />
            <rect x={cadera_val[0] - 18} y={cadera_val[1] + 5} width={frente_val + 18} height={7} rx={3} className="fig-maquina" />
        </>
    );
}

// Respaldo detrás de la espalda, girado con el torso; acostado queda como banca plana
function respaldo(cadera_val: Punto, torso_val: number, largo_val = 50)
{
    return (
        <g transform={`translate(${cadera_val[0]} ${cadera_val[1]}) rotate(${torso_val})`}>
            <rect x={-18} y={-largo_val - 2} width={9} height={largo_val + 6} rx={3} className="fig-maquina" />
        </g>
    );
}

// Manija que sigue a la mano cercana, con su palanca hasta el pivote
function manija(herramientas_val: HerramientasFigura, pivote_val: Punto)
{
    const manos_val = manos(herramientas_val); // Mano en cada pose

    return (
        <>
            {herramientas_val.cable(pivote_val, manos_val, 'fig-palanca')}
            {herramientas_val.seguir(manos_val, <rect x={-3} y={-8} width={6} height={16} rx={2} className="fig-maquina" />)}
        </>
    );
}

// Rodillo en la espinilla con su palanca desde la rodilla; adelante (extensión) o atrás (curl)
function rodillo(herramientas_val: HerramientasFigura, delante_val: boolean)
{
    const pose_inicial = herramientas_val.poses[0]; // La rodilla no se mueve en la máquina
    const rodillos_val = herramientas_val.puntos((pose_val) => avanzar(posicion_tobillo(pose_val, pose_val.pierna_a), angulo_espinilla(pose_val) + (delante_val ? -90 : 90), 7)); // Rodillo junto al tobillo

    return (
        <>
            {herramientas_val.cable(posicion_rodilla(pose_inicial, pose_inicial.pierna_a), rodillos_val, 'fig-palanca')}
            {herramientas_val.seguir(rodillos_val, <circle r={5.5} className="fig-maquina" />)}
        </>
    );
}

// Banco bajo los movimientos sentados o acostados con peso libre o polea
function banco(patron_val: PatronMovimiento, herramientas_val: HerramientasFigura)
{
    const pose_inicial = herramientas_val.poses[0]; // Postura de partida
    const cadera_val: Punto = [pose_inicial.x, pose_inicial.y]; // Cadera sobre el asiento

    if (!patrones_sentados.includes(patron_val))
    {
        return null;
    }

    return (
        <>
            {respaldo(cadera_val, pose_inicial.torso)}
            {asiento(cadera_val, 22)}
        </>
    );
}

// Aparato propio detrás del atleta
function fondo_maquina(patron_val: PatronMovimiento, herramientas_val: HerramientasFigura, esfuerzo_val: readonly number[])
{
    const pose_inicial = herramientas_val.poses[0]; // Postura de partida
    const cadera_val: Punto = [pose_inicial.x, pose_inicial.y]; // Cadera sobre el asiento

    // Prensa 45°: riel en la línea de las piernas y plataforma con discos que sigue a los pies
    if (patron_val === 'empuje_piernas')
    {
        const riel_ini = avanzar(cadera_val, -130, 22); // Inicio del riel
        const riel_fin = avanzar(cadera_val, -130, 100); // Final del riel
        const plataformas_val = herramientas_val.puntos((pose_val) => avanzar(posicion_tobillo(pose_val, pose_val.pierna_a), -130, 3)); // Plataforma bajo la planta

        return (
            <>
                <rect x={22} y={160} width={140} height={8} rx={3} className="fig-maquina" />
                <line x1={riel_fin[0]} y1={riel_fin[1]} x2={riel_fin[0]} y2={160} className="fig-poste" />
                <line x1={riel_ini[0]} y1={riel_ini[1]} x2={riel_fin[0]} y2={riel_fin[1]} className="fig-poste" />
                <line x1={cadera_val[0]} y1={cadera_val[1] + 8} x2={cadera_val[0]} y2={160} className="fig-poste" />
                <g transform={`translate(${cadera_val[0]} ${cadera_val[1]}) rotate(-55)`}>
                    <rect x={-18} y={-52} width={9} height={64} rx={3} className="fig-maquina" />
                    <rect x={-18} y={6} width={30} height={7} rx={3} className="fig-maquina" />
                </g>
                {herramientas_val.seguir(plataformas_val, (
                    <g transform="rotate(-40)">
                        <circle cx={20} cy={0} r={13} className="fig-maquina" />
                        <circle cx={20} cy={0} r={3} className="fig-pesa" />
                        <rect x={0} y={-20} width={6} height={40} rx={2} className="fig-maquina" />
                    </g>
                ))}
            </>
        );
    }

    // Jalón: columna con polea arriba, cable a la barra y asiento con apoyo de muslos
    if (patron_val === 'tiron_vertical')
    {
        return (
            <>
                {columna(herramientas_val, 152, 12, esfuerzo_val)}
                <line x1={162} y1={14} x2={86} y2={14} className="fig-poste" />
                <circle cx={86} cy={18} r={4} className="fig-maquina" />
                {herramientas_val.cable([86, 18], manos(herramientas_val))}
                {asiento(cadera_val, 24)}
                <rect x={104} y={125} width={20} height={7} rx={3} className="fig-maquina" />
            </>
        );
    }

    // Remo en polea: banco largo, apoyo de pies, polea baja y columna
    if (patron_val === 'tiron_horizontal')
    {
        return (
            <>
                {columna(herramientas_val, 158, 56, esfuerzo_val)}
                <circle cx={150} cy={140} r={4} className="fig-maquina" />
                {herramientas_val.cable([150, 140], manos(herramientas_val))}
                <line x1={30} y1={156} x2={30} y2={170} className="fig-poste" />
                <line x1={112} y1={156} x2={112} y2={170} className="fig-poste" />
                <rect x={18} y={151} width={104} height={6} rx={2} className="fig-maquina" />
                <rect x={119} y={124} width={7} height={36} rx={2} className="fig-maquina" />
            </>
        );
    }

    // Smith: rieles verticales y disco que sube y baja con el hombro
    if (patron_val === 'sentadilla')
    {
        return (
            <>
                <line x1={30} y1={14} x2={162} y2={14} className="fig-poste" />
                <line x1={86} y1={14} x2={86} y2={170} className="fig-poste" />
                <line x1={106} y1={14} x2={106} y2={170} className="fig-poste" />
                {herramientas_val.seguir(herramientas_val.puntos(posicion_hombro), <><circle r={18} className="fig-maquina" /><circle r={3} className="fig-pesa" /></>)}
            </>
        );
    }

    // Gemelos de pie: columna con palanca hasta la almohadilla de los hombros
    if (patron_val === 'gemelos')
    {
        const hombros_val = herramientas_val.puntos(posicion_hombro); // Almohadilla sobre los hombros

        return (
            <>
                {columna(herramientas_val, 14, 40, esfuerzo_val)}
                {herramientas_val.cable([34, 56], hombros_val, 'fig-palanca')}
                {herramientas_val.seguir(hombros_val, <rect x={-10} y={-5} width={20} height={7} rx={3} className="fig-maquina" />)}
            </>
        );
    }

    // Abdominales en máquina: palanca desde arriba de la cadera hasta el pecho
    if (patron_val === 'abdominales')
    {
        return (
            <>
                {columna(herramientas_val, 14, 56, esfuerzo_val)}
                {asiento(cadera_val, 22)}
                {herramientas_val.cable([cadera_val[0] - 6, cadera_val[1] - 64], herramientas_val.puntos(posicion_hombro), 'fig-palanca')}
            </>
        );
    }

    // Máquinas sentadas con respaldo y columna atrás
    return (
        <>
            {columna(herramientas_val, 14, 56, esfuerzo_val)}
            {respaldo(cadera_val, pose_inicial.torso)}
            {asiento(cadera_val, patron_val === 'extension_rodilla' || patron_val === 'flexion_rodilla' ? 26 : 22)}
            {patron_val === 'empuje_horizontal' ? manija(herramientas_val, [104, 40]) : null}
            {patron_val === 'empuje_vertical' ? manija(herramientas_val, [130, 120]) : null}
            {patron_val === 'aperturas' ? herramientas_val.cable([posicion_hombro(pose_inicial)[0], posicion_hombro(pose_inicial)[1] - 30], herramientas_val.puntos((pose_val) => posicion_codo(pose_val, pose_val.brazo_a)), 'fig-palanca') : null}
            {patron_val === 'abduccion' ? <rect x={108} y={166} width={20} height={4} rx={2} className="fig-maquina" /> : null}
        </>
    );
}

// Aparato propio delante del atleta (lo que toca el lado cercano)
function frente_maquina(patron_val: PatronMovimiento, herramientas_val: HerramientasFigura)
{
    const pose_inicial = herramientas_val.poses[0]; // Postura de partida

    // Barra del jalón en la mano
    if (patron_val === 'tiron_vertical')
    {
        return herramientas_val.seguir(manos(herramientas_val), <line x1={-18} y1={0} x2={18} y2={0} className="fig-barra" />);
    }

    // Manija del remo
    if (patron_val === 'tiron_horizontal')
    {
        return herramientas_val.seguir(manos(herramientas_val), <rect x={-3} y={-6} width={6} height={12} rx={2} className="fig-maquina" />);
    }

    // Rodillos de extensión y curl femoral; el curl lleva además el apoyo sobre los muslos
    if (patron_val === 'extension_rodilla' || patron_val === 'flexion_rodilla')
    {
        const rodilla_val = posicion_rodilla(pose_inicial, pose_inicial.pierna_a); // Rodilla fija

        return (
            <>
                {rodillo(herramientas_val, patron_val === 'extension_rodilla')}
                {patron_val === 'flexion_rodilla' ? <rect x={rodilla_val[0] - 22} y={pose_inicial.y - 14} width={20} height={7} rx={3} className="fig-maquina" /> : null}
            </>
        );
    }

    // Almohadilla de la contractora en el codo
    if (patron_val === 'aperturas')
    {
        return herramientas_val.seguir(herramientas_val.puntos((pose_val) => posicion_codo(pose_val, pose_val.brazo_a)), <rect x={-4} y={-10} width={8} height={20} rx={3} className="fig-maquina" />);
    }

    // Almohadilla de abductores por fuera de la rodilla
    if (patron_val === 'abduccion')
    {
        return herramientas_val.seguir(herramientas_val.puntos((pose_val) => posicion_rodilla(pose_val, pose_val.pierna_a)), <rect x={-7} y={-7} width={12} height={14} rx={4} className="fig-maquina" />);
    }

    return null;
}

// Polea o peso libre detrás del atleta: columna con cable, banco y disco de la barra
function fondo_libre(datos_val: DatosFiguraEjercicio, tipo_val: TipoEscena, herramientas_val: HerramientasFigura)
{
    const manos_val = manos(herramientas_val); // Mano cercana en cada pose

    // Polea alta: viga arriba y cable que baja hasta la mano
    if (tipo_val === 'polea' && patrones_polea_alta.includes(datos_val.patron))
    {
        const ancla_val: Punto = [manos_val[0][0], 18]; // Polea sobre la mano inicial

        return (
            <>
                {columna(herramientas_val, 152, 12, datos_val.esfuerzo)}
                <line x1={162} y1={14} x2={ancla_val[0]} y2={14} className="fig-poste" />
                <circle cx={ancla_val[0]} cy={ancla_val[1]} r={4} className="fig-maquina" />
                {herramientas_val.cable(ancla_val, manos_val)}
                {banco(datos_val.patron, herramientas_val)}
            </>
        );
    }

    // Polea baja al frente
    if (tipo_val === 'polea')
    {
        return (
            <>
                {columna(herramientas_val, 158, 56, datos_val.esfuerzo)}
                <circle cx={150} cy={140} r={4} className="fig-maquina" />
                {herramientas_val.cable([150, 140], manos_val)}
                {banco(datos_val.patron, herramientas_val)}
            </>
        );
    }

    // Barra: disco en las manos, o en los hombros en la sentadilla
    const carga_val = datos_val.patron === 'sentadilla' ? herramientas_val.puntos(posicion_hombro) : manos_val; // Dónde va la barra

    return (
        <>
            {banco(datos_val.patron, herramientas_val)}
            {datos_val.implemento === 'barra' ? herramientas_val.seguir(carga_val, <><circle r={16} className="fig-maquina" /><circle r={3} className="fig-pesa" /></>) : null}
        </>
    );
}

// Polea o peso libre delante del atleta: manija del cable o mancuerna en la mano
function frente_libre(datos_val: DatosFiguraEjercicio, tipo_val: TipoEscena, herramientas_val: HerramientasFigura)
{
    if (tipo_val === 'polea')
    {
        return herramientas_val.seguir(manos(herramientas_val), <rect x={-3} y={-6} width={6} height={12} rx={2} className="fig-maquina" />);
    }

    if (datos_val.implemento === 'mancuerna')
    {
        return herramientas_val.seguir(manos(herramientas_val), <><circle r={6} className="fig-maquina" /><circle r={2} className="fig-pesa" /></>);
    }

    return null;
}

// COMPONENTE PRINCIPAL
// Figura animada de un ejercicio del escáner, con su aparato, polea o peso libre
export default function FiguraMaquina({ datos, pose_fija }: PropsFiguraMaquina)
{
    const tipo_val = tipo_escena(datos); // Qué aparato se dibuja

    return (
        <FiguraAtleta
            figura={datos.figura}
            etiqueta={`Figura animada: ${datos.ejercicio}`}
            pose_fija={pose_fija}
            fondo={(herramientas_val) => tipo_val === 'maquina' ? fondo_maquina(datos.patron, herramientas_val, datos.esfuerzo) : fondo_libre(datos, tipo_val, herramientas_val)}
            frente={(herramientas_val) => tipo_val === 'maquina' ? frente_maquina(datos.patron, herramientas_val) : frente_libre(datos, tipo_val, herramientas_val)}
        />
    );
}
