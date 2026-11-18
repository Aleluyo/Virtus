'use client';

// IMPORTACIONES
import { useEffect, useState } from 'react'; // Preferencia de movimiento reducido
import { figuras_hyrox, medidas_figura, posicion_mano } from '@/datos/figuras_hyrox'; // Poses y medidas de la figura
import type { EscenaFigura, Extremidad, PoseFigura } from '@/datos/figuras_hyrox'; // Tipos de la figura

// TIPOS
interface PropsFiguraEstacion
{
    escena: EscenaFigura;
    etiqueta: string;
    pose_fija?: number; // Índice de pose estática (vista previa y movimiento reducido)
}

interface Animacion
{
    activa: boolean;
    indice: number; // Pose usada cuando no hay animación
    duracion: number;
    tiempos: string; // keyTimes
    curvas: string; // keySplines
}

// VARIABLES
// Suavizado entre poses
const curva_val = '.45 0 .55 1';

// Suelo del lienzo
const suelo_y = 170;

// FUNCIONES
// Atributos de animación SMIL compartidos por todas las articulaciones
function atributos_smil(animacion_val: Animacion)
{
    return { dur: `${animacion_val.duracion}s`, keyTimes: animacion_val.tiempos, keySplines: animacion_val.curvas, calcMode: 'spline', repeatCount: 'indefinite' } as const;
}

// Clase base de un segmento del cuerpo; el lado lejano va atenuado
function clase_cuerpo(lejano_val: boolean)
{
    return `fig-seg fig-cuerpo${lejano_val ? ' fig-lejano' : ''}`;
}

// COMPONENTES
// Grupo que rota sobre su articulación (x, y) siguiendo los ángulos de cada pose
function Articulacion({ x = 0, y = 0, angulos, animacion, children }: { x?: number; y?: number; angulos: number[]; animacion: Animacion; children: React.ReactNode })
{
    return (
        <g transform={`translate(${x} ${y})`}>
            <g transform={`rotate(${angulos[animacion.indice]})`}>
                {animacion.activa ? <animateTransform attributeName="transform" type="rotate" values={angulos.join(';')} {...atributos_smil(animacion)} /> : null}
                {children}
            </g>
        </g>
    );
}

// Línea de un segmento desde la articulación hacia abajo; si el músculo trabaja, lleva encima su vientre en lima
function Segmento({ largo, grosor, activo, lejano, desde = 0 }: { largo: number; grosor: number; activo: boolean; lejano: boolean; desde?: number })
{
    const tramo_val = largo - desde; // Largo visible

    return (
        <>
            <line x1={0} y1={desde} x2={0} y2={largo} strokeWidth={grosor} className={clase_cuerpo(lejano)} />
            {activo ? <line x1={0} y1={desde + tramo_val * 0.22} x2={0} y2={desde + tramo_val * 0.78} strokeWidth={grosor - 2} className={`fig-seg fig-lima${lejano ? ' fig-lejano' : ''}`} /> : null}
        </>
    );
}

