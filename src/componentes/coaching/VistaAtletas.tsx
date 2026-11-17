'use client';

// IMPORTACIONES
import { useMemo } from 'react'; // Cartera memorizada
import Link from 'next/link'; // Navegación interna
import { useRouter } from 'next/navigation'; // Volver a la lista al buscar desde la ficha
import clsx from 'clsx'; // Composición de clases condicionales
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import FichaAtleta from '@/componentes/coaching/FichaAtleta'; // Ficha con pestañas
import ItemNotificacion from '@/componentes/coaching/ItemNotificacion'; // Notificación
import { useInterfazCoach } from '@/estado/useInterfazCoach'; // Búsqueda
import { href_ficha, resumen_cartera, useDatosCoach } from '@/servicios/coach'; // Datos del coach
import { responder_solicitud } from '@/servicios/vinculos'; // Solicitudes de vínculo
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { etiqueta_cumplimiento } from '@/lib/calculos_entrenamiento'; // Etiqueta de cumplimiento
import { id_cliente } from '@/lib/cuenta'; // ID "VT-xxxx"
import { formatear_fecha, hace_cuanto } from '@/lib/fechas'; // Fechas
import { iniciales, plural } from '@/lib/formato'; // Iniciales y plurales
import type { UsuarioAtleta } from '@/tipos/dominio'; // Atleta

// TIPOS
interface PropsVistaAtletas
{
    correo_atleta?: string;
}

// FUNCIONES
// El atleta coincide con la búsqueda por nombre, correo, ID o disciplina (matchQ de legacy)
function coincide(atleta_val: UsuarioAtleta, busqueda_val: string)
{
    const texto_val = busqueda_val.trim().toLowerCase(); // Texto buscado

    return !texto_val || [atleta_val.nombre, atleta_val.correo, id_cliente(atleta_val.correo), atleta_val.disciplina].some((campo_val) => campo_val.toLowerCase().includes(texto_val));
}

