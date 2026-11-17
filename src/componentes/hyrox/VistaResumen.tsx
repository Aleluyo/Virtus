'use client';

// IMPORTACIONES
import { useState } from 'react'; // Modal abierto y simulacro en edición
import clsx from 'clsx'; // Composición de clases condicionales
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import GrupoPildoras from '@/componentes/ui/GrupoPildoras'; // Categoría
import ModalSimulacro from '@/componentes/hyrox/ModalSimulacro'; // Registro de simulacro
import TablaSimulacros from '@/componentes/hyrox/TablaSimulacros'; // Simulacros registrados
import { IconoMas } from '@/componentes/running/Iconos'; // Ícono de agregar
import { useInterfazHyrox } from '@/estado/useInterfazHyrox'; // Categoría elegida
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { datos_categoria, promedio_roxzone, rama_reciente, texto_km, tiempo_total, volumen_mes } from '@/lib/calculos_hyrox'; // Lógica de HYROX
import { formatear_numero, plural } from '@/lib/formato'; // Números y plurales
import { ultima_nota } from '@/lib/notas_coach'; // Indicaciones del coach
import { formatear_fecha_anio } from '@/lib/fechas'; // Fechas
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import { categorias_hyrox, estaciones_hyrox } from '@/datos/estaciones_hyrox'; // Categorías y estaciones
import { marcar_mensajes_vistos } from '@/servicios/entrenamiento'; // Mensajes leídos
import type { CategoriaHyrox, Mensaje, NotaCoach, Simulacro } from '@/tipos/dominio'; // Categoría, mensaje, nota del coach y simulacro

// TIPOS
interface PropsIndicaciones
{
    notas: NotaCoach[];
}

interface PropsMensajes
{
    mensajes: Mensaje[];
}

// VARIABLES
const maximo_mensajes = 3; // Mensajes visibles en el Resumen