// COMPONENTE PRINCIPAL
// Figura animada de una estación de HYROX: atleta articulado con los músculos que trabaja en lima y el equipo de la estación
export default function FiguraEstacion({ escena, etiqueta, pose_fija }: PropsFiguraEstacion)
{
    const figura_val = figuras_hyrox[escena]; // Poses de la escena
    const poses_val = figura_val.poses; // Secuencia de poses
    const [reducido_val, set_reducido_val] = useState(false); // Movimiento reducido del sistema

    // Respeta prefers-reduced-motion: sin animación se muestra la pose más representativa
    useEffect(() =>
    {
        const consulta_val = window.matchMedia('(prefers-reduced-motion: reduce)'); // Preferencia del sistema
        const actualizar_val = () => set_reducido_val(consulta_val.matches);

        actualizar_val();
        consulta_val.addEventListener('change', actualizar_val);

        return () => consulta_val.removeEventListener('change', actualizar_val);
    }, []);

    const animacion_val: Animacion = {
        activa: pose_fija === undefined && !reducido_val,
        indice: pose_fija ?? (reducido_val ? Math.min(1, poses_val.length - 1) : 0),
        duracion: figura_val.duracion,
        tiempos: poses_val.map((_, indice_val) => (indice_val / (poses_val.length - 1)).toFixed(4)).join(';'),
        curvas: poses_val.slice(1).map(() => curva_val).join(';'),
    }; // Ritmo de la animación
    const musculos_val = figura_val.musculos; // Segmentos resaltados
    const angulos = (lector_val: (pose_val: PoseFigura) => number) => poses_val.map(lector_val); // Ángulos de una articulación en cada pose
    const pose_actual = poses_val[animacion_val.indice]; // Pose estática

    // Pierna: muslo desde la cadera y espinilla desde la rodilla, con pie
    const pierna = (lector_val: (pose_val: PoseFigura) => Extremidad, lejano_val: boolean) => (
        <Articulacion angulos={angulos((pose_val) => lector_val(pose_val)[0])} animacion={animacion_val}>
            <Segmento largo={medidas_figura.muslo} grosor={11} activo={musculos_val.includes('muslo')} lejano={lejano_val} />
            <Articulacion y={medidas_figura.muslo} angulos={angulos((pose_val) => lector_val(pose_val)[1])} animacion={animacion_val}>
                <Segmento largo={medidas_figura.espinilla} grosor={8} activo={musculos_val.includes('pantorrilla')} lejano={lejano_val} />
                <line x1={0} y1={medidas_figura.espinilla} x2={7} y2={medidas_figura.espinilla + 1} strokeWidth={5} className={clase_cuerpo(lejano_val)} />
            </Articulacion>
        </Articulacion>
    );

    // Brazo: desde el hombro, con la carga de la estación en la mano
    const brazo = (lector_val: (pose_val: PoseFigura) => Extremidad, lejano_val: boolean) => (
        <Articulacion y={-medidas_figura.torso} angulos={angulos((pose_val) => lector_val(pose_val)[0])} animacion={animacion_val}>
            <Segmento largo={medidas_figura.brazo} grosor={7} activo={musculos_val.includes('brazo')} lejano={lejano_val} />
            <Articulacion y={medidas_figura.brazo} angulos={angulos((pose_val) => lector_val(pose_val)[1])} animacion={animacion_val}>
                <Segmento largo={medidas_figura.antebrazo} grosor={6} activo={musculos_val.includes('antebrazo')} lejano={lejano_val} />
                {escena === 'farmers' ? <g className={`fig-equipo${lejano_val ? ' fig-lejano' : ''}`}><path d="M -4 22 Q 0 16 4 22" fill="none" strokeWidth={2.5} /><circle cx={0} cy={30} r={7} /></g> : null}
                {escena === 'wall_balls' && !lejano_val ? <circle cx={4} cy={medidas_figura.antebrazo + 6} r={8} className="fig-balon" /> : null}
            </Articulacion>
        </Articulacion>
    );

    // Torso con su rotación; el contenido se dibuja en el marco del torso
    const torso = (contenido_val: React.ReactNode) => <Articulacion angulos={angulos((pose_val) => pose_val.torso)} animacion={animacion_val}>{contenido_val}</Articulacion>;

    // Línea animada de la mano de un brazo a un ancla fija (cables y cuerda)
    const cable = (ancla_x: number, ancla_y: number, lector_val: (pose_val: PoseFigura) => Extremidad, clase_val = 'fig-cable') =>
    {
        const manos_val = poses_val.map((pose_val) => posicion_mano(pose_val, lector_val(pose_val))); // Mano en cada pose
        const mano_actual = manos_val[animacion_val.indice]; // Mano estática

        return (
            <line x1={ancla_x} y1={ancla_y} x2={mano_actual[0]} y2={mano_actual[1]} className={clase_val}>
                {animacion_val.activa ? <animate attributeName="x2" values={manos_val.map((mano_val) => mano_val[0].toFixed(1)).join(';')} {...atributos_smil(animacion_val)} /> : null}
                {animacion_val.activa ? <animate attributeName="y2" values={manos_val.map((mano_val) => mano_val[1].toFixed(1)).join(';')} {...atributos_smil(animacion_val)} /> : null}
            </line>
        );
    };

    return (
        <svg className="fig-estacion" viewBox="0 0 200 200" role="img" aria-label={etiqueta}>
            {/* Suelo; en las estaciones con recorrido se desplaza */}
            <line x1={8} y1={suelo_y + 1} x2={192} y2={suelo_y + 1} className="fig-suelo" />
            {figura_val.avance ? (
                <line x1={8} y1={suelo_y + 7} x2={192} y2={suelo_y + 7} className="fig-suelo-marcas">
                    {animacion_val.activa ? <animate attributeName="stroke-dashoffset" from="0" to="28" dur={`${figura_val.duracion}s`} repeatCount="indefinite" /> : null}
                </line>
            ) : null}

            {/* Equipo de fondo */}
            {escena === 'skierg' ? <><rect x={150} y={28} width={16} height={142} rx={4} className="fig-maquina" /><rect x={144} y={160} width={30} height={10} rx={3} className="fig-maquina" /></> : null}
            {escena === 'skierg' ? cable(152, 36, (pose_val) => pose_val.brazo_b) : null}
            {escena === 'sled_push' ? <><rect x={150} y={136} width={42} height={30} rx={4} className="fig-maquina" /><line x1={156} y1={88} x2={156} y2={140} className="fig-poste" /><line x1={148} y1={166} x2={194} y2={166} className="fig-poste" /></> : null}
            {escena === 'sled_pull' ? <><rect x={170} y={142} width={26} height={24} rx={4} className="fig-maquina" />{cable(172, 152, (pose_val) => pose_val.brazo_b, 'fig-cuerda')}</> : null}
            {escena === 'remo' ? <><line x1={36} y1={156} x2={176} y2={156} className="fig-poste" /><rect x={128} y={140} width={8} height={24} rx={2} className="fig-maquina" /><circle cx={170} cy={140} r={16} className="fig-maquina" /><g transform="translate(170 140)"><line x1={-11} y1={0} x2={11} y2={0} className="fig-rueda">{animacion_val.activa ? <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="0.8s" repeatCount="indefinite" /> : null}</line></g>{cable(158, 140, (pose_val) => pose_val.brazo_b)}</> : null}
            {escena === 'wall_balls' ? <><rect x={160} y={14} width={12} height={156} className="fig-maquina" /><line x1={152} y1={30} x2={160} y2={30} className="fig-objetivo" /></> : null}

            {/* Atleta: lado lejano, torso y lado cercano */}
            <g transform={`translate(${pose_actual.x} ${pose_actual.y})`}>
                {animacion_val.activa ? <animateTransform attributeName="transform" type="translate" values={poses_val.map((pose_val) => `${pose_val.x} ${pose_val.y}`).join(';')} {...atributos_smil(animacion_val)} /> : null}
                {escena === 'remo' ? <rect x={-12} y={2} width={24} height={7} rx={2} className="fig-maquina" /> : null}
                {pierna((pose_val) => pose_val.pierna_b, true)}
                {torso(brazo((pose_val) => pose_val.brazo_b, true))}
                {pierna((pose_val) => pose_val.pierna_a, false)}
                {torso(<>
                    <g transform="scale(1 -1)"><Segmento desde={2} largo={medidas_figura.torso - 4} grosor={15} activo={musculos_val.includes('torso')} lejano={false} /></g>
                    <line x1={0} y1={-medidas_figura.torso} x2={1} y2={-medidas_figura.torso - 6} strokeWidth={6} className="fig-seg fig-cuerpo" />
                    <circle cx={2} cy={-medidas_figura.torso - 12} r={medidas_figura.cabeza} className="fig-cabeza" />
                    {escena === 'sandbag' ? <ellipse cx={-3} cy={-medidas_figura.torso + 2} rx={15} ry={7} className="fig-equipo" /> : null}
                    {brazo((pose_val) => pose_val.brazo_a, false)}
                </>)}
            </g>
            {escena === 'sled_pull' ? cable(172, 152, (pose_val) => pose_val.brazo_a, 'fig-cuerda') : null}
            {escena === 'skierg' ? cable(158, 36, (pose_val) => pose_val.brazo_a) : null}
        </svg>
    );
}
