// IMPORTACIONES
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos

// TIPOS
interface PuntoHistorial
{
    fecha: string;
    total_seg: number;
}

interface PropsGraficaHistorial
{
    puntos: PuntoHistorial[];
}

// VARIABLES
// Lienzo: ancho, alto y márgenes (izquierda, derecha, arriba, abajo)
const ancho_val = 480;
const alto_val = 170;
const margen_izq = 42;
const margen_der = 16;
const margen_arriba = 18;
const margen_abajo = 28;

// COMPONENTE PRINCIPAL
// Tiempo total de cada simulacro, del más antiguo al más reciente (renderHistoryChart de legacy)
export default function GraficaHistorial({ puntos }: PropsGraficaHistorial)
{
    if (puntos.length < 2)
    {
        return (
            <svg className="chart-svg" viewBox="0 0 480 180" aria-label="Historial de tiempos totales" role="img">
                <text x="240" y="90" fill="var(--color-texto-tenue)" fontSize="12" textAnchor="middle">Registra más simulacros para ver tendencias</text>
            </svg>
        );
    }

    const totales_val = puntos.map((punto_val) => punto_val.total_seg); // Tiempos totales
    const minimo_val = Math.min(...totales_val) - 90; // Límite rápido
    const maximo_val = Math.max(...totales_val) + 90; // Límite lento
    const pos_x = (indice_val: number) => margen_izq + indice_val * (ancho_val - margen_izq - margen_der) / (puntos.length - 1); // X del simulacro
    const pos_y = (total_val: number) => margen_arriba + (total_val - minimo_val) / (maximo_val - minimo_val) * (alto_val - margen_arriba - margen_abajo); // Y del tiempo
    const paso_val = Math.round((maximo_val - minimo_val) / 3 / 60) * 60; // Separación de las guías en minutos enteros
    const area_val = `M${pos_x(0).toFixed(1)},${alto_val - margen_abajo} ` + totales_val.map((total_val, indice_val) => `L${pos_x(indice_val).toFixed(1)},${pos_y(total_val).toFixed(1)}`).join(' ') + ` L${pos_x(puntos.length - 1).toFixed(1)},${alto_val - margen_abajo} Z`; // Relleno bajo la línea

    return (
        <svg className="chart-svg" viewBox="0 0 480 180" aria-label="Historial de tiempos totales" role="img">
            <defs>
                <linearGradient id="hg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-acento)" stopOpacity=".1" />
                    <stop offset="100%" stopColor="var(--color-acento)" stopOpacity="0" />
                </linearGradient>
            </defs>
            {[0, 1, 2, 3].map((paso_indice) =>
            {
                const tiempo_val = minimo_val + paso_indice * paso_val; // Tiempo de la guía

                return (
                    <g key={paso_indice}>
                        <line x1={margen_izq} y1={pos_y(tiempo_val).toFixed(1)} x2={ancho_val - margen_der} y2={pos_y(tiempo_val).toFixed(1)} stroke="var(--color-borde)" strokeWidth="1" />
                        <text x={margen_izq - 4} y={(pos_y(tiempo_val) + 4).toFixed(1)} fill="var(--color-texto-tenue)" fontSize="9" textAnchor="end">{formatear_tiempo(tiempo_val)}</text>
                    </g>
                );
            })}
            {puntos.map((punto_val, indice_val) => <text key={indice_val} x={pos_x(indice_val).toFixed(1)} y={alto_val + 6} fill="var(--color-texto-tenue)" fontSize="9" textAnchor="middle">{punto_val.fecha.slice(5)}</text>)}
            <path d={area_val} fill="url(#hg)" />
            <polyline points={totales_val.map((total_val, indice_val) => `${pos_x(indice_val).toFixed(1)},${pos_y(total_val).toFixed(1)}`).join(' ')} fill="none" stroke="var(--color-acento)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            {totales_val.map((total_val, indice_val) =>
            {
                const color_val = indice_val === puntos.length - 1 ? 'var(--color-acento)' : 'var(--color-texto-tenue)'; // El último en lima

                return (
                    <g key={indice_val}>
                        <circle cx={pos_x(indice_val).toFixed(1)} cy={pos_y(total_val).toFixed(1)} r="4" fill={color_val} stroke="var(--color-fondo)" strokeWidth="1.5" />
                        <text x={pos_x(indice_val).toFixed(1)} y={(pos_y(total_val) - 8).toFixed(1)} fill={color_val} fontSize="9" textAnchor="middle" fontWeight={indice_val === puntos.length - 1 ? 700 : 400}>{formatear_tiempo(total_val)}</text>
                    </g>
                );
            })}
        </svg>
    );
}