// COMPONENTE PRINCIPAL
// Atletas: búsqueda, notificaciones recientes y lista de clientes o la ficha elegida (cclientes de legacy)
export default function VistaAtletas({ correo_atleta }: PropsVistaAtletas)
{
    const router = useRouter(); // Navegación
    const hoy_val = useHoy(); // Fecha de referencia
    const datos_val = useDatosCoach(hoy_val); // Coach, clientes y eventos
    const busqueda_val = useInterfazCoach((estado) => estado.busqueda); // Texto buscado

    const clientes_val = datos_val?.clientes; // Cartera del coach
    const cartera_val = useMemo(() => resumen_cartera(clientes_val ?? [], hoy_val), [clientes_val, hoy_val]); // Datos de las tarjetas; no se recalculan al escribir en la búsqueda
    const visibles_val = useMemo(() => cartera_val.filter((tarjeta_val) => coincide(tarjeta_val.atleta, busqueda_val)), [cartera_val, busqueda_val]); // Clientes que coinciden

    if (!datos_val)
    {
        return null;
    }

    const elegido_val = datos_val.clientes.find((atleta_val) => atleta_val.correo === correo_atleta) ?? null; // Atleta de la ficha

    // Escribir en la búsqueda desde la ficha vuelve a la lista
    function cambiar_busqueda(texto_val: string)
    {
        useInterfazCoach.setState({ busqueda: texto_val });

        if (elegido_val)
        {
            router.push('/coach/atletas');
        }
    }

    return (
        <>
            <EncabezadoVista
                antetitulo="Coach"
                titulo="Dashboard de Clientes"
                derecha={(
                    <form className="searchbar" role="search" onSubmit={(evento) => evento.preventDefault()}>
                        <input className="input" type="search" placeholder="Buscar cliente por nombre o ID…" aria-label="Buscar cliente por nombre o ID" autoComplete="off" autoFocus={!elegido_val && busqueda_val !== ''} value={busqueda_val} onChange={(evento) => cambiar_busqueda(evento.target.value)} />
                        <button type="submit" className="search-go" aria-label="Buscar">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="6" /><path d="M16 16l4 4" /></svg>
                        </button>
                    </form>
                )}
            />
            <div className="stack">
                <section className="card">
                    <div className="row between wrap" style={{ marginBottom: 14 }}>
                        <p className="card-t" style={{ margin: 0 }}>Notificaciones recientes</p>
                        <Link className="link-btn small" href="/coach/bandeja?pestana=notificaciones">Ver todas{datos_val.no_leidos ? ` (${datos_val.no_leidos} sin leer)` : ''}</Link>
                    </div>
                    <div className="notifs">
                        {datos_val.eventos.length
                            ? datos_val.eventos.slice(0, 3).map((evento_val) => <ItemNotificacion key={evento_val.id} evento={evento_val} leida={datos_val.vistos.has(evento_val.id)} hoy={hoy_val} />)
                            : <p className="muted small" style={{ margin: 0 }}>Sin notificaciones por ahora.</p>}
                    </div>
                </section>
                {datos_val.coach.codigo_vinculo ? (
                    <section className="card">
                        <div className="row between wrap" style={{ gap: 12 }}>
                            <div>
                                <p className="card-t" style={{ margin: 0 }}>Tu código de vínculo</p>
                                <p className="muted small" style={{ margin: '4px 0 0' }}>Compártelo con tus atletas para que se vinculen contigo.</p>
                            </div>
                            <span className="tag neon" style={{ fontSize: 15, letterSpacing: 1 }}>{datos_val.coach.codigo_vinculo}</span>
                        </div>
                    </section>
                ) : null}
                {datos_val.coach.solicitudes_vinculo?.length ? (
                    <section className="card">
                        <p className="card-t">Solicitudes de vínculo</p>
                        <ul className="list">
                            {datos_val.coach.solicitudes_vinculo.map((solicitud_val) => (
                                <li key={solicitud_val.id}>
                                    <div className="row between wrap" style={{ gap: 8 }}>
                                        <span><b>{solicitud_val.atleta.nombre}</b> <span className="muted small">quiere vincularte</span></span>
                                        <span className="row" style={{ gap: 8 }}>
                                            <button type="button" className="btn btn-primary btn-sm" onClick={() => responder_solicitud(solicitud_val, true)}>Aceptar</button>
                                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => responder_solicitud(solicitud_val, false)}>Rechazar</button>
                                        </span>
                                    </div>
                                    <small className="muted">Solicitud del {formatear_fecha(solicitud_val.fecha)}</small>
                                </li>
                            ))}
                        </ul>
                    </section>
                ) : null}
                {elegido_val ? <FichaAtleta atleta={elegido_val} coach={datos_val.coach} hoy={hoy_val} /> : (
                    <section className="card">
                        <div className="row between wrap" style={{ marginBottom: 14 }}>
                            <p className="card-t" style={{ margin: 0 }}>Clientes</p>
                            <span className="muted small">{plural(datos_val.clientes.length, 'cliente', 'clientes')}</span>
                        </div>
                        <div className="clients">
                            {visibles_val.length ? visibles_val.map(({ atleta: atleta_val, pendientes: pendientes_val, porcentaje: porcentaje_val, ultima: ultima_val }) =>
                            {
                                const [texto_cumplimiento, destacada_val] = etiqueta_cumplimiento(porcentaje_val); // Etiqueta

                                return (
                                    <Link key={atleta_val.correo} className="client-card" href={href_ficha(atleta_val, 'fotos')}>
                                        <span className="avatar-lg" style={{ width: 56, height: 56, fontSize: 19 }}>
                                            {/* La foto es un data URL local; next/image no aporta nada aquí */}
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            {atleta_val.foto ? <img src={atleta_val.foto} alt="" /> : iniciales(atleta_val.nombre)}
                                        </span>
                                        <span className="cc-b">
                                            <b>{atleta_val.nombre}</b>
                                            <small>{id_cliente(atleta_val.correo)} · {atleta_val.disciplina} · {atleta_val.nivel}</small>
                                            <span className="tags">
                                                <span className={clsx('tag', destacada_val && 'neon')}>{texto_cumplimiento}{porcentaje_val != null ? ` · ${porcentaje_val}%` : ''}</span>
                                                {pendientes_val ? <span className="tag">{plural(pendientes_val, 'video', 'videos')}</span> : null}
                                            </span>
                                            <small>Última actividad: {ultima_val ? hace_cuanto(ultima_val, hoy_val).toLowerCase() : 'sin registros'}</small>
                                        </span>
                                    </Link>
                                );
                            }) : <p className="empty">Sin resultados. Prueba con otro nombre o ID.</p>}
                        </div>
                    </section>
                )}
            </div>
        </>
    );
}
