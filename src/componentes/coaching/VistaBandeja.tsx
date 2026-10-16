'use client';

// IMPORTACIONES
import Link from 'next/link'; // Navegación interna
import { useSearchParams } from 'next/navigation'; // ?pestana=notificaciones
import clsx from 'clsx'; // Composición de clases condicionales
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import GrupoChips from '@/componentes/ui/GrupoChips'; // Filtros
import FilaVideo from '@/componentes/coaching/FilaVideo'; // Video con retroalimentación
import ItemNotificacion from '@/componentes/coaching/ItemNotificacion'; // Notificación
import { useInterfazCoach } from '@/estado/useInterfazCoach'; // Filtros
import { href_ficha, marcar_todo_visto, useDatosCoach } from '@/servicios/coach'; // Datos del coach
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { plural } from '@/lib/formato'; // Plurales

// VARIABLES
// Filtros de videos
const filtros_video = ['Pendientes', 'Revisadas', 'Todas'];

// Filtros de notificaciones: [tipo, texto]
const filtros_notificacion = [['Todas', 'Todas'], ['video', 'Videos'], ['entreno', 'Entrenos'], ['alerta', 'Alertas'], ['foto', 'Fotos']] as const;

// COMPONENTE PRINCIPAL
// Bandeja del coach: videos por revisar y notificaciones de sus atletas (cvideos y cnotif de legacy, D5)
export default function VistaBandeja()
{
    const hoy_val = useHoy(); // Fecha de referencia
    const datos_val = useDatosCoach(hoy_val); // Coach, videos y eventos
    const parametros_val = useSearchParams(); // Pestaña
    const filtro_video = useInterfazCoach((estado) => estado.filtro_video); // Filtro de videos
    const filtro_notificacion = useInterfazCoach((estado) => estado.filtro_notificacion); // Filtro de notificaciones

    if (!datos_val)
    {
        return null;
    }

    const en_notificaciones = parametros_val.get('pestana') === 'notificaciones'; // Pestaña activa
    const revisados_val = datos_val.solicitudes.length - datos_val.pendientes; // Videos revisados
    const pestanas_val = (
        <nav className="ftabs" aria-label="Secciones de la bandeja" style={{ marginBottom: 20 }}>
            <Link className={clsx('ftab', !en_notificaciones && 'on')} href="/coach/bandeja" aria-current={!en_notificaciones ? 'page' : undefined}>Vídeos pendientes{datos_val.pendientes ? ` (${datos_val.pendientes})` : ''}</Link>
            <Link className={clsx('ftab', en_notificaciones && 'on')} href="/coach/bandeja?pestana=notificaciones" aria-current={en_notificaciones ? 'page' : undefined}>Notificaciones{datos_val.no_leidos ? ` (${datos_val.no_leidos})` : ''}</Link>
        </nav>
    ); // Pestañas de la bandeja

    // Pestaña de notificaciones
    if (en_notificaciones)
    {
        const eventos_val = datos_val.eventos.filter((evento_val) => filtro_notificacion === 'Todas' || evento_val.tipo === filtro_notificacion); // Eventos visibles

        return (
            <>
                <EncabezadoVista
                    antetitulo="Coach"
                    titulo="Notificaciones"
                    entradilla={`${datos_val.no_leidos} sin leer · últimos 14 días`}
                    derecha={<button type="button" className="btn btn-ghost btn-sm" onClick={() => marcar_todo_visto(datos_val.eventos.map((evento_val) => evento_val.id))}>Marcar todo como leído</button>}
                />
                {pestanas_val}
                <div className="stack">
                    <GrupoChips opciones={filtros_notificacion} valor={filtro_notificacion} etiqueta_aria="Filtrar notificaciones" al_cambiar={(valor_nuevo) => useInterfazCoach.setState({ filtro_notificacion: valor_nuevo })} />
                    <section className="card">
                        <div className="notifs col">
                            {eventos_val.length
                                ? eventos_val.map((evento_val) => <ItemNotificacion key={evento_val.id} evento={evento_val} leida={datos_val.vistos.has(evento_val.id)} hoy={hoy_val} />)
                                : <p className="empty" style={{ padding: 0 }}>No hay notificaciones en esta vista.</p>}
                        </div>
                    </section>
                </div>
            </>
        );
    }

    const visibles_val = datos_val.solicitudes.filter((solicitud_val) =>
    {
        if (filtro_video === 'Pendientes')
        {
            return solicitud_val.video.estado === 'Pendiente';
        }

        return filtro_video === 'Revisadas' ? solicitud_val.video.estado !== 'Pendiente' : true;
    }); // Videos visibles

    return (
        <>
            <EncabezadoVista
                antetitulo="Coach"
                titulo="Vídeos pendientes"
                entradilla={`${plural(datos_val.pendientes, 'pendiente', 'pendientes')} · ${plural(revisados_val, 'revisado', 'revisados')}`}
                derecha={<GrupoChips opciones={filtros_video} valor={filtro_video} etiqueta_aria="Filtrar videos" al_cambiar={(valor_nuevo) => useInterfazCoach.setState({ filtro_video: valor_nuevo })} />}
            />
            {pestanas_val}
            <div className="stack" style={{ gap: 14 }}>
                {visibles_val.length ? visibles_val.map(({ atleta, video }) => (
                    <section key={atleta.correo + video.id} className="card">
                        <FilaVideo atleta={atleta} video={video} mostrar_atleta />
                        <p style={{ margin: '12px 0 0' }}><Link className="link-btn small" href={href_ficha(atleta, 'video')}>Abrir ficha de {atleta.nombre.split(' ')[0]}</Link></p>
                    </section>
                )) : <div className="card"><p className="empty" style={{ padding: 0 }}>No hay videos en esta vista.</p></div>}
            </div>
        </>
    );
}
