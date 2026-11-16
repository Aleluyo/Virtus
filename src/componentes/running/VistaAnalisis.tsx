'use client';

// IMPORTACIONES
import { useState } from 'react'; // Distancia de la evolución de tiempos
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import { Selector } from '@/componentes/ui/CampoFormulario'; // Selector de mes
import Dona from '@/componentes/graficas/Dona'; // Km por tipo
import GraficaRitmo from '@/componentes/graficas/GraficaRitmo'; // Ritmo por semana
import GraficaTiempos from '@/componentes/graficas/GraficaTiempos'; // Tiempos por distancia
import KpiDashboard from '@/componentes/running/KpiDashboard'; // Indicador
import { useInterfazRunning } from '@/estado/useInterfazRunning'; // Meses comparados
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { carreras_entre, estadisticas_mes, evolucion_tiempos, mejor_tiempo_distancia, meses_analisis, nombre_distancia, ritmo_12_semanas, sumar_carreras, tendencia_4_semanas, texto_ritmo } from '@/lib/calculos_running'; // Lógica de running
import { clave_fecha, dia_semana, fecha_de_clave, formatear_fecha, lunes_de, sumar_dias } from '@/lib/fechas'; // Fechas
import { capitalizar, formatear_numero } from '@/lib/formato'; // Formato de texto
import { formatear_duracion, formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import { distancias_carrera, nombres_dias } from '@/datos/running'; // Distancias y días
import type { Carrera } from '@/tipos/dominio'; // Tipo de carrera

// TIPOS
type EstadisticasMes = ReturnType<typeof estadisticas_mes>;

interface PropsBarrasHorizontales
{
    filas: [string, number][];
    resaltadas: number[];
}

// VARIABLES
// Filas de la comparación de meses: [métrica, clave, formato, dirección]
const filas_comparacion: [string, keyof EstadisticasMes, (valor_val: number) => string, number][] = [
    ['Kilómetros', 'km', (valor_val) => formatear_numero(valor_val, 1) + ' km', 1],
    ['Carreras', 'cantidad', (valor_val) => formatear_numero(valor_val), 1],
    ['Tiempo', 'tiempo_seg', formatear_duracion, 1],
    ['Ritmo medio', 'ritmo', (valor_val) => formatear_tiempo(valor_val) + ' /km', -1],
    ['Calorías ≈', 'calorias', (valor_val) => formatear_numero(valor_val) + ' kcal', 1],
    ['Carrera más larga', 'mas_larga', (valor_val) => formatear_numero(valor_val, 1) + ' km', 1],
];

// FUNCIONES
// Nombre de un mes "AAAA-MM" ("Octubre de 2026" por defecto) (mName de legacy)
function nombre_mes(clave_mes: string, opciones_val: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' })
{
    const [anio_val, mes_val] = clave_mes.split('-').map(Number); // Año y mes

    return capitalizar(new Date(anio_val, mes_val - 1, 1).toLocaleDateString('es-MX', opciones_val).replace('.', ''));
}

// Diferencia entre dos valores con su color: [texto, estilo] (dl de legacy)
function diferencia(valor_a: number | null, valor_b: number | null, formato_val: (valor_val: number) => string, direccion_val: number): [string, string]
{
    if (valor_a == null || valor_b == null)
    {
        return ['—', ''];
    }

    const resta_val = valor_a - valor_b; // Diferencia

    if (Math.abs(resta_val) < 1e-9)
    {
        return ['=', ''];
    }

    return [`${resta_val > 0 ? '+' : '−'}${formato_val(Math.abs(resta_val))}`, resta_val * direccion_val > 0 ? 'good' : 'bad'];
}

// Frase que resume la comparación de meses (insight de legacy)
function resumen_meses(mes_a: string, mes_b: string, datos_a: EstadisticasMes, datos_b: EstadisticasMes, es_actual: boolean, hoy_val: Date)
{
    const nombre_a = nombre_mes(mes_a, { month: 'long' }).toLowerCase(); // Mes A
    const nombre_b = nombre_mes(mes_b, { month: 'long' }).toLowerCase(); // Mes B

    if (!datos_b.km)
    {
        return <>En {nombre_b} no registraste carreras.</>;
    }

    const resta_val = datos_a.km - datos_b.km; // Diferencia de km
    const porcentaje_val = Math.round(Math.abs(resta_val) / datos_b.km * 100); // Diferencia relativa
    const dias_mes = new Date(hoy_val.getFullYear(), hoy_val.getMonth() + 1, 0).getDate() - hoy_val.getDate(); // Días que faltan del mes
    const resta_ritmo = datos_a.ritmo && datos_b.ritmo ? datos_a.ritmo - datos_b.ritmo : 0; // Diferencia de ritmo

    return (
        <>
            En {nombre_a} {es_actual ? 'llevas' : 'corriste'} <b>{formatear_numero(Math.abs(resta_val), 1)} km {resta_val >= 0 ? 'más' : 'menos'}</b> que en {nombre_b} ({resta_val >= 0 ? '+' : '−'}{porcentaje_val} %){es_actual ? `, y aún quedan ${dias_mes} días` : ''}.
            {Math.abs(resta_ritmo) >= 3 ? ` Tu ritmo medio fue ${formatear_tiempo(Math.abs(resta_ritmo))} /km ${resta_ritmo < 0 ? 'más rápido' : 'más lento'}.` : ''}
        </>
    );
}

// Barras horizontales con etiqueta y valor; las resaltadas van en lima (.trend-row de legacy)
function BarrasHorizontales({ filas, resaltadas }: PropsBarrasHorizontales)
{
    const maximo_val = Math.max(...filas.map((fila_val) => fila_val[1]), 1); // Valor más alto

    return (
        <div className="trend-row">
            {filas.map(([etiqueta_val, valor_val], indice_val) => (
                <div key={etiqueta_val} className="trend-bar-item">
                    <span className="tbi-label">{etiqueta_val}</span>
                    <div className="trend-bar-wrap"><div className="trend-bar-fill" style={{ width: `${valor_val / maximo_val * 100}%`, background: resaltadas.includes(indice_val) ? 'var(--color-acento)' : 'var(--color-texto-tenue)' }} /></div>
                    <span className="tbi-val">{formatear_numero(valor_val)}</span>
                </div>
            ))}
        </div>
    );
}

// Carreras por día de la semana y las 3 semanas con más carreras
function constancia(carreras_val: Carrera[], hoy_val: Date)
{
    const recientes_val = carreras_entre(carreras_val, sumar_dias(lunes_de(hoy_val), -77), sumar_dias(hoy_val, 1)); // Últimas 12 semanas
    const por_dia = [0, 0, 0, 0, 0, 0, 0]; // Carreras por día
    const por_semana: Record<string, Carrera[]> = {}; // Carreras por lunes

    // Cuenta por día de la semana
    for (const carrera_val of recientes_val)
    {
        por_dia[dia_semana(fecha_de_clave(carrera_val.fecha))]++;
    }

    // Agrupa todas las carreras por semana
    for (const carrera_val of carreras_val)
    {
        const lunes_val = clave_fecha(lunes_de(fecha_de_clave(carrera_val.fecha))); // Semana de la carrera

        (por_semana[lunes_val] ??= []).push(carrera_val);
    }

    const mejores_semanas = Object.entries(por_semana)
        .map(([lunes_val, lista_val]) => ({ lunes: lunes_val, ...sumar_carreras(lista_val) }))
        .sort((a_val, b_val) => b_val.cantidad - a_val.cantidad || b_val.km - a_val.km)
        .slice(0, 3); // Semanas más constantes

    return { recientes: recientes_val.length, por_dia: por_dia, mejores_semanas: mejores_semanas };
}

// COMPONENTE PRINCIPAL
// Análisis del rendimiento: mejores marcas, comparación de meses, tendencias, constancia, calorías y tipos (VIEWS.analisis de legacy)
export default function VistaAnalisis()
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const hoy_val = useHoy(); // Fecha de referencia
    const mes_a_elegido = useInterfazRunning((estado) => estado.mes_a); // Mes A elegido
    const mes_b_elegido = useInterfazRunning((estado) => estado.mes_b); // Mes B elegido
    const [distancia_val, set_distancia_val] = useState<number>(distancias_carrera[0][0]); // Distancia de la evolución de tiempos

    if (!atleta_val)
    {
        return null;
    }

    const carreras_val = atleta_val.datos.carreras; // Carreras del atleta

    if (!carreras_val.length)
    {
        return (
            <section id="analisis">
                <EncabezadoVista antetitulo="Running · Analytics" titulo="Análisis del rendimiento" />
                <div className="card"><p className="small muted">Registra algunas carreras para ver tu análisis.</p></div>
            </section>
        );
    }

    const mes_actual = clave_fecha(hoy_val).slice(0, 7); // Mes en curso
    const meses_val = meses_analisis(carreras_val, hoy_val); // Meses elegibles
    const mes_a = mes_a_elegido && meses_val.includes(mes_a_elegido) ? mes_a_elegido : meses_val[0]; // Mes A
    const mes_b = mes_b_elegido && meses_val.includes(mes_b_elegido) ? mes_b_elegido : meses_val[1]; // Mes B
    const datos_a = estadisticas_mes(carreras_val, mes_a); // Totales del mes A
    const datos_b = estadisticas_mes(carreras_val, mes_b); // Totales del mes B
    const tendencia_val = tendencia_4_semanas(carreras_val, hoy_val); // Últimas 4 semanas vs. anteriores
    const constancia_val = constancia(carreras_val, hoy_val); // Días y semanas constantes
    const puntos_tiempo = evolucion_tiempos(carreras_val, distancia_val); // Tiempos de la distancia elegida
    const hay_estimadas = puntos_tiempo.some((punto_val) => punto_val.km > distancia_val * 1.05); // Carreras más largas estimadas
    const maximo_dia = Math.max(...constancia_val.por_dia); // Más carreras en un día
    const dia_top = constancia_val.por_dia.indexOf(maximo_dia); // Día más constante
    const meses_6 = Array.from({ length: 6 }, (_, indice_val) =>
    {
        const clave_mes = clave_fecha(new Date(hoy_val.getFullYear(), hoy_val.getMonth() - 5 + indice_val, 1)).slice(0, 7); // Mes revisado

        return { clave: clave_mes, ...estadisticas_mes(carreras_val, clave_mes) };
    }); // Últimos 6 meses
    const calorias_6 = meses_6.reduce((suma_val, mes_val) => suma_val + mes_val.calorias, 0); // Calorías en 6 meses
    const carreras_6 = meses_6.reduce((suma_val, mes_val) => suma_val + mes_val.cantidad, 0); // Carreras en 6 meses
    const km_por_tipo: Record<string, number> = {}; // Km por tipo de carrera

    // Suma km por tipo
    for (const carrera_val of carreras_val)
    {
        km_por_tipo[carrera_val.tipo] = (km_por_tipo[carrera_val.tipo] ?? 0) + carrera_val.km;
    }

    return (
        <section id="analisis">
            <EncabezadoVista
                antetitulo="Running · Analytics"
                titulo="Análisis del rendimiento"
                entradilla="Información para decidir tu próxima semana, no solo para mirar."
                derecha={(
                    <div className="pair" style={{ margin: 0, minWidth: 420 }}>
                        <Selector aria-label="Mes A" value={mes_a} onChange={(evento) => useInterfazRunning.setState({ mes_a: evento.target.value })}>
                            {meses_val.map((clave_mes) => <option key={clave_mes} value={clave_mes}>{nombre_mes(clave_mes)}</option>)}
                        </Selector>
                        <span className="muted small">vs</span>
                        <Selector aria-label="Mes B" value={mes_b} onChange={(evento) => useInterfazRunning.setState({ mes_b: evento.target.value })}>
                            {meses_val.map((clave_mes) => <option key={clave_mes} value={clave_mes}>{nombre_mes(clave_mes)}</option>)}
                        </Selector>
                    </div>
                )}
            />
            <div className="stats">
                {distancias_carrera.map(([distancia_val, nombre_val]) =>
                {
                    const mejor_val = mejor_tiempo_distancia(carreras_val, distancia_val); // Mejor marca

                    return (
                        <KpiDashboard
                            key={distancia_val}
                            etiqueta={`Mejor ${nombre_val}`}
                            valor={mejor_val ? formatear_tiempo(mejor_val.estimado_seg) : '—'}
                            nota={mejor_val
                                ? `${formatear_fecha(mejor_val.carrera.fecha)} · ${texto_ritmo(mejor_val.carrera.tiempo_seg, mejor_val.carrera.km)} /km${mejor_val.carrera.km > distancia_val * 1.05 ? ` · estimado de ${formatear_numero(mejor_val.carrera.km, 1)} km` : ''}`
                                : 'Sin carreras de esta distancia'}
                            estilo_nota={mejor_val ? 'good' : ''}
                        />
                    );
                })}
            </div>
            <div className="main-grid">
                <div className="stack">
                    <div className="card">
                        <p className="card-t">Comparación de meses</p>
                        <p className="insight">{resumen_meses(mes_a, mes_b, datos_a, datos_b, mes_a === mes_actual, hoy_val)}</p>
                        <div className="table-wrap">
                            <table className="cmp">
                                <thead>
                                    <tr>
                                        <th><span className="sr">Métrica</span></th>
                                        <th className="num">{nombre_mes(mes_a, { month: 'short', year: 'numeric' })}</th>
                                        <th className="num">{nombre_mes(mes_b, { month: 'short', year: 'numeric' })}</th>
                                        <th className="num">Diferencia</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filas_comparacion.map(([etiqueta_val, clave_val, formato_val, direccion_val]) =>
                                    {
                                        const [texto_val, estilo_val] = diferencia(datos_a[clave_val], datos_b[clave_val], formato_val, direccion_val); // Diferencia

                                        return (
                                            <tr key={clave_val}>
                                                <th scope="row">{etiqueta_val}</th>
                                                <td>{datos_a[clave_val] == null ? '—' : formato_val(datos_a[clave_val])}</td>
                                                <td>{datos_b[clave_val] == null ? '—' : formato_val(datos_b[clave_val])}</td>
                                                <td className={estilo_val}>{texto_val}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                    <div className="card">
                        <div className="card-head"><p className="card-t">Evolución del ritmo promedio · 12 semanas</p><span className="small muted">Más arriba = más rápido</span></div>
                        <GraficaRitmo puntos={ritmo_12_semanas(carreras_val, hoy_val)} />
                    </div>
                    <div className="card">
                        <div className="card-head">
                            <p className="card-t">Evolución de tiempos</p>
                            <Selector aria-label="Distancia de la evolución de tiempos" style={{ width: 170 }} value={distancia_val} onChange={(evento_val) => set_distancia_val(Number(evento_val.target.value))}>
                                {distancias_carrera.map(([km_val, nombre_val]) => <option key={km_val} value={km_val}>{nombre_val}</option>)}
                            </Selector>
                        </div>
                        <GraficaTiempos puntos={puntos_tiempo} distancia={nombre_distancia(distancia_val)} />
                        {hay_estimadas ? <p className="small muted" style={{ marginTop: 8 }}>Las carreras más largas se estiman a ritmo constante.</p> : null}
                    </div>
                    <div className="card">
                        <p className="card-t">Constancia · últimas 12 semanas</p>
                        <p className="insight" style={{ fontSize: 14 }}>
                            {constancia_val.recientes
                                ? <>Tu día más constante: <b>{nombres_dias[dia_top]}</b> ({maximo_dia} carrera{maximo_dia === 1 ? '' : 's'}).</>
                                : 'Sin carreras en las últimas 12 semanas.'}
                        </p>
                        <BarrasHorizontales filas={nombres_dias.map((dia_val, indice_val) => [dia_val, constancia_val.por_dia[indice_val]])} resaltadas={maximo_dia ? constancia_val.por_dia.flatMap((valor_val, indice_val) => (valor_val === maximo_dia ? [indice_val] : [])) : []} />
                        <p className="card-t" style={{ margin: '18px 0 8px' }}>Semanas con más constancia</p>
                        <div className="vs-list">
                            {constancia_val.mejores_semanas.map((semana_val) => (
                                <div key={semana_val.lunes} className="vs-item">
                                    <div><div className="vk">Semana del {formatear_fecha(semana_val.lunes)}</div><div className="vv">{semana_val.cantidad} carreras</div></div>
                                    <span className="vr">{formatear_numero(semana_val.km, 1)} km</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                <div className="stack">
                    <div className="card">
                        <p className="card-t">Mejoras y retrocesos</p>
                        <p className="small muted" style={{ marginBottom: 12 }}>Últimas 4 semanas vs. las 4 anteriores · <b className="w">{tendencia_val.mejoras} mejora{tendencia_val.mejoras === 1 ? '' : 's'}</b>, <b className="w">{tendencia_val.retrocesos} retroceso{tendencia_val.retrocesos === 1 ? '' : 's'}</b></p>
                        <div className="vs-list">
                            {tendencia_val.filas.map((fila_val) => (
                                <div key={fila_val.etiqueta} className="vs-item">
                                    <div><div className="vk">{fila_val.etiqueta}</div><div className="vv tnum">{fila_val.previa == null ? '—' : fila_val.formato(fila_val.previa)} → {fila_val.actual == null ? '—' : fila_val.formato(fila_val.actual)}</div></div>
                                    <span className={`badge ${fila_val.veredicto[1]}`}>{fila_val.veredicto[0]}</span>
                                </div>
                            ))}
                        </div>
                        <p className="advice">{tendencia_val.consejo}</p>
                    </div>
                    <div className="card">
                        <p className="card-t">Calorías estimadas por mes</p>
                        <p className="insight" style={{ fontSize: 14 }}>≈ <b>{formatear_numero(calorias_6)} kcal</b> en 6 meses{carreras_6 ? ` · ≈ ${formatear_numero(calorias_6 / carreras_6)} kcal por carrera` : ''}.</p>
                        <BarrasHorizontales filas={meses_6.map((mes_val) => [nombre_mes(mes_val.clave, { month: 'long' }), mes_val.calorias])} resaltadas={[5]} />
                    </div>
                    <div className="card">
                        <p className="card-t">Kilómetros por tipo de carrera</p>
                        <Dona valores={km_por_tipo} />
                    </div>
                </div>
            </div>
        </section>
    );
}
