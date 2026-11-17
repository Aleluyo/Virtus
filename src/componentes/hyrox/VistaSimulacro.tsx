'use client';

// IMPORTACIONES
import { Fragment, useState } from 'react'; // Fila de estación + fila de Roxzone, y campo del objetivo
import clsx from 'clsx'; // Composición de clases condicionales
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import GraficaPacing from '@/componentes/graficas/GraficaPacing'; // Ritmo por km
import { useInterfazHyrox } from '@/estado/useInterfazHyrox'; // Categoría y modo de comparación
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { guardar_objetivo } from '@/servicios/hyrox'; // Objetivo por categoría
import { datos_categoria, estado_roxzone, filas_comparacion, objetivo_categoria, objetivo_valido, puntos_fuertes, simulacro_referencia, texto_diferencia, tiempo_total } from '@/lib/calculos_hyrox'; // Lógica de HYROX
import { formatear_tiempo, parsear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import type { ModoComparacion } from '@/lib/calculos_hyrox'; // Modo de la tabla
import type { CategoriaHyrox } from '@/tipos/dominio'; // Categoría

// VARIABLES
// TIPOS
interface PropsCampoObjetivo
{
    categoria: CategoriaHyrox;
    objetivo_seg: number;
    definido: boolean;
    ultimo_seg: number | null;
}

// FUNCIONES
// Opciones de comparación: [valor, texto]; el objetivo muestra el tiempo meta de la categoría
function opciones_comparacion(objetivo_seg: number): [ModoComparacion, string][]
{
    return [
        ['anterior', 'vs. Simulacro Anterior'],
        ['pr', 'vs. Récord Personal (PR)'],
        ['objetivo', `vs. Objetivo (${formatear_tiempo(objetivo_seg)})`],
    ];
}

// Campo para fijar el tiempo objetivo de la categoría y lo que falta para lograrlo
function CampoObjetivo({ categoria, objetivo_seg, definido, ultimo_seg }: PropsCampoObjetivo)
{
    const [texto_val, set_texto_val] = useState(formatear_tiempo(objetivo_seg)); // h:mm:ss capturado
    const [guardando_val, set_guardando_val] = useState(false); // Escritura en Supabase en curso
    const segundos_val = parsear_tiempo(texto_val); // Objetivo capturado en segundos
    const invalido_val = !objetivo_valido(segundos_val); // Fuera de formato o de rango
    const diferencia_val = ultimo_seg == null ? null : ultimo_seg - objetivo_seg; // Lo que falta (o sobra) con el último simulacro

    // Guarda el objetivo capturado
    async function manejar_guardar(evento_val: React.FormEvent<HTMLFormElement>)
    {
        evento_val.preventDefault();

        if (guardando_val || invalido_val)
        {
            return;
        }

        set_guardando_val(true);
        await guardar_objetivo(categoria, segundos_val);
        set_guardando_val(false);
    }

    return (
        <form className="vs-item" style={{ marginBottom: 14, gap: 12, flexWrap: 'wrap' }} noValidate onSubmit={manejar_guardar}>
            <div>
                <div className="vk">Objetivo {categoria}{definido ? '' : ' · por defecto'}</div>
                <div className="vv">{diferencia_val == null ? 'Registra un simulacro completo' : diferencia_val <= 0 ? `Logrado por ${formatear_tiempo(-diferencia_val)}` : `Te faltan ${formatear_tiempo(diferencia_val)}`}</div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input className={clsx('st-row-input', invalido_val && 'is-invalid')} style={{ width: 96 }} type="text" inputMode="numeric" placeholder="1:15:00" aria-label={`Tiempo objetivo ${categoria} (h:mm:ss)`} aria-invalid={invalido_val || undefined} value={texto_val} onChange={(evento) => set_texto_val(evento.target.value)} />
                <button type="submit" className="btn btn-primary btn-sm" disabled={guardando_val || invalido_val || segundos_val === objetivo_seg}>{guardando_val ? 'Guardando…' : 'Guardar'}</button>
            </div>
        </form>
    );
}

// Clase de color de una diferencia: más rápido en lima, más lento en rojo
function estilo_diferencia(diferencia_seg: number)
{
    return diferencia_seg < 0 ? 'good' : diferencia_seg > 0 ? 'bad' : '';
}

// COMPONENTE PRINCIPAL
// Estación por estación: tabla comparativa, pacing por km y puntos fuertes (#simulacro de legacy)
export default function VistaSimulacro()
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const categoria_val = useInterfazHyrox((estado) => estado.categoria); // Categoría elegida
    const modo_val = useInterfazHyrox((estado) => estado.comparacion); // Contra qué se compara

    if (!atleta_val)
    {
        return null;
    }

    const { ultimo, anterior, record } = datos_categoria(atleta_val.datos.simulacros, categoria_val); // Simulacros de la categoría
    const objetivo_seg = objetivo_categoria(atleta_val.datos.metas_hyrox, categoria_val); // Tiempo meta de la categoría
    const filas_val = ultimo ? filas_comparacion(ultimo, simulacro_referencia(modo_val, ultimo, anterior, record), modo_val, objetivo_seg) : []; // Tabla

    return (
        <section id="simulacro">
            <EncabezadoVista antetitulo="HYROX · Desglose" titulo="Estación por Estación" entradilla="Compara tu rendimiento actual contra tus marcas anteriores." />
            <div className="main-grid">
                <div>
                    <div className="sec-head">
                        <h2>Desglose de sesión</h2>
                        <div className="select-wrap" style={{ minWidth: 196 }}>
                            <select aria-label="Comparar contra" value={modo_val} onChange={(evento) => useInterfazHyrox.setState({ comparacion: evento.target.value as ModoComparacion })}>
                                {opciones_comparacion(objetivo_seg).map(([valor_val, texto_val]) => <option key={valor_val} value={valor_val}>{texto_val}</option>)}
                            </select>
                        </div>
                    </div>
                    {modo_val === 'objetivo' ? <CampoObjetivo key={`${categoria_val}:${objetivo_seg}`} categoria={categoria_val} objetivo_seg={objetivo_seg} definido={atleta_val.datos.metas_hyrox?.[categoria_val] != null} ultimo_seg={ultimo ? tiempo_total(ultimo) : null} /> : null}
                    <div className="table-wrap">
                        <table>
                            <thead>
                                <tr><th>#</th><th>Estación / Carrera</th><th>Tiempo Sesión</th><th>Δ</th><th>Ritmo / Pace</th></tr>
                            </thead>
                            <tbody>
                                {filas_val.length ? filas_val.map((fila_val) => (fila_val.roxzone_seg == null ? (
                                    <tr key={fila_val.clave}>
                                        <td className="muted" style={{ fontSize: 11, fontWeight: 600 }}>{fila_val.clave}</td>
                                        <td><div className="st-name">{fila_val.nombre}</div><div className="st-sub">{fila_val.detalle}</div></td>
                                        <td className="tnum">{formatear_tiempo(fila_val.tiempo_seg)}</td>
                                        <td className={clsx('tnum', estilo_diferencia(fila_val.diferencia_seg))}>{texto_diferencia(fila_val.diferencia_seg)}</td>
                                        <td className="tnum muted">{fila_val.ritmo}</td>
                                    </tr>
                                ) : (
                                    <Fragment key={fila_val.clave}>
                                        <tr className={clsx(fila_val.critica && 'hot')}>
                                            <td className="muted">{fila_val.clave}</td>
                                            <td><div className="st-name">{fila_val.nombre}</div><div className="st-sub">{fila_val.detalle}</div></td>
                                            <td className="tnum">{formatear_tiempo(fila_val.tiempo_seg)}</td>
                                            <td className={clsx('tnum', estilo_diferencia(fila_val.diferencia_seg))}>{texto_diferencia(fila_val.diferencia_seg)}</td>
                                            <td className="tnum muted">{fila_val.ritmo}</td>
                                        </tr>
                                        <tr className="rox-row">
                                            <td />
                                            <td colSpan={4}>⟶ Roxzone: <b>{fila_val.roxzone_seg}s</b>{estado_roxzone(fila_val.roxzone_seg) === 'lenta' ? ' ⚠' : ''}{estado_roxzone(fila_val.roxzone_seg) === 'rapida' ? ' ✓' : ''}</td>
                                        </tr>
                                    </Fragment>
                                ))) : (
                                    <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--color-texto-tenue)', padding: '32px 16px' }}>Sin datos registrados para esta categoría</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
                <div className="stack">
                    <div className="card" style={{ padding: 18 }}>
                        <p className="card-t">Pacing de Carrera por km</p>
                        <div style={{ display: 'flex', gap: 14, fontSize: 11, color: 'var(--color-texto-tenue)', marginBottom: 10 }}>
                            <span><span style={{ display: 'inline-block', width: 12, height: 3, background: 'var(--color-acento)', borderRadius: 2, marginRight: 5, verticalAlign: 'middle' }} />Sesión actual</span>
                            <span><span style={{ display: 'inline-block', width: 12, height: 0, borderTop: '2px dashed var(--color-borde)', marginRight: 5, verticalAlign: 'middle' }} />PR</span>
                        </div>
                        {ultimo ? <GraficaPacing splits={ultimo.splits_carrera} splits_record={(record ?? ultimo).splits_carrera} /> : <svg className="chart-svg" viewBox="0 0 280 170" aria-label="Gráfico de pacing por kilómetro" role="img" />}
                    </div>
                    <div className="card" style={{ padding: 18 }}>
                        <p className="card-t">Puntos Fuertes vs. A Mejorar</p>
                        <div className="vs-list">
                            {ultimo ? puntos_fuertes(ultimo, anterior).map((punto_val) => (
                                <div key={punto_val.etiqueta} className="vs-item">
                                    <div><div className="vk">{punto_val.etiqueta}</div><div className="vv">{punto_val.valor}</div></div>
                                    <span className={`badge ${punto_val.estilo}`}>{punto_val.insignia}</span>
                                </div>
                            )) : null}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
