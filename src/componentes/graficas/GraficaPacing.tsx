'use client';

// IMPORTACIONES
import { useState } from 'react'; // Punto bajo el cursor
import { formatear_ritmo } from '@/lib/formato_tiempo'; // Ritmo m:ss

// TIPOS
interface PropsGraficaPacing
{
    splits: number[];
    splits_record: number[];
}

// VARIABLES
// Lienzo: ancho, alto y márgenes (izquierda, derecha, arriba, abajo)
const ancho_val = 280;
const alto_val = 150;
const margen_izq = 32;
const margen_der = 10;
const margen_arriba = 12;
const margen_abajo = 22;
const ritmos_guia = [240, 260, 280, 300]; // Líneas de 4:00 a 5:00 /km

// COMPONENTE PRINCIPAL
// Ritmo por km de la sesión contra el PR, con globo al pasar el cursor (renderPaceChart de legacy)
export default function GraficaPacing({ splits, splits_record }: PropsGraficaPacing)
{
    const [activo_val, set_activo_val] = useState<number | null>(null); // Km bajo el cursor
    const todos_val = [...splits, ...splits_record]; // Todos los ritmos
    const minimo_val = Math.min(...todos_val) - 6; // Límite rápido
    const maximo_val = Math.max(...todos_val) + 6; // Límite lento
    const pos_x = (indice_val: number) => margen_izq + indice_val * (ancho_val - margen_izq - margen_der) / (splits.length - 1); // X del km
    const pos_y = (ritmo_val: number) => margen_arriba + (ritmo_val - minimo_val) / (maximo_val - minimo_val) * (alto_val - margen_arriba - margen_abajo); // Y del ritmo
    const puntos_texto = (lista_val: number[]) => lista_val.map((ritmo_val, indice_val) => `${pos_x(indice_val).toFixed(1)},${pos_y(ritmo_val).toFixed(1)}`).join(' '); // Puntos de una polilínea
    const area_val = `M${pos_x(0).toFixed(1)},${alto_val - margen_abajo} ` + splits.map((ritmo_val, indice_val) => `L${pos_x(indice_val).toFixed(1)},${pos_y(ritmo_val).toFixed(1)}`).join(' ') + ` L${pos_x(splits.length - 1).toFixed(1)},${alto_val - margen_abajo} Z`; // Relleno bajo la línea

    return (
        <svg className="chart-svg" viewBox={`0 0 ${ancho_val} ${alto_val + 10}`} aria-label="Gráfico de pacing por kilómetro" role="img">
            <defs>
                <linearGradient id="ag" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-acento)" stopOpacity=".2" />
                    <stop offset="100%" stopColor="var(--color-acento)" stopOpacity="0" />
                </linearGradient>
            </defs>
            {ritmos_guia.filter((ritmo_val) => pos_y(ritmo_val) >= margen_arriba - 2 && pos_y(ritmo_val) <= alto_val - margen_abajo + 2).map((ritmo_val) => (
                <g key={ritmo_val}>
                    <line x1={margen_izq} y1={pos_y(ritmo_val).toFixed(1)} x2={ancho_val - margen_der} y2={pos_y(ritmo_val).toFixed(1)} stroke="var(--color-borde)" strokeWidth="1" />
                    <text x={margen_izq - 4} y={(pos_y(ritmo_val) + 4).toFixed(1)} fill="var(--color-texto-tenue)" fontSize="9" textAnchor="end">{formatear_ritmo(ritmo_val)}</text>
                </g>
            ))}
            {splits.map((_, indice_val) => <text key={indice_val} x={pos_x(indice_val).toFixed(1)} y={alto_val + 2} fill="var(--color-texto-tenue)" fontSize="9" textAnchor="middle">{indice_val + 1}km</text>)}
            <path d={area_val} fill="url(#ag)" />
            <polyline points={puntos_texto(splits_record)} fill="none" stroke="var(--color-borde)" strokeWidth="1.5" strokeDasharray="4 3" strokeLinecap="round" />
            <polyline points={puntos_texto(splits)} fill="none" stroke="var(--color-acento)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            {splits.map((ritmo_val, indice_val) => (
                <circle
                    key={indice_val}
                    className="chart-dot"
                    cx={pos_x(indice_val).toFixed(1)}
                    cy={pos_y(ritmo_val).toFixed(1)}
                    r={activo_val === indice_val ? 5 : 3.5}
                    fill="var(--color-acento)"
                    stroke="var(--color-fondo)"
                    strokeWidth="1.5"
                    onMouseEnter={() => set_activo_val(indice_val)}
                    onMouseLeave={() => set_activo_val(null)}
                />
            ))}
            {activo_val != null ? (
                <g style={{ pointerEvents: 'none' }}>
                    <rect x={pos_x(activo_val) - 22} y={pos_y(splits[activo_val]) - 30} width="52" height="24" rx="5" fill="var(--color-elevado)" stroke="var(--color-borde)" strokeWidth="1" />
                    <text x={pos_x(activo_val) - 16} y={pos_y(splits[activo_val]) - 19} fill="var(--color-texto-tenue)" fontSize="9">km {activo_val + 1}</text>
                    <text x={pos_x(activo_val) - 16} y={pos_y(splits[activo_val]) - 8} fill="var(--color-acento)" fontSize="11" fontWeight="700">{formatear_ritmo(splits[activo_val])}/km</text>
                </g>
            ) : null}
        </svg>
    );
}
