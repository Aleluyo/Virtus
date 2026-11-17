'use client';

// IMPORTACIONES
import { useState } from 'react'; // Carrera abierta
import GraficaRitmo from '@/componentes/graficas/GraficaRitmo'; // Ritmo por semana
import GraficaTiempos from '@/componentes/graficas/GraficaTiempos'; // Tiempos por distancia
import { RejillaKpi } from '@/componentes/ui/Kpi'; // Indicadores
import KpiDashboard from '@/componentes/running/KpiDashboard'; // Indicador del dashboard
import ModalEditarCarrera from '@/componentes/coaching/ModalEditarCarrera'; // Corrección de una carrera
import { carreras_entre, evolucion_tiempos, mejor_tiempo_distancia, nombre_distancia, ritmo_12_semanas, sumar_carreras, texto_ritmo } from '@/lib/calculos_running'; // Lógica de running
import { formatear_fecha, sumar_dias } from '@/lib/fechas'; // Fechas
import { formatear_numero, plural } from '@/lib/formato'; // Formato de texto
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import { distancias_carrera } from '@/datos/running'; // Distancias de competencia
import type { Carrera, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsPestanaRunning
{
    atleta: UsuarioAtleta;
    hoy: Date;
}

// FUNCIONES
// Promedio de pulso de las carreras que lo registraron, o null
function pulso_medio(carreras_val: Carrera[]): number | null
{
    const pulsos_val = carreras_val.flatMap((carrera_val) => (carrera_val.pulso ? [carrera_val.pulso] : [])); // Carreras con pulso

    return pulsos_val.length ? Math.round(pulsos_val.reduce((suma_val, pulso_val) => suma_val + pulso_val, 0) / pulsos_val.length) : null;
}

// COMPONENTE PRINCIPAL
// Pestaña Running de la ficha: resumen, mejores marcas, evolución y sesiones con detalle editable
export default function PestanaRunning({ atleta, hoy }: PropsPestanaRunning)
{
    const [carrera_abierta, set_carrera_abierta] = useState<Carrera | null>(null); // Carrera en el modal
    const carreras_val = atleta.datos.carreras.slice().sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha)); // Recientes primero
    const ultimos_30 = sumar_carreras(carreras_entre(atleta.datos.carreras, sumar_dias(hoy, -29), sumar_dias(hoy, 1))); // Últimos 30 días
    const pulso_val = pulso_medio(carreras_val); // Pulso medio
    const puntos_ritmo = ritmo_12_semanas(atleta.datos.carreras, hoy); // Últimas 12 semanas
    const puntos_5k = evolucion_tiempos(atleta.datos.carreras, 5); // Evolución en 5 km

    return (
        <>
            <div className="row between wrap" style={{ marginBottom: 16, gap: 12 }}>
                <p className="card-t" style={{ margin: 0 }}>Running de {atleta.nombre.split(' ')[0]}</p>
                <span className="tag neon">{plural(carreras_val.length, 'carrera', 'carreras')} registradas</span>
            </div>
            <RejillaKpi columnas={4}>
                <KpiDashboard etiqueta="Km · 30 días" valor={<>{formatear_numero(ultimos_30.km, 1)}<small>km</small></>} nota={`${ultimos_30.cantidad} salida${ultimos_30.cantidad === 1 ? '' : 's'}`} />
                <KpiDashboard etiqueta="Tiempo · 30 días" valor={ultimos_30.tiempo_seg ? formatear_tiempo(ultimos_30.tiempo_seg) : '—'} nota={ultimos_30.km ? `Ritmo ${texto_ritmo(ultimos_30.tiempo_seg, ultimos_30.km)} /km` : 'Sin carreras'} />
                <KpiDashboard etiqueta="Calorías · 30 días" valor={<>{formatear_numero(ultimos_30.calorias)}<small>kcal</small></>} nota="Estimación de sus salidas" />
                <KpiDashboard etiqueta="Pulso medio" valor={pulso_val ? <>{pulso_val}<small>lpm</small></> : '—'} nota={pulso_val ? 'En sus carreras registradas' : 'Sin pulso registrado'} />
            </RejillaKpi>

            <div className="grid2" style={{ marginTop: 20, alignItems: 'start', gap: 20 }}>
                <div>
                    <p className="card-t">Ritmo por semana</p>
                    <GraficaRitmo puntos={puntos_ritmo} />
                </div>
                <div>
                    <p className="card-t">Mejores marcas</p>
                    <ul className="list">
                        {distancias_carrera.map(([distancia_val, nombre_val]) =>
                        {
                            const marca_val = mejor_tiempo_distancia(atleta.datos.carreras, distancia_val); // Mejor tiempo estimado

                            return (
                                <li key={distancia_val}>
                                    <div className="row between wrap" style={{ gap: 8 }}>
                                        <b>{nombre_val}</b>
                                        <span>{marca_val ? formatear_tiempo(marca_val.estimado_seg) : '—'}</span>
                                    </div>
                                    {marca_val ? <small className="muted">{formatear_fecha(marca_val.carrera.fecha)} · {formatear_numero(marca_val.carrera.km, 2)} km a {texto_ritmo(marca_val.carrera.tiempo_seg, marca_val.carrera.km)} /km</small> : <small className="muted">Sin registros suficientes.</small>}
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </div>

            <div style={{ marginTop: 20 }}>
                <p className="card-t">Evolución de tiempos · {nombre_distancia(5)}</p>
                <GraficaTiempos puntos={puntos_5k} distancia={nombre_distancia(5)} />
            </div>

            <div style={{ marginTop: 24 }}>
                <p className="card-t">Sesiones registradas</p>
                {carreras_val.length ? (
                    <ul className="list">
                        {carreras_val.map((carrera_val) => (
                            <li key={carrera_val.id}>
                                <div className="row between wrap" style={{ gap: 8 }}>
                                    <span><b>{carrera_val.titulo}</b> <span className="muted small">· {carrera_val.tipo} · {formatear_fecha(carrera_val.fecha)}</span></span>
                                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => set_carrera_abierta(carrera_val)}>Ver / editar</button>
                                </div>
                                <div className="row wrap" style={{ gap: 10, marginTop: 6 }}>
                                    <span className="tag">{formatear_numero(carrera_val.km, 2)} km</span>
                                    <span className="tag">{formatear_tiempo(carrera_val.tiempo_seg)}</span>
                                    <span className="tag">{texto_ritmo(carrera_val.tiempo_seg, carrera_val.km)} /km</span>
                                    <span className="tag">{carrera_val.pulso ? `${carrera_val.pulso} lpm` : 'Sin pulso'}</span>
                                    <span className="tag">{carrera_val.calorias_auto ? '≈ ' : ''}{formatear_numero(carrera_val.calorias)} kcal</span>
                                    <span className="tag">Sensaciones {carrera_val.sensaciones}/10</span>
                                </div>
                                {carrera_val.notas ? <small className="muted" style={{ display: 'block', marginTop: 6 }}>«{carrera_val.notas}»</small> : null}
                            </li>
                        ))}
                    </ul>
                ) : <p className="empty">Este cliente aún no ha registrado carreras.</p>}
            </div>

            {carrera_abierta ? <ModalEditarCarrera atleta={atleta} carrera={carrera_abierta} al_cerrar={() => set_carrera_abierta(null)} /> : null}
        </>
    );
}
