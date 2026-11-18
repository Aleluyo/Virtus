'use client';

// IMPORTACIONES
import { useState } from 'react'; // Categoría elegida
import clsx from 'clsx'; // Composición de clases condicionales
import GraficaHistorial from '@/componentes/graficas/GraficaHistorial'; // Tiempos totales
import GrupoChips from '@/componentes/ui/GrupoChips'; // Categoría
import NotasCoach from '@/componentes/coaching/NotasCoach'; // Indicaciones por estación
import { RejillaKpi } from '@/componentes/ui/Kpi'; // Indicadores
import KpiDashboard from '@/componentes/running/KpiDashboard'; // Indicador del dashboard
import { datos_categoria, es_completo, estaciones_hechas, promedio_roxzone, rama_reciente, texto_diferencia, texto_km, tiempo_total, volumen_mes } from '@/lib/calculos_hyrox'; // Lógica de HYROX
import { formatear_fecha, formatear_fecha_anio } from '@/lib/fechas'; // Fechas
import { formatear_numero, plural } from '@/lib/formato'; // Formato de texto
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import { categorias_hyrox, estaciones_hyrox } from '@/datos/estaciones_hyrox'; // Categorías y estaciones
import type { CategoriaHyrox, UsuarioAtleta, UsuarioCoach } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsPestanaHyrox
{
    atleta: UsuarioAtleta;
    coach: UsuarioCoach;
    hoy: Date;
}

// FUNCIONES
// Nombre corto de una estación ("SkiErg 1000m", "Sled Push")
function nombre_corto(nombre_val: string)
{
    return nombre_val.split(' ').slice(0, 2).join(' ');
}

