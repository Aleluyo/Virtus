'use client';

// IMPORTACIONES
import FiguraAtleta from '@/componentes/ui/FiguraAtleta'; // Motor de la figura animada
import { avanzar, posicion_codo, posicion_hombro, posicion_mano, posicion_rodilla, posicion_tobillo } from '@/lib/figuras'; // Cinemática directa
import type { HerramientasFigura } from '@/componentes/ui/FiguraAtleta'; // Ayudas para dibujar aparatos
import type { DatosFiguraMaquina, EscenaMaquina } from '@/datos/figuras_maquinas'; // Figura de cada máquina
import type { PoseFigura, Punto } from '@/lib/figuras'; // Pose y puntos del lienzo

// TIPOS
interface PropsFiguraMaquina
{
    datos: DatosFiguraMaquina;
    pose_fija?: number; // Índice de pose estática (vista previa y pruebas)
}

// FUNCIONES
// Ángulo global de la espinilla cercana
function angulo_espinilla(pose_val: PoseFigura)
{
    return pose_val.pierna_a[0] + pose_val.pierna_a[1];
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

// Respaldo detrás de la espalda, girado con el torso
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
    const manos_val = herramientas_val.puntos((pose_val) => posicion_mano(pose_val, pose_val.brazo_a)); // Mano en cada pose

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

// Aparato detrás del atleta
function fondo_maquina(escena_val: EscenaMaquina, herramientas_val: HerramientasFigura, esfuerzo_val: readonly number[])
{
    const pose_inicial = herramientas_val.poses[0]; // Postura de partida
    const cadera_val: Punto = [pose_inicial.x, pose_inicial.y]; // Cadera sobre el asiento

    // Prensa 45°: riel en la línea de las piernas y plataforma con discos que sigue a los pies
    if (escena_val === 'prensa')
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
    if (escena_val === 'jalon')
    {
        const manos_val = herramientas_val.puntos((pose_val) => posicion_mano(pose_val, pose_val.brazo_a)); // Barra en cada pose

        return (
            <>
                {columna(herramientas_val, 152, 12, esfuerzo_val)}
                <line x1={162} y1={14} x2={86} y2={14} className="fig-poste" />
                <circle cx={86} cy={18} r={4} className="fig-maquina" />
                {herramientas_val.cable([86, 18], manos_val)}
                {asiento(cadera_val, 24)}
                <rect x={104} y={125} width={20} height={7} rx={3} className="fig-maquina" />
            </>
        );
    }

    // Remo en polea: banco largo, apoyo de pies, polea baja y columna
    if (escena_val === 'remo_polea')
    {
        const manos_val = herramientas_val.puntos((pose_val) => posicion_mano(pose_val, pose_val.brazo_a)); // Mano en cada pose

        return (
            <>
                {columna(herramientas_val, 158, 56, esfuerzo_val)}
                <circle cx={150} cy={140} r={4} className="fig-maquina" />
                {herramientas_val.cable([150, 140], manos_val)}
                <line x1={30} y1={156} x2={30} y2={170} className="fig-poste" />
                <line x1={112} y1={156} x2={112} y2={170} className="fig-poste" />
                <rect x={18} y={151} width={104} height={6} rx={2} className="fig-maquina" />
                <rect x={119} y={124} width={7} height={36} rx={2} className="fig-maquina" />
            </>
        );
    }

    // Smith: rieles verticales y disco que sube y baja con el hombro
    if (escena_val === 'smith')
    {
        const hombros_val = herramientas_val.puntos(posicion_hombro); // Barra sobre los hombros

        return (
            <>
                <line x1={30} y1={14} x2={162} y2={14} className="fig-poste" />
                <line x1={86} y1={14} x2={86} y2={170} className="fig-poste" />
                <line x1={106} y1={14} x2={106} y2={170} className="fig-poste" />
                {herramientas_val.seguir(hombros_val, <><circle r={18} className="fig-maquina" /><circle r={3} className="fig-pesa" /></>)}
            </>
        );
    }

    // Máquinas sentadas con respaldo y columna atrás
    return (
        <>
            {columna(herramientas_val, 14, 56, esfuerzo_val)}
            {respaldo(cadera_val, pose_inicial.torso)}
            {asiento(cadera_val, escena_val === 'extension' || escena_val === 'curl_femoral' ? 26 : 22)}
            {escena_val === 'press_pecho' ? manija(herramientas_val, [104, 40]) : null}
            {escena_val === 'press_hombro' ? manija(herramientas_val, [130, 120]) : null}
            {escena_val === 'contractora' ? herramientas_val.cable([posicion_hombro(pose_inicial)[0], posicion_hombro(pose_inicial)[1] - 30], herramientas_val.puntos((pose_val) => posicion_codo(pose_val, pose_val.brazo_a)), 'fig-palanca') : null}
            {escena_val === 'abductores' ? <rect x={108} y={166} width={20} height={4} rx={2} className="fig-maquina" /> : null}
        </>
    );
}

// Aparato delante del atleta (lo que toca el lado cercano)
function frente_maquina(escena_val: EscenaMaquina, herramientas_val: HerramientasFigura)
{
    const pose_inicial = herramientas_val.poses[0]; // Postura de partida

    // Barra del jalón en la mano
    if (escena_val === 'jalon')
    {
        return herramientas_val.seguir(herramientas_val.puntos((pose_val) => posicion_mano(pose_val, pose_val.brazo_a)), <line x1={-18} y1={0} x2={18} y2={0} className="fig-barra" />);
    }

    // Manija del remo
    if (escena_val === 'remo_polea')
    {
        return herramientas_val.seguir(herramientas_val.puntos((pose_val) => posicion_mano(pose_val, pose_val.brazo_a)), <rect x={-3} y={-6} width={6} height={12} rx={2} className="fig-maquina" />);
    }

    // Rodillos de extensión y curl femoral; el curl lleva además el apoyo sobre los muslos
    if (escena_val === 'extension' || escena_val === 'curl_femoral')
    {
        const rodilla_val = posicion_rodilla(pose_inicial, pose_inicial.pierna_a); // Rodilla fija

        return (
            <>
                {rodillo(herramientas_val, escena_val === 'extension')}
                {escena_val === 'curl_femoral' ? <rect x={rodilla_val[0] - 22} y={pose_inicial.y - 14} width={20} height={7} rx={3} className="fig-maquina" /> : null}
            </>
        );
    }

    // Almohadilla de la contractora en el codo
    if (escena_val === 'contractora')
    {
        return herramientas_val.seguir(herramientas_val.puntos((pose_val) => posicion_codo(pose_val, pose_val.brazo_a)), <rect x={-4} y={-10} width={8} height={20} rx={3} className="fig-maquina" />);
    }

    // Almohadilla de abductores por fuera de la rodilla
    if (escena_val === 'abductores')
    {
        return herramientas_val.seguir(herramientas_val.puntos((pose_val) => posicion_rodilla(pose_val, pose_val.pierna_a)), <rect x={-7} y={-7} width={12} height={14} rx={4} className="fig-maquina" />);
    }

    return null;
}

// COMPONENTE PRINCIPAL
// Figura animada del ejercicio principal de una máquina del escáner, con su aparato
export default function FiguraMaquina({ datos, pose_fija }: PropsFiguraMaquina)
{
    return (
        <FiguraAtleta
            figura={datos.figura}
            etiqueta={`Figura animada: ${datos.ejercicio}`}
            pose_fija={pose_fija}
            fondo={(herramientas_val) => fondo_maquina(datos.escena, herramientas_val, datos.esfuerzo)}
            frente={(herramientas_val) => frente_maquina(datos.escena, herramientas_val)}
        />
    );
}
