'use client';

// IMPORTACIONES
import { useState } from 'react'; // Modales abiertos
import Link from 'next/link'; // Navegación interna
import { useRouter } from 'next/navigation'; // Registrar un día pasado
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import GrupoPildoras from '@/componentes/ui/GrupoPildoras'; // Periodo del acumulado
import Medidor from '@/componentes/ui/Medidor'; // Barra de avance
import CalendarioCarreras from '@/componentes/running/CalendarioCarreras'; // Calendario del mes
import KpiDashboard from '@/componentes/running/KpiDashboard'; // Indicador
import ModalCarrera from '@/componentes/running/ModalCarrera'; // Detalle de carrera
import ModalCarrerasDia from '@/componentes/running/ModalCarrerasDia'; // Carreras de un mismo día
import ModalMetasKm from '@/componentes/running/ModalMetasKm'; // Metas de km
import ModalProgramar from '@/componentes/running/ModalProgramar'; // Programar carrera
import { IconoEditar, IconoMas } from '@/componentes/running/Iconos'; // Íconos
import { useInterfazRunning } from '@/estado/useInterfazRunning'; // Periodo y mes
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { carreras_entre, carreras_ordenadas, progreso_meta, proximas_carreras, rachas_semanales, sumar_carreras, texto_ritmo } from '@/lib/calculos_running'; // Lógica de running
import { formatear_fecha, formatear_fecha_larga, rango_periodo, sumar_dias } from '@/lib/fechas'; // Fechas
import { capitalizar, formatear_numero } from '@/lib/formato'; // Formato de texto
import { formatear_duracion, formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import type { PeriodoMeta } from '@/tipos/dominio'; // Periodo de meta

// TIPOS
type ModalAbierto = { tipo: 'carrera'; id: string } | { tipo: 'dia'; fecha: string } | { tipo: 'programar'; fecha: string | null } | { tipo: 'metas' } | null;

// VARIABLES
// Periodos del acumulado: [valor, texto]
const periodos_acumulado = [['semana', 'Semana'], ['mes', 'Mes'], ['anio', 'Año']] as const;

// COMPONENTE PRINCIPAL
// Mi actividad: metas de km, calendario, próximas salidas, racha y última carrera (VIEWS.actividad de legacy)
export default function VistaActividad()
{
    const router = useRouter(); // Navegación
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const hoy_val = useHoy(); // Fecha de referencia
    const periodo_val = useInterfazRunning((estado) => estado.periodo_acumulado); // Periodo del acumulado
    const mes_calendario = useInterfazRunning((estado) => estado.mes_calendario); // Mes del calendario
    const [modal_val, set_modal_val] = useState<ModalAbierto>(null); // Modal abierto

    if (!atleta_val)
    {
        return null;
    }

    const carreras_val = atleta_val.datos.carreras; // Carreras del atleta
    const rachas_val = rachas_semanales(carreras_val, hoy_val); // Semanas activas
    const ultimos_30 = sumar_carreras(carreras_entre(carreras_val, sumar_dias(hoy_val, -29), sumar_dias(hoy_val, 1))); // Últimos 30 días
    const previos_30 = sumar_carreras(carreras_entre(carreras_val, sumar_dias(hoy_val, -59), sumar_dias(hoy_val, -29))); // 30 días anteriores
    const diferencia_ritmo = ultimos_30.km && previos_30.km ? ultimos_30.tiempo_seg / ultimos_30.km - previos_30.tiempo_seg / previos_30.km : null; // Cambio de ritmo
    const proximas_val = proximas_carreras(carreras_val, atleta_val.datos.plan_carreras, atleta_val.disciplina, hoy_val, 3); // Próximas salidas
    const siguiente_val = proximas_val[0]; // La más cercana
    const ultima_val = carreras_ordenadas(carreras_val)[0]; // Última carrera
    const [inicio_val, fin_val] = rango_periodo(periodo_val, hoy_val); // Periodo elegido
    const suma_val = sumar_carreras(carreras_entre(carreras_val, inicio_val, fin_val)); // Acumulado
    const nombre_mes = hoy_val.toLocaleDateString('es-MX', { month: 'long' }); // Mes actual
    const etiqueta_periodo = { semana: 'esta semana', mes: `en ${nombre_mes}`, anio: `en ${hoy_val.getFullYear()}` }[periodo_val]; // Texto del periodo
    let nota_ritmo = `${diferencia_ritmo != null && diferencia_ritmo < 0 ? '−' : '+'}${formatear_tiempo(Math.abs(diferencia_ritmo ?? 0))} vs. 30 días previos`; // Nota del ritmo
    let estilo_ritmo = diferencia_ritmo != null && diferencia_ritmo < 0 ? 'good' : 'bad'; // Color de la nota

    if (diferencia_ritmo == null)
    {
        nota_ritmo = 'Sin datos para comparar';
        estilo_ritmo = '';
    }
    else if (Math.abs(diferencia_ritmo) < 2)
    {
        nota_ritmo = 'Estable vs. 30 días previos';
        estilo_ritmo = '';
    }

    return (
        <section id="actividad">
            <EncabezadoVista
                antetitulo="Running · Panel"
                titulo="Mi actividad"
                entradilla={`${capitalizar(formatear_fecha_larga(hoy_val))}. Tu centro de control: metas, calendario y próximas salidas.`}
                derecha={(
                    <div className="actions">
                        <div role="group" aria-label="Periodo del acumulado"><GrupoPildoras nombre="sum" opciones={periodos_acumulado} valor={periodo_val} al_cambiar={(valor_nuevo) => useInterfazRunning.setState({ periodo_acumulado: valor_nuevo as 'semana' | 'mes' | 'anio' })} /></div>
                        <Link className="btn btn-primary" href="/atleta/running/registrar"><IconoMas />Registrar carrera</Link>
                    </div>
                )}
            />
            <div className="stats">
                <KpiDashboard etiqueta={`Distancia ${etiqueta_periodo}`} valor={<>{formatear_numero(suma_val.km, 1)}<small>km</small></>} nota={`${suma_val.cantidad} carrera${suma_val.cantidad === 1 ? '' : 's'}`} />
                <KpiDashboard etiqueta="Tiempo acumulado" valor={suma_val.tiempo_seg ? formatear_duracion(suma_val.tiempo_seg) : '0 min'} nota={suma_val.km ? `Ritmo medio ${texto_ritmo(suma_val.tiempo_seg, suma_val.km)} /km` : 'Sin carreras'} />
                <KpiDashboard etiqueta="Calorías" valor={<>≈ {formatear_numero(suma_val.calorias)}<small>kcal</small></>} nota="Estimación aproximada" />
                <KpiDashboard etiqueta="Ritmo · 30 días" valor={ultimos_30.km ? <>{texto_ritmo(ultimos_30.tiempo_seg, ultimos_30.km)}<small>/km</small></> : '—'} nota={nota_ritmo} estilo_nota={estilo_ritmo} />
            </div>
            <div className="main-grid">
                <div className="stack">
                    <div className="card">
                        <div className="card-head"><p className="card-t">Objetivos de distancia</p><button type="button" className="btn btn-ghost btn-sm" onClick={() => set_modal_val({ tipo: 'metas' })}><IconoEditar />Editar metas</button></div>
                        <div className="km-goals">
                            {([['semana', 'Esta semana', 'la semana'], ['mes', capitalizar(nombre_mes), 'el mes']] as [PeriodoMeta, string, string][]).map(([periodo_meta, etiqueta_val, palabra_val]) =>
                            {
                                const meta_val = atleta_val.datos.metas_carrera.find((item_val) => item_val.clase === 'km' && item_val.periodo === periodo_meta); // Meta del periodo
                                const nombre_periodo = periodo_meta === 'semana' ? 'semanal' : 'mensual'; // Adjetivo

                                if (!meta_val)
                                {
                                    return (
                                        <div key={periodo_meta} className="km-goal empty-goal">
                                            <span className="kg-l">{etiqueta_val}</span>
                                            <p className="small muted">Sin meta {nombre_periodo}.</p>
                                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => set_modal_val({ tipo: 'metas' })}><IconoMas />Definir meta</button>
                                        </div>
                                    );
                                }

                                const progreso_val = progreso_meta(meta_val, carreras_val, hoy_val); // Avance

                                return (
                                    <div key={periodo_meta} className="km-goal">
                                        <span className="kg-l">{etiqueta_val}</span>
                                        <div className="goal-num"><b>{formatear_numero(progreso_val.actual ?? 0, 1)}</b><span>/ {formatear_numero(meta_val.objetivo, meta_val.objetivo % 1 ? 1 : 0)} km</span></div>
                                        <Medidor porcentaje={progreso_val.porcentaje} etiqueta_aria={`Meta ${nombre_periodo}`} />
                                        <div className="kg-foot">
                                            <span>{progreso_val.cumplida ? <b className="lime">Meta {nombre_periodo} cumplida</b> : <>Faltan <b className="w">{formatear_numero(progreso_val.faltan ?? 0, 1)} km</b> · {Math.round(progreso_val.porcentaje)} %</>}</span>
                                            <span>{progreso_val.dias_restantes} día{progreso_val.dias_restantes === 1 ? '' : 's'} para cerrar {palabra_val}</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                    <div className="card" aria-label="Calendario de carreras">
                        <CalendarioCarreras
                            atleta={atleta_val}
                            hoy={hoy_val}
                            mes_clave={mes_calendario}
                            al_cambiar_mes={(clave_mes) => useInterfazRunning.setState({ mes_calendario: clave_mes })}
                            al_ver={(id_carrera) => set_modal_val({ tipo: 'carrera', id: id_carrera })}
                            al_ver_dia={(clave_val) => set_modal_val({ tipo: 'dia', fecha: clave_val })}
                            al_programar={(clave_val) => set_modal_val({ tipo: 'programar', fecha: clave_val })}
                            al_registrar_dia={(clave_val) => router.push(`/atleta/running/registrar?fecha=${clave_val}`)}
                        />
                    </div>
                </div>
                <div className="stack">
                    <div className="card">
                        <p className="card-t">Próximo entrenamiento</p>
                        {siguiente_val ? (
                            <>
                                <div className="badges-row"><span className="badge good">{siguiente_val.cuando}</span><span className="badge neutral">{siguiente_val.propia ? 'Programada por ti' : 'Del plan'}</span></div>
                                <h3 className="next-t">{siguiente_val.titulo}</h3>
                                <p className="small muted">{siguiente_val.detalle}</p>
                            </>
                        ) : <p className="small muted">No tienes carreras programadas.</p>}
                        {proximas_val.length > 1 ? (
                            <ul className="next-list">
                                {proximas_val.slice(1).map((proxima_val) => (
                                    <li key={proxima_val.clave}>
                                        <button type="button" aria-label={`${proxima_val.propia ? 'Editar' : 'Programar'} ${proxima_val.titulo}, ${proxima_val.cuando}`} onClick={() => set_modal_val({ tipo: 'programar', fecha: proxima_val.clave })}>
                                            <span>{proxima_val.cuando}</span><b>{proxima_val.titulo}</b>{proxima_val.propia ? <i>Tuya</i> : null}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : null}
                        <div className="row" style={{ marginTop: 16 }}>
                            {siguiente_val ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => set_modal_val({ tipo: 'programar', fecha: siguiente_val.clave })}>{siguiente_val.propia ? 'Editar' : 'Ajustar'}</button> : null}
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => set_modal_val({ tipo: 'programar', fecha: null })}><IconoMas />Programar carrera</button>
                        </div>
                    </div>
                    <div className="card">
                        <p className="card-t">Racha</p>
                        <div className="stats two">
                            <KpiDashboard interno etiqueta="Semanas activas seguidas" valor={rachas_val.actual} nota={rachas_val.semana_activa ? 'Esta semana ya cuenta' : 'Corre esta semana para seguir'} />
                            <KpiDashboard interno etiqueta="Mejor racha" valor={<>{rachas_val.mejor}<small>sem.</small></>} />
                        </div>
                    </div>
                    <div className="card">
                        <p className="card-t">Última carrera</p>
                        {ultima_val ? (
                            <button type="button" className="vs-item" onClick={() => set_modal_val({ tipo: 'carrera', id: ultima_val.id })}>
                                <div><div className="vk">{capitalizar(formatear_fecha(ultima_val.fecha))} · {ultima_val.tipo}</div><div className="vv">{ultima_val.titulo}</div></div>
                                <span className="vr">{formatear_numero(ultima_val.km, 1)} km · {texto_ritmo(ultima_val.tiempo_seg, ultima_val.km)} /km</span>
                            </button>
                        ) : <p className="small muted">Aún no registras carreras.</p>}
                    </div>
                </div>
            </div>
            {modal_val?.tipo === 'carrera' && carreras_val.some((carrera_val) => carrera_val.id === modal_val.id) ? <ModalCarrera carrera={carreras_val.find((carrera_val) => carrera_val.id === modal_val.id)!} al_cerrar={() => set_modal_val(null)} /> : null}
            {modal_val?.tipo === 'dia' ? <ModalCarrerasDia carreras={carreras_val.filter((carrera_val) => carrera_val.fecha === modal_val.fecha)} fecha={modal_val.fecha} al_ver={(id_carrera) => set_modal_val({ tipo: 'carrera', id: id_carrera })} al_cerrar={() => set_modal_val(null)} /> : null}
            {modal_val?.tipo === 'programar' ? <ModalProgramar atleta={atleta_val} fecha={modal_val.fecha} hoy={hoy_val} al_cerrar={() => set_modal_val(null)} /> : null}
            {modal_val?.tipo === 'metas' ? <ModalMetasKm atleta={atleta_val} al_cerrar={() => set_modal_val(null)} /> : null}
        </section>
    );
}
