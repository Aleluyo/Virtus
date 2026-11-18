'use client';

// IMPORTACIONES
import FiguraAtleta from '@/componentes/ui/FiguraAtleta'; // Motor de la figura animada
import { figuras_hyrox } from '@/datos/figuras_hyrox'; // Poses de cada estación
import { medidas_figura, posicion_mano } from '@/lib/figuras'; // Medidas y mano para cables y cuerdas
import type { HerramientasFigura } from '@/componentes/ui/FiguraAtleta'; // Ayudas para dibujar aparatos
import type { EscenaFigura } from '@/datos/figuras_hyrox'; // Estaciones con figura

// TIPOS
interface PropsFiguraEstacion
{
    escena: EscenaFigura;
    etiqueta: string;
    pose_fija?: number; // Índice de pose estática (vista previa y movimiento reducido)
}

// FUNCIONES
// Cable o cuerda de un ancla a la mano lejana (b) o cercana (a)
function cable_mano(herramientas_val: HerramientasFigura, ancla_x: number, ancla_y: number, cercana_val: boolean, clase_val?: string)
{
    const manos_val = herramientas_val.puntos((pose_val) => posicion_mano(pose_val, cercana_val ? pose_val.brazo_a : pose_val.brazo_b)); // Mano en cada pose

    return herramientas_val.cable([ancla_x, ancla_y], manos_val, clase_val);
}

// Equipo de la estación detrás del atleta
function fondo_estacion(escena_val: EscenaFigura, herramientas_val: HerramientasFigura)
{
    return (
        <>
            {escena_val === 'skierg' ? <><rect x={150} y={28} width={16} height={142} rx={4} className="fig-maquina" /><rect x={144} y={160} width={30} height={10} rx={3} className="fig-maquina" /></> : null}
            {escena_val === 'skierg' ? cable_mano(herramientas_val, 152, 36, false) : null}
            {escena_val === 'sled_push' ? <><rect x={150} y={136} width={42} height={30} rx={4} className="fig-maquina" /><line x1={156} y1={88} x2={156} y2={140} className="fig-poste" /><line x1={148} y1={166} x2={194} y2={166} className="fig-poste" /></> : null}
            {escena_val === 'sled_pull' ? <><rect x={170} y={142} width={26} height={24} rx={4} className="fig-maquina" />{cable_mano(herramientas_val, 172, 152, false, 'fig-cuerda')}</> : null}
            {escena_val === 'remo' ? <><line x1={36} y1={156} x2={176} y2={156} className="fig-poste" /><rect x={128} y={140} width={8} height={24} rx={2} className="fig-maquina" /><circle cx={170} cy={140} r={16} className="fig-maquina" /><g transform="translate(170 140)"><line x1={-11} y1={0} x2={11} y2={0} className="fig-rueda">{herramientas_val.activa ? <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="0.8s" repeatCount="indefinite" /> : null}</line></g>{cable_mano(herramientas_val, 158, 140, false)}</> : null}
            {escena_val === 'wall_balls' ? <><rect x={160} y={14} width={12} height={156} className="fig-maquina" /><line x1={152} y1={30} x2={160} y2={30} className="fig-objetivo" /></> : null}
        </>
    );
}

// Cables y cuerdas que van delante del atleta (mano cercana)
function frente_estacion(escena_val: EscenaFigura, herramientas_val: HerramientasFigura)
{
    return (
        <>
            {escena_val === 'sled_pull' ? cable_mano(herramientas_val, 172, 152, true, 'fig-cuerda') : null}
            {escena_val === 'skierg' ? cable_mano(herramientas_val, 158, 36, true) : null}
        </>
    );
}

// Carga que lleva cada mano
function carga_mano(escena_val: EscenaFigura, lejano_val: boolean)
{
    return (
        <>
            {escena_val === 'farmers' ? <g className={`fig-equipo${lejano_val ? ' fig-lejano' : ''}`}><path d="M -4 22 Q 0 16 4 22" fill="none" strokeWidth={2.5} /><circle cx={0} cy={30} r={7} /></g> : null}
            {escena_val === 'wall_balls' && !lejano_val ? <circle cx={4} cy={medidas_figura.antebrazo + 6} r={8} className="fig-balon" /> : null}
        </>
    );
}

// COMPONENTE PRINCIPAL
// Figura animada de una estación de HYROX: atleta articulado con los músculos que trabaja en lima y el equipo de la estación
export default function FiguraEstacion({ escena, etiqueta, pose_fija }: PropsFiguraEstacion)
{
    return (
        <FiguraAtleta
            figura={figuras_hyrox[escena]}
            etiqueta={etiqueta}
            pose_fija={pose_fija}
            fondo={(herramientas_val) => fondo_estacion(escena, herramientas_val)}
            frente={(herramientas_val) => frente_estacion(escena, herramientas_val)}
            en_cadera={escena === 'remo' ? <rect x={-12} y={2} width={24} height={7} rx={2} className="fig-maquina" /> : null}
            en_hombro={escena === 'sandbag' ? <ellipse cx={-3} cy={-medidas_figura.torso + 2} rx={15} ry={7} className="fig-equipo" /> : null}
            en_mano={(lejano_val) => carga_mano(escena, lejano_val)}
        />
    );
}