// COMPONENTE PRINCIPAL
// Pestaña HYROX de la ficha: resumen, evolución, estaciones contra su mejor marca y registros (solo lectura)
export default function PestanaHyrox({ atleta, coach, hoy }: PropsPestanaHyrox)
{
    const simulacros_val = atleta.datos.simulacros; // Simulacros y bloques del cliente
    const reciente_val = simulacros_val.slice().sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha))[0]?.categoria ?? null; // Categoría del registro más reciente
    const [categoria_elegida, set_categoria_elegida] = useState<CategoriaHyrox | null>(null); // Categoría elegida por el coach
    const usadas_val = categorias_hyrox.filter((categoria_val) => simulacros_val.some((simulacro_val) => simulacro_val.categoria === categoria_val)); // Categorías con registros
    const categoria_val = categoria_elegida && usadas_val.includes(categoria_elegida) ? categoria_elegida : reciente_val ?? 'Open'; // Categoría mostrada
    const { todos, lista, ultimo, anterior, record } = datos_categoria(simulacros_val, categoria_val); // Registros de la categoría
    const delta_val = ultimo && anterior ? tiempo_total(ultimo) - tiempo_total(anterior) : null; // Diferencia con el anterior
    const mes_val = volumen_mes(todos, hoy, atleta.datos.carreras); // Volumen del mes, con sus carreras sueltas
    const parciales_val = todos.length - lista.length; // Bloques parciales

    return (
        <>
            <div className="row between wrap" style={{ marginBottom: 16, gap: 12 }}>
                <p className="card-t" style={{ margin: 0 }}>HYROX de {atleta.nombre.split(' ')[0]}</p>
                <div className="row wrap" style={{ gap: 10 }}>
                    {usadas_val.length > 1 ? <GrupoChips chico opciones={usadas_val} valor={categoria_val} etiqueta_aria="Categoría" al_cambiar={(valor_nuevo) => set_categoria_elegida(valor_nuevo as CategoriaHyrox)} /> : null}
                    <span className="tag neon">{plural(lista.length, 'simulacro', 'simulacros')}{parciales_val ? ` · ${plural(parciales_val, 'bloque parcial', 'bloques parciales')}` : ''} · {categoria_val} {rama_reciente(todos)}</span>
                </div>
            </div>
            <RejillaKpi columnas={4}>
                <KpiDashboard etiqueta="Último simulacro" valor={ultimo ? formatear_tiempo(tiempo_total(ultimo)) : '—'} nota={ultimo ? formatear_fecha_anio(ultimo.fecha) : 'Sin simulacros completos'} />
                <KpiDashboard etiqueta="Delta vs. anterior" valor={delta_val == null ? '—' : texto_diferencia(delta_val)} nota={delta_val == null ? 'Necesita 2 simulacros' : delta_val < 0 ? 'Mejora' : delta_val > 0 ? 'Más lento' : 'Sin cambio'} />
                <KpiDashboard etiqueta="Mejor marca (PR)" valor={record ? formatear_tiempo(tiempo_total(record)) : '—'} nota={record ? formatear_fecha_anio(record.fecha) : 'Sin simulacros completos'} />
                <KpiDashboard etiqueta="Volumen del mes" valor={<>{texto_km(mes_val.carrera_km)}<small>km</small></>} nota={`${plural(mes_val.registros, 'registro', 'registros')}${mes_val.carreras ? ` + ${plural(mes_val.carreras, 'carrera', 'carreras')}` : ''} ·${formatear_numero(mes_val.sled_kg)} kg sled · ${formatear_numero(mes_val.erg_m)} m ergs`} />
            </RejillaKpi>

            <div className="grid2" style={{ marginTop: 20, alignItems: 'start', gap: 20 }}>
                <div>
                    <p className="card-t">Evolución del tiempo total</p>
                    <GraficaHistorial puntos={lista.slice().reverse().map((simulacro_val) => ({ fecha: simulacro_val.fecha, total_seg: tiempo_total(simulacro_val) }))} />
                </div>
                <div>
                    <p className="card-t">Último simulacro · estación por estación vs. PR</p>
                    {ultimo && record ? (
                        <ul className="rut-list">
                            {estaciones_hyrox.map((estacion_val, indice_val) =>
                            {
                                const diferencia_val = ultimo.tiempos_estaciones[indice_val] - record.tiempos_estaciones[indice_val]; // Contra su mejor simulacro

                                return (
                                    <li key={estacion_val.numero}>
                                        <div className="rl-t"><span><b>{nombre_corto(estacion_val.nombre)}:</b> {formatear_tiempo(ultimo.tiempos_estaciones[indice_val])}</span><span className={clsx('tag', diferencia_val <= 0 && 'neon')}>{texto_diferencia(diferencia_val)}</span></div>
                                    </li>
                                );
                            })}
                            <li><div className="rl-t"><span><b>Roxzone promedio:</b> {promedio_roxzone(ultimo)} s por transición</span></div></li>
                        </ul>
                    ) : <p className="empty">Aún no hay un simulacro completo para comparar.</p>}
                </div>
            </div>

            <div style={{ marginTop: 24 }}>
                <p className="card-t">Simulacros y bloques registrados</p>
                {todos.length ? (
                    <ul className="rut-list">
                        {todos.map((simulacro_val) => (
                            <li key={simulacro_val.id}>
                                <div className="rl-t">
                                    <span><b>{formatear_tiempo(tiempo_total(simulacro_val))}</b> <span className="muted small">· {formatear_fecha(simulacro_val.fecha)} {simulacro_val.fecha.slice(0, 4)}</span></span>
                                    <span className={clsx('tag', simulacro_val.id === record?.id && 'neon')}>{simulacro_val.id === record?.id ? 'PR' : es_completo(simulacro_val) ? 'Completo' : `Parcial · ${estaciones_hechas(simulacro_val)}/8`}</span>
                                </div>
                                <div className="row wrap" style={{ gap: 8, marginTop: 8 }}>
                                    {estaciones_hyrox.map((estacion_val, indice_val) => (simulacro_val.tiempos_estaciones[indice_val] > 0 ? <span key={estacion_val.numero} className="tag">{nombre_corto(estacion_val.nombre)} {formatear_tiempo(simulacro_val.tiempos_estaciones[indice_val])}</span> : null))}
                                </div>
                                {simulacro_val.notas ? <small className="muted" style={{ display: 'block', marginTop: 6 }}>«{simulacro_val.notas}»</small> : null}
                            </li>
                        ))}
                    </ul>
                ) : <p className="empty">Este cliente aún no ha registrado simulacros.</p>}
            </div>

            <NotasCoach atleta={atleta} coach={coach} ejercicios={estaciones_hyrox.map((estacion_val) => estacion_val.nombre)} etiqueta="Estación" ayuda="Las ve en su panel HYROX y junto a cada estación cuando registra un simulacro. La general aparece en todas." ejemplo="Empuja el trineo con pasos cortos y la cadera baja…" />
        </>
    );
}
