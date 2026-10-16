// IMPORTACIONES
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos

// TIPOS
interface PuntoRitmo
{
    lunes: Date;
    ritmo: number | null;
    cantidad: number;
}

interface PropsGraficaRitmo
{
    puntos: PuntoRitmo[];
}

// VARIABLES
// Lienzo: ancho, alto y márgenes (izquierda, derecha, arriba, abajo)
const ancho_val = 560;
const alto_val = 200;
const margen_izq = 46;
const margen_der = 14;
const margen_arriba = 16;
const margen_abajo = 26;

// FUNCIONES
// "12 oct" para el eje y los títulos
function etiqueta_semana(lunes_val: Date)
{
    return `${lunes_val.getDate()} ${lunes_val.toLocaleDateString('es-MX', { month: 'short' }).replace('.', '')}`;
}

// Promedio de una lista
function promedio(valores_val: number[])
{
    return valores_val.reduce((suma_val, valor_val) => suma_val + valor_val, 0) / valores_val.length;
}

// COMPONENTE PRINCIPAL
// Línea del ritmo medio por semana; más arriba = más rápido (paceChart de legacy)
export default function GraficaRitmo({ puntos }: PropsGraficaRitmo)
{
    const ritmos_val = puntos.flatMap((punto_val) => (punto_val.ritmo ? [punto_val.ritmo] : [])); // Semanas con ritmo

    if (ritmos_val.length < 2)
    {
        return <p className="small muted">Registra carreras en al menos dos semanas para ver tu evolución.</p>;
    }

    const minimo_val = Math.min(...ritmos_val) - 8; // Límite rápido
    const maximo_val = Math.max(...ritmos_val) + 8; // Límite lento
    const pos_x = (indice_val: number) => margen_izq + indice_val * (ancho_val - margen_izq - margen_der) / 11; // X de la semana
    const pos_y = (ritmo_val: number) => margen_arriba + (ritmo_val - minimo_val) / (maximo_val - minimo_val) * (alto_val - margen_arriba - margen_abajo); // Y del ritmo
    const validos_val = puntos.flatMap((punto_val, indice_val) => (punto_val.ritmo ? [{ indice: indice_val, ritmo: punto_val.ritmo }] : [])); // Puntos con dato
    let linea_val = ''; // Trazo con cortes en semanas sin carreras
    let trazando_val = false; // El trazo sigue abierto

    // Une semanas consecutivas con dato
    puntos.forEach((punto_val, indice_val) =>
    {
        if (!punto_val.ritmo)
        {
            trazando_val = false;

            return;
        }

        linea_val = linea_val + `${trazando_val ? 'L' : 'M'}${pos_x(indice_val).toFixed(1)} ${pos_y(punto_val.ritmo).toFixed(1)} `;
        trazando_val = true;
    });

    const area_val = `M${pos_x(validos_val[0].indice)} ${alto_val - margen_abajo} ` + validos_val.map((punto_val) => `L${pos_x(punto_val.indice).toFixed(1)} ${pos_y(punto_val.ritmo).toFixed(1)}`).join(' ') + ` L${pos_x(validos_val[validos_val.length - 1].indice)} ${alto_val - margen_abajo} Z`; // Relleno bajo la línea
    const mitad_val = Math.floor(ritmos_val.length / 2); // Corte entre inicio y final
    const diferencia_val = promedio(ritmos_val.slice(mitad_val)) - promedio(ritmos_val.slice(0, Math.ceil(ritmos_val.length / 2))); // Cambio de ritmo

    return (
        <>
            <svg className="chart-svg" viewBox={`0 0 ${ancho_val} ${alto_val}`} role="img" aria-label="Ritmo promedio por semana en las últimas 12 semanas">
                <defs>
                    <linearGradient id="pg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--color-acento)" stopOpacity=".18" />
                        <stop offset="100%" stopColor="var(--color-acento)" stopOpacity="0" />
                    </linearGradient>
                </defs>
                {[minimo_val + 8, (minimo_val + maximo_val) / 2, maximo_val - 8].map((ritmo_val) => (
                    <g key={ritmo_val}>
                        <line x1={margen_izq} x2={ancho_val - margen_der} y1={pos_y(ritmo_val)} y2={pos_y(ritmo_val)} stroke="var(--color-borde)" />
                        <text x={margen_izq - 6} y={pos_y(ritmo_val) + 3} fill="var(--color-texto-tenue)" fontSize="10" textAnchor="end">{formatear_tiempo(ritmo_val)}</text>
                    </g>
                ))}
                <path d={area_val} fill="url(#pg)" />
                <path d={linea_val} fill="none" stroke="var(--color-acento)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                {puntos.map((punto_val, indice_val) => (punto_val.ritmo ? (
                    <circle key={indice_val} cx={pos_x(indice_val)} cy={pos_y(punto_val.ritmo)} r={indice_val === 11 ? 5.5 : 3.5} fill={indice_val === 11 ? 'var(--color-acento)' : 'var(--color-fondo)'} stroke="var(--color-acento)" strokeWidth="2">
                        <title>{`Semana del ${etiqueta_semana(punto_val.lunes)}: ${formatear_tiempo(punto_val.ritmo)} /km · ${punto_val.cantidad} carreras`}</title>
                    </circle>
                ) : null))}
                {puntos.map((punto_val, indice_val) => (indice_val % 2 === 1 || indice_val === 11 ? (
                    <text key={indice_val} x={pos_x(indice_val)} y={alto_val - 6} fill={indice_val === 11 ? 'var(--color-texto)' : 'var(--color-texto-tenue)'} fontSize="10" textAnchor="middle">{indice_val === 11 ? 'Esta sem.' : etiqueta_semana(punto_val.lunes)}</text>
                ) : null))}
            </svg>
            <p className="small muted" style={{ marginTop: 10 }}>
                {Math.abs(diferencia_val) < 3
                    ? 'Tu ritmo se mantiene estable en las últimas 12 semanas.'
                    : <>En las últimas semanas tu ritmo es {formatear_tiempo(Math.abs(diferencia_val))} /km {diferencia_val < 0 ? <b className="lime">más rápido</b> : <b style={{ color: 'var(--color-peligro)' }}>más lento</b>} que al inicio del periodo.</>}
            </p>
        </>
    );
}
