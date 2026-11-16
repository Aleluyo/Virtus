// IMPORTACIONES
import { formatear_numero } from '@/lib/formato'; // Kilómetros
import { formatear_fecha } from '@/lib/fechas'; // Fechas de cada salida
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import type { PuntoTiempo } from '@/lib/calculos_running'; // Puntos de la evolución

// TIPOS
interface PropsGraficaTiempos
{
    puntos: PuntoTiempo[];
    distancia: string;
}

// VARIABLES
// Lienzo: ancho, alto y márgenes (izquierda, derecha, arriba, abajo)
const ancho_val = 560;
const alto_val = 200;
const margen_izq = 52;
const margen_der = 14;
const margen_arriba = 16;
const margen_abajo = 26;

// FUNCIONES
// "12 oct" para el eje y los títulos
function etiqueta_dia(fecha_val: string)
{
    const fecha_item = new Date(fecha_val + 'T00:00:00'); // Fecha local

    return `${fecha_item.getDate()} ${fecha_item.toLocaleDateString('es-MX', { month: 'short' }).replace('.', '')}`;
}

// COMPONENTE PRINCIPAL
// Línea de tiempos absolutos en una distancia; más arriba = más rápido
export default function GraficaTiempos({ puntos, distancia }: PropsGraficaTiempos)
{
    if (puntos.length < 2)
    {
        return <p className="small muted">Registra al menos dos carreras de {distancia} o más para ver tu evolución de tiempos.</p>;
    }

    const tiempos_val = puntos.map((punto_val) => punto_val.segundos); // Tiempos estimados
    const holgura_val = Math.max(10, (Math.max(...tiempos_val) - Math.min(...tiempos_val)) * 0.15); // Aire vertical
    const minimo_val = Math.min(...tiempos_val) - holgura_val; // Límite rápido
    const maximo_val = Math.max(...tiempos_val) + holgura_val; // Límite lento
    const paso_x = (ancho_val - margen_izq - margen_der) / (puntos.length - 1); // Separación entre salidas
    const pos_x = (indice_val: number) => margen_izq + indice_val * paso_x; // X de la salida
    const pos_y = (segundos_val: number) => margen_arriba + (segundos_val - minimo_val) / (maximo_val - minimo_val) * (alto_val - margen_arriba - margen_abajo); // Y del tiempo
    const linea_val = puntos.map((punto_val, indice_val) => `${indice_val ? 'L' : 'M'}${pos_x(indice_val).toFixed(1)} ${pos_y(punto_val.segundos).toFixed(1)}`).join(' '); // Trazo continuo
    const area_val = `M${pos_x(0).toFixed(1)} ${alto_val - margen_abajo} ` + puntos.map((punto_val, indice_val) => `L${pos_x(indice_val).toFixed(1)} ${pos_y(punto_val.segundos).toFixed(1)}`).join(' ') + ` L${pos_x(puntos.length - 1).toFixed(1)} ${alto_val - margen_abajo} Z`; // Relleno bajo la línea
    const primera_val = puntos[0]; // Salida más antigua
    const ultima_val = puntos[puntos.length - 1]; // Salida más reciente
    const diferencia_val = ultima_val.segundos - primera_val.segundos; // Cambio total
    const salto_val = Math.max(1, Math.ceil(puntos.length / 6)); // Cada cuántas salidas se rotula el eje
    const mejor_val = puntos.reduce((mejor_item, punto_val) => (punto_val.segundos < mejor_item.segundos ? punto_val : mejor_item)); // Mejor tiempo

    return (
        <>
            <svg className="chart-svg" viewBox={`0 0 ${ancho_val} ${alto_val}`} role="img" aria-label={`Tiempos estimados en ${distancia} de las últimas ${puntos.length} salidas`}>
                <defs>
                    <linearGradient id="tg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--color-acento)" stopOpacity=".18" />
                        <stop offset="100%" stopColor="var(--color-acento)" stopOpacity="0" />
                    </linearGradient>
                </defs>
                {[minimo_val + holgura_val, (minimo_val + maximo_val) / 2, maximo_val - holgura_val].map((segundos_val) => (
                    <g key={segundos_val}>
                        <line x1={margen_izq} x2={ancho_val - margen_der} y1={pos_y(segundos_val)} y2={pos_y(segundos_val)} stroke="var(--color-borde)" />
                        <text x={margen_izq - 6} y={pos_y(segundos_val) + 3} fill="var(--color-texto-tenue)" fontSize="10" textAnchor="end">{formatear_tiempo(segundos_val)}</text>
                    </g>
                ))}
                <path d={area_val} fill="url(#tg)" />
                <path d={linea_val} fill="none" stroke="var(--color-acento)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                {puntos.map((punto_val, indice_val) => (
                    <circle key={punto_val.id} cx={pos_x(indice_val)} cy={pos_y(punto_val.segundos)} r={indice_val === puntos.length - 1 ? 5.5 : 3.5} fill={indice_val === puntos.length - 1 ? 'var(--color-acento)' : 'var(--color-fondo)'} stroke="var(--color-acento)" strokeWidth="2">
                        <title>{`${formatear_fecha(punto_val.fecha)} · ${punto_val.titulo}: ${formatear_tiempo(punto_val.segundos)} estimado (${formatear_numero(punto_val.km, 1)} km)`}</title>
                    </circle>
                ))}
                {puntos.map((punto_val, indice_val) => (indice_val % salto_val === 0 || indice_val === puntos.length - 1 ? (
                    <text key={punto_val.id} x={pos_x(indice_val)} y={alto_val - 6} fill={indice_val === puntos.length - 1 ? 'var(--color-texto)' : 'var(--color-texto-tenue)'} fontSize="10" textAnchor="middle">{indice_val === puntos.length - 1 ? 'Última' : etiqueta_dia(punto_val.fecha)}</text>
                ) : null))}
            </svg>
            <p className="small muted" style={{ marginTop: 10 }}>
                {Math.abs(diferencia_val) < 5
                    ? `Tu tiempo en ${distancia} se mantiene estable entre estas salidas.`
                    : diferencia_val < 0
                        ? <>Has mejorado <b className="lime">{formatear_tiempo(Math.abs(diferencia_val))}</b> en {distancia} desde el {formatear_fecha(primera_val.fecha)}.</>
                        : <>Tu tiempo en {distancia} subió <b className="w">{formatear_tiempo(diferencia_val)}</b> desde el {formatear_fecha(primera_val.fecha)}.</>}
                {' '}Mejor marca: <b className="w">{formatear_tiempo(mejor_val.segundos)}</b> ({formatear_fecha(mejor_val.fecha)}).
            </p>
        </>
    );
}
