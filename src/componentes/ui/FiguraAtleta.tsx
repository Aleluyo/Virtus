'use client';

// IMPORTACIONES
import { useEffect, useState } from 'react'; // Preferencia de movimiento reducido
import { medidas_figura } from '@/lib/figuras'; // Medidas de los segmentos
import type { Extremidad, Figura, PoseFigura, Punto } from '@/lib/figuras'; // Tipos de la figura

// TIPOS
interface Animacion
{
    activa: boolean;
    indice: number; // Pose usada cuando no hay animación
    duracion: number;
    tiempos: string; // keyTimes
    curvas: string; // keySplines
}

// Lo que reciben las funciones que dibujan los aparatos
export interface HerramientasFigura
{
    poses: readonly PoseFigura[];
    activa: boolean; // false con pose fija o movimiento reducido
    puntos: (calcular_val: (pose_val: PoseFigura) => Punto) => Punto[]; // Un punto por pose
    cable: (ancla_val: Punto, puntos_val: readonly Punto[], clase_val?: string) => React.ReactNode; // Línea de un ancla fija a un punto que se mueve
    seguir: (puntos_val: readonly Punto[], contenido_val: React.ReactNode) => React.ReactNode; // Grupo que se traslada con el ritmo de la figura
}

interface PropsFiguraAtleta
{
    figura: Figura;
    etiqueta: string;
    pose_fija?: number; // Índice de pose estática (vista previa y pruebas)
    clase?: string;
    fondo?: (herramientas_val: HerramientasFigura) => React.ReactNode; // Aparatos detrás del atleta
    frente?: (herramientas_val: HerramientasFigura) => React.ReactNode; // Aparatos delante del atleta
    en_cadera?: React.ReactNode; // Se mueve con la cadera (asiento que rueda)
    en_hombro?: React.ReactNode; // Marco del torso, entre la cabeza y el brazo cercano
    en_mano?: (lejano_val: boolean) => React.ReactNode; // Marco del antebrazo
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

// Lista de puntos para values de SMIL
function valores_puntos(puntos_val: readonly Punto[], separador_val: string)
{
    return puntos_val.map((punto_val) => `${punto_val[0].toFixed(1)}${separador_val}${punto_val[1].toFixed(1)}`);
}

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
// Atleta articulado visto de lado que repite un ejercicio en bucle, con los músculos que trabaja en lima y los aparatos que le pasen
export default function FiguraAtleta({ figura, etiqueta, pose_fija, clase = 'fig-estacion', fondo, frente, en_cadera, en_hombro, en_mano }: PropsFiguraAtleta)
{
    const poses_val = figura.poses; // Secuencia de poses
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
        duracion: figura.duracion,
        tiempos: poses_val.map((_, indice_val) => (indice_val / (poses_val.length - 1)).toFixed(4)).join(';'),
        curvas: poses_val.slice(1).map(() => curva_val).join(';'),
    }; // Ritmo de la animación
    const musculos_val = figura.musculos; // Segmentos resaltados
    const angulos = (lector_val: (pose_val: PoseFigura) => number) => poses_val.map(lector_val); // Ángulos de una articulación en cada pose
    const pose_actual = poses_val[animacion_val.indice]; // Pose estática

    const herramientas_val: HerramientasFigura = {
        poses: poses_val,
        activa: animacion_val.activa,
        puntos: (calcular_val) => poses_val.map(calcular_val),
        cable: (ancla_val, puntos_val, clase_val = 'fig-cable') =>
        {
            const punto_actual = puntos_val[animacion_val.indice]; // Extremo estático

            return (
                <line x1={ancla_val[0]} y1={ancla_val[1]} x2={punto_actual[0]} y2={punto_actual[1]} className={clase_val}>
                    {animacion_val.activa ? <animate attributeName="x2" values={puntos_val.map((punto_val) => punto_val[0].toFixed(1)).join(';')} {...atributos_smil(animacion_val)} /> : null}
                    {animacion_val.activa ? <animate attributeName="y2" values={puntos_val.map((punto_val) => punto_val[1].toFixed(1)).join(';')} {...atributos_smil(animacion_val)} /> : null}
                </line>
            );
        },
        seguir: (puntos_val, contenido_val) => (
            <g transform={`translate(${valores_puntos([puntos_val[animacion_val.indice]], ' ')[0]})`}>
                {animacion_val.activa ? <animateTransform attributeName="transform" type="translate" values={valores_puntos(puntos_val, ' ').join(';')} {...atributos_smil(animacion_val)} /> : null}
                {contenido_val}
            </g>
        ),
    }; // Ayudas para dibujar aparatos sincronizados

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