// FUNCIONES
// Indicaciones vigentes del coach: la general y la más reciente de cada estación; no se muestra si no hay
function IndicacionesCoach({ notas }: PropsIndicaciones)
{
    const general_val = ultima_nota(notas, null); // Indicación general
    const por_estacion = estaciones_hyrox.flatMap((estacion_val) =>
    {
        const nota_val = ultima_nota(notas, estacion_val.nombre); // Indicación de la estación

        return nota_val ? [nota_val] : [];
    }); // Una por estación, en orden de carrera
    const lista_val = general_val ? [general_val, ...por_estacion] : por_estacion; // Lo que se muestra

    if (!lista_val.length)
    {
        return null;
    }

    return (
        <div className="card" style={{ marginTop: 16, padding: 18 }}>
            <p className="card-t">Indicaciones de tu coach</p>
            <div className="vs-list">
                {lista_val.map((nota_val) => (
                    <div key={nota_val.id} className="vs-item">
                        <div><div className="vk">{nota_val.ejercicio ?? 'General'} · {nota_val.coach}</div><div className="vv" style={{ fontWeight: 500 }}>{nota_val.texto}</div></div>
                        <span className="badge neutral">{formatear_fecha_anio(nota_val.fecha)}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

// Mensajes de tu coach: los sin leer y los más recientes; se marcan leídos con el botón (en la nube y en el dispositivo)
function MensajesCoach({ mensajes }: PropsMensajes)
{
    const [marcando_val, set_marcando_val] = useState(false); // Escritura en Supabase en curso
    const sin_leer = mensajes.filter((mensaje_val) => !mensaje_val.visto); // Nuevos
    const recientes_val = mensajes.slice().sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha) || b_val.id.localeCompare(a_val.id)); // Recientes primero
    const visibles_val = [...sin_leer, ...recientes_val.filter((mensaje_val) => mensaje_val.visto)].slice(0, Math.max(maximo_mensajes, sin_leer.length)); // Todos los nuevos y hasta completar con leídos

    if (!visibles_val.length)
    {
        return null;
    }

    // Marca los nuevos como leídos
    async function marcar_leidos()
    {
        set_marcando_val(true);
        await marcar_mensajes_vistos();
        set_marcando_val(false);
    }

    return (
        <div className="card" style={{ marginTop: 16, padding: 18 }}>
            <div className="sec-head" style={{ marginBottom: 10 }}>
                <p className="card-t" style={{ margin: 0 }}>Mensajes de tu coach{sin_leer.length ? ` · ${plural(sin_leer.length, 'nuevo', 'nuevos')}` : ''}</p>
                {sin_leer.length ? <button type="button" className="btn btn-ghost btn-sm" disabled={marcando_val} onClick={() => void marcar_leidos()}>{marcando_val ? 'Marcando…' : 'Marcar como leídos'}</button> : null}
            </div>
            <div className="vs-list">
                {visibles_val.map((mensaje_val) => (
                    <div key={mensaje_val.id} className="vs-item">
                        <div><div className="vk">{mensaje_val.de} · {formatear_fecha_anio(mensaje_val.fecha)}</div><div className="vv" style={{ fontWeight: 500 }}>{mensaje_val.texto}</div></div>
                        {mensaje_val.visto ? null : <span className="badge good">Nuevo</span>}
                    </div>
                ))}
            </div>
        </div>
    );
}

// COMPONENTE PRINCIPAL
// Resumen: categoría, último simulacro, delta, Roxzone, PR y volumen del mes (#resumen de legacy)
export default function VistaResumen()
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const hoy_val = useHoy(); // Fecha de referencia
    const categoria_val = useInterfazHyrox((estado) => estado.categoria); // Categoría elegida
    const [modal_abierto, set_modal_abierto] = useState(false); // Modal de registro
    const [editando_val, set_editando_val] = useState<Simulacro | null>(null); // Simulacro que se corrige

    if (!atleta_val)
    {
        return null;
    }

    const { todos, ultimo, anterior, record } = datos_categoria(atleta_val.datos.simulacros, categoria_val); // Simulacros de la categoría
    const rama_val = rama_reciente(atleta_val.datos.simulacros); // Rama con la que registró por última vez
    const mes_val = volumen_mes(todos, hoy_val, atleta_val.datos.carreras); // Volumen del mes: registros de la categoría, bloques parciales y carreras sueltas
    const total_ultimo = ultimo ? tiempo_total(ultimo) : 0; // Tiempo del último
    const total_record = record ? tiempo_total(record) : total_ultimo; // Tiempo del PR
    const delta_val = ultimo && anterior ? total_ultimo - tiempo_total(anterior) : null; // Diferencia con el anterior
    const roxzone_total = ultimo ? ultimo.tiempos_roxzone.reduce((suma_val, valor_val) => suma_val + valor_val, 0) : 0; // Roxzone del último
    let texto_delta = 'Solo 1 registro'; // Nota del delta

    if (delta_val != null)
    {
        texto_delta = delta_val < 0 ? 'Mejora vs. anterior' : delta_val > 0 ? 'Más lento vs. anterior' : 'Sin cambio';
    }

    return (
        <section id="resumen">
            <EncabezadoVista
                antetitulo="HYROX · Panel"
                titulo="Simulacros & Analytics HYROX"
                entradilla="Análisis estación por estación, control de Roxzone y métricas de rendimiento acumulado."
                derecha={(
                    <div className="actions">
                        <div role="group" aria-label="Categoría de carrera"><GrupoPildoras nombre="cat" opciones={categorias_hyrox} valor={categoria_val} al_cambiar={(valor_nuevo) => useInterfazHyrox.setState({ categoria: valor_nuevo as CategoriaHyrox })} /></div>
                        <button type="button" className="btn btn-primary" onClick={() => set_modal_abierto(true)}><IconoMas />Registrar Bloque / Simulacro</button>
                    </div>
                )}
            />
            <div className="stats">
                <div className="stat">
                    <span className="s-label">Último Simulacro</span>
                    <div className="s-val tnum">{ultimo ? formatear_tiempo(total_ultimo) : 'Sin datos'}</div>
                    <div className="s-sub">{ultimo ? formatear_fecha_anio(ultimo.fecha) : '—'}</div>
                    <div className="pr-bar"><div className="pr-bar-fill" style={{ width: ultimo ? `${Math.min(100, Math.round(total_record / total_ultimo * 100))}%` : '0%' }} /></div>
                </div>
                <div className="stat">
                    <span className="s-label">Delta vs. Anterior</span>
                    <div className={clsx('s-val tnum', delta_val != null && (delta_val < 0 ? 'good' : 'bad'))}>{ultimo ? (delta_val == null ? '—' : (delta_val < 0 ? '−' : '+') + formatear_tiempo(Math.abs(delta_val))) : 'Sin datos'}</div>
                    <div className={clsx('s-sub', delta_val != null && delta_val < 0 && 'good', delta_val != null && delta_val > 0 && 'bad')}>{ultimo ? texto_delta : '—'}</div>
                </div>
                <div className="stat">
                    <span className="s-label">Roxzone Total</span>
                    <div className="s-val tnum">{ultimo ? <>{formatear_tiempo(roxzone_total)}<small>min</small></> : 'Sin datos'}</div>
                    <div className="s-sub">{ultimo ? `Promedio: ${promedio_roxzone(ultimo)}s / estación` : '—'}</div>
                </div>
                <div className="stat">
                    <span className="s-label">Mejor Marca (PR)</span>
                    <div className="s-val tnum">{record ? formatear_tiempo(total_record) : 'Sin datos'}</div>
                    <div className="s-sub">{record ? formatear_fecha_anio(record.fecha) : '—'}</div>
                </div>
            </div>
            <MensajesCoach mensajes={atleta_val.datos.mensajes} />
            <IndicacionesCoach notas={atleta_val.datos.notas_coach ?? []} />
            <div className="month-grid">
                <div className="month-card">
                    <span className="m-label">Distancia de Carrera Acumulada</span>
                    <div className="m-val tnum">{texto_km(mes_val.carrera_km)}<small>km</small></div>
                    <div className="m-sub">Este mes · {texto_km(mes_val.km_simulacros)} km en {plural(mes_val.registros, 'registro', 'registros')}{mes_val.carreras ? ` + ${texto_km(mes_val.km_carreras)} km en ${plural(mes_val.carreras, 'carrera', 'carreras')}` : ''}</div>
                </div>
                <div className="month-card">
                    <span className="m-label">Volumen Sleds</span>
                    <div className="m-val tnum">{formatear_numero(mes_val.sled_kg)}<small>kg</small></div>
                    <div className="m-sub">Empuje + tracción acumulado</div>
                </div>
                <div className="month-card">
                    <span className="m-label">Metros Ergs (Ski + Row)</span>
                    <div className="m-val tnum">{formatear_numero(mes_val.erg_m)}<small>m</small></div>
                    <div className="m-sub">Este mes</div>
                </div>
            </div>
            <TablaSimulacros simulacros={todos} record={record} al_editar={set_editando_val} />
            {modal_abierto ? <ModalSimulacro categoria={categoria_val} rama={rama_val} ultimo={ultimo} notas={atleta_val.datos.notas_coach} hoy={hoy_val} al_cerrar={() => set_modal_abierto(false)} /> : null}
            {editando_val ? <ModalSimulacro key={editando_val.id} categoria={categoria_val} rama={rama_val} ultimo={ultimo} editando={editando_val} notas={atleta_val.datos.notas_coach} hoy={hoy_val} al_cerrar={() => set_editando_val(null)} /> : null}
        </section>
    );
}
