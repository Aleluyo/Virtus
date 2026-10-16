'use client';

// IMPORTACIONES
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import GraficaHistorial from '@/componentes/graficas/GraficaHistorial'; // Tiempos totales
import { trazo_segmento } from '@/componentes/graficas/Dona'; // Segmento de dona
import { useInterfazHyrox } from '@/estado/useInterfazHyrox'; // Categoría elegida
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { datos_categoria, distribucion_tiempo, estado_roxzone, tiempo_total } from '@/lib/calculos_hyrox'; // Lógica de HYROX
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import { estaciones_hyrox } from '@/datos/estaciones_hyrox'; // Estaciones
import type { Simulacro } from '@/tipos/dominio'; // Simulacro

// TIPOS
interface PropsSimulacro
{
    simulacro: Simulacro;
}

// VARIABLES
// Color de cada estado de Roxzone
const colores_roxzone = { lenta: 'var(--color-peligro)', rapida: 'var(--color-acento)', normal: 'var(--color-texto-tenue)' };

// FUNCIONES
// Dona de carrera, estaciones y Roxzone con su leyenda (renderDonut de legacy)
function DonaTiempo({ simulacro }: PropsSimulacro)
{
    const { carrera, estaciones, roxzone } = distribucion_tiempo(simulacro); // Totales por bloque
    const total_val = carrera + estaciones + roxzone; // Tiempo total
    const segmentos_val = [
        { etiqueta: 'Carrera', valor: carrera, color: 'var(--color-acento)' },
        { etiqueta: 'Estaciones', valor: estaciones, color: 'var(--color-grafica-azul)' },
        { etiqueta: 'Roxzone', valor: roxzone, color: 'var(--color-texto-tenue)' },
    ]; // Segmentos de la dona
    let angulo_val = -Math.PI / 2; // Empieza arriba

    return (
        <>
            <svg viewBox="0 0 160 160" style={{ width: '100%' }} aria-label="Distribución del tiempo" role="img">
                {segmentos_val.map((segmento_val) =>
                {
                    const barrido_val = 2 * Math.PI * segmento_val.valor / total_val; // Ángulo del segmento
                    const inicio_val = angulo_val; // Ángulo inicial

                    angulo_val = angulo_val + barrido_val;

                    return <path key={segmento_val.etiqueta} d={trazo_segmento(58, 36, inicio_val, barrido_val)} fill={segmento_val.color} opacity=".82" />;
                })}
                <text x="80" y="74" fill="var(--color-texto)" fontSize="13" fontWeight="700" textAnchor="middle">{formatear_tiempo(total_val)}</text>
                <text x="80" y="88" fill="var(--color-texto-tenue)" fontSize="9" textAnchor="middle">Total</text>
            </svg>
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
                {segmentos_val.map((segmento_val) => (
                    <div key={segmento_val.etiqueta} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 10, height: 10, borderRadius: 2, background: segmento_val.color, flexShrink: 0 }} />
                        <span style={{ flex: 1, color: 'var(--color-texto-tenue)' }}>{segmento_val.etiqueta}</span>
                        <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{formatear_tiempo(segmento_val.valor)} <span style={{ color: 'var(--color-texto-tenue)', fontWeight: 400 }}>({Math.round(segmento_val.valor / total_val * 100)}%)</span></span>
                    </div>
                ))}
            </div>
        </>
    );
}

// Barras de Roxzone por transición: lenta en rojo, rápida en lima (renderRoxzoneBars de legacy)
function BarrasRoxzone({ simulacro }: PropsSimulacro)
{
    const maximo_val = Math.max(...simulacro.tiempos_roxzone); // Transición más lenta

    return (
        <div className="trend-row">
            {simulacro.tiempos_roxzone.map((segundos_val, indice_val) =>
            {
                const color_val = colores_roxzone[estado_roxzone(segundos_val)]; // Color según su estado

                return (
                    <div key={indice_val} className="trend-bar-item">
                        <span className="tbi-label" style={{ width: 80 }}>Tx {indice_val + 1} → St {indice_val + 1}</span>
                        <div className="trend-bar-wrap"><div className="trend-bar-fill" style={{ width: `${Math.round(segundos_val / maximo_val * 100)}%`, background: color_val }} /></div>
                        <span className="tbi-val" style={{ color: color_val }}>{segundos_val}s</span>
                    </div>
                );
            })}
        </div>
    );
}

// COMPONENTE PRINCIPAL
// Tendencias y progreso: historial, delta por estación vs. PR, distribución y Roxzone (#analytics de legacy)
export default function VistaAnalytics()
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const categoria_val = useInterfazHyrox((estado) => estado.categoria); // Categoría elegida

    if (!atleta_val)
    {
        return null;
    }

    const { lista, ultimo, record } = datos_categoria(atleta_val.datos.simulacros, categoria_val); // Simulacros de la categoría

    return (
        <section id="analytics">
            <EncabezadoVista antetitulo="HYROX · Analytics" titulo="Tendencias & Progreso" entradilla="Evolución histórica de tus marcas y estaciones críticas." />
            <div className="main-grid">
                <div className="stack">
                    <div className="card">
                        <p className="card-t">Evolución del tiempo total (últimos simulacros)</p>
                        <GraficaHistorial puntos={lista.slice().reverse().map((simulacro_val) => ({ fecha: simulacro_val.fecha, total_seg: tiempo_total(simulacro_val) }))} />
                    </div>
                    <div className="card">
                        <p className="card-t">Desglose por estación — delta vs. PR</p>
                        <div className="trend-row">
                            {ultimo && record ? estaciones_hyrox.map((estacion_val, indice_val) =>
                            {
                                const segundos_val = ultimo.tiempos_estaciones[indice_val]; // Tiempo actual
                                const record_seg = record.tiempos_estaciones[indice_val]; // Tiempo en el PR
                                const diferencia_val = segundos_val - record_seg; // Diferencia
                                const color_val = diferencia_val <= 0 ? 'var(--color-acento)' : 'var(--color-peligro)'; // Lima si iguala o mejora

                                return (
                                    <div key={estacion_val.numero} className="trend-bar-item">
                                        <span className="tbi-label">{estacion_val.nombre.split(' ').slice(0, 2).join(' ')}</span>
                                        <div className="trend-bar-wrap"><div className="trend-bar-fill" style={{ width: `${Math.min(100, Math.round(record_seg / segundos_val * 100))}%`, background: color_val }} /></div>
                                        <span className="tbi-val" style={{ color: color_val }}>{diferencia_val <= 0 ? '−' : '+'}{formatear_tiempo(Math.abs(diferencia_val))}</span>
                                    </div>
                                );
                            }) : null}
                        </div>
                    </div>
                </div>
                <div className="stack">
                    <div className="card" style={{ padding: 18 }}>
                        <p className="card-t">Distribución del tiempo total</p>
                        {ultimo ? <DonaTiempo simulacro={ultimo} /> : null}
                    </div>
                    <div className="card" style={{ padding: 18 }}>
                        <p className="card-t">Roxzone por transición</p>
                        {ultimo ? <BarrasRoxzone simulacro={ultimo} /> : null}
                    </div>
                </div>
            </div>
        </section>
    );
}