    // Brazo: desde el hombro, con lo que lleve en la mano
    const brazo = (lector_val: (pose_val: PoseFigura) => Extremidad, lejano_val: boolean) => (
        <Articulacion y={-medidas_figura.torso} angulos={angulos((pose_val) => lector_val(pose_val)[0])} animacion={animacion_val}>
            <Segmento largo={medidas_figura.brazo} grosor={7} activo={musculos_val.includes('brazo')} lejano={lejano_val} />
            {/* Deltoide: el arranque del brazo, antes del vientre del bíceps o tríceps */}
            {musculos_val.includes('deltoide') ? <line x1={0} y1={1} x2={0} y2={6} strokeWidth={9} className={`fig-seg fig-lima${lejano_val ? ' fig-lejano' : ''}`} /> : null}
            <Articulacion y={medidas_figura.brazo} angulos={angulos((pose_val) => lector_val(pose_val)[1])} animacion={animacion_val}>
                <Segmento largo={medidas_figura.antebrazo} grosor={6} activo={musculos_val.includes('antebrazo')} lejano={lejano_val} />
                {en_mano?.(lejano_val)}
            </Articulacion>
        </Articulacion>
    );

    // Torso con su rotación; el contenido se dibuja en el marco del torso
    const torso = (contenido_val: React.ReactNode) => <Articulacion angulos={angulos((pose_val) => pose_val.torso)} animacion={animacion_val}>{contenido_val}</Articulacion>;

    return (
        <svg className={clase} viewBox="0 0 200 200" role="img" aria-label={etiqueta}>
            {/* Suelo; en los ejercicios con recorrido se desplaza */}
            <line x1={8} y1={suelo_y + 1} x2={192} y2={suelo_y + 1} className="fig-suelo" />
            {figura.avance ? (
                <line x1={8} y1={suelo_y + 7} x2={192} y2={suelo_y + 7} className="fig-suelo-marcas">
                    {animacion_val.activa ? <animate attributeName="stroke-dashoffset" from="0" to="28" dur={`${figura.duracion}s`} repeatCount="indefinite" /> : null}
                </line>
            ) : null}

            {fondo?.(herramientas_val)}

            {/* Atleta: lado lejano, torso y lado cercano */}
            <g transform={`translate(${pose_actual.x} ${pose_actual.y})`}>
                {animacion_val.activa ? <animateTransform attributeName="transform" type="translate" values={poses_val.map((pose_val) => `${pose_val.x} ${pose_val.y}`).join(';')} {...atributos_smil(animacion_val)} /> : null}
                {en_cadera}
                {pierna((pose_val) => pose_val.pierna_b, true)}
                {torso(brazo((pose_val) => pose_val.brazo_b, true))}
                {pierna((pose_val) => pose_val.pierna_a, false)}
                {torso(<>
                    <g transform="scale(1 -1)"><Segmento desde={2} largo={medidas_figura.torso - 4} grosor={15} activo={musculos_val.includes('torso')} lejano={false} /></g>
                    {/* En el marco del torso +x es el frente: pecho adelante arriba, espalda atrás y glúteo detrás de la cadera */}
                    {musculos_val.includes('pecho') ? <line x1={4.5} y1={-40} x2={4.5} y2={-28} strokeWidth={5} className="fig-seg fig-lima" /> : null}
                    {musculos_val.includes('espalda') ? <line x1={-4.5} y1={-40} x2={-4.5} y2={-18} strokeWidth={5} className="fig-seg fig-lima" /> : null}
                    {musculos_val.includes('gluteo') ? <line x1={-5} y1={-3} x2={-5} y2={1} strokeWidth={10} className="fig-seg fig-lima" /> : null}
                    <line x1={0} y1={-medidas_figura.torso} x2={1} y2={-medidas_figura.torso - 6} strokeWidth={6} className="fig-seg fig-cuerpo" />
                    <circle cx={2} cy={-medidas_figura.torso - 12} r={medidas_figura.cabeza} className="fig-cabeza" />
                    {en_hombro}
                    {brazo((pose_val) => pose_val.brazo_a, false)}
                </>)}
            </g>

            {frente?.(herramientas_val)}
        </svg>
    );
}
