'use client';

// IMPORTACIONES
import { useRef, useState } from 'react'; // Comentarios, calificación y video
import Link from 'next/link'; // Navegación interna
import { useRouter } from 'next/navigation'; // Volver a la bandeja al enviar
import clsx from 'clsx'; // Composición de clases condicionales
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import GrupoPildoras from '@/componentes/ui/GrupoPildoras'; // Calificación 1 a 5
import Kpi, { RejillaKpi } from '@/componentes/ui/Kpi'; // Indicadores
import FilaHistorial from '@/componentes/entrenamiento/FilaHistorial'; // Sesión del historial
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { href_ficha } from '@/servicios/coach'; // Enlace a la ficha
import { useUsuarios } from '@/servicios/cuenta'; // Cuentas
import { calificar_video, useUrlVideo } from '@/servicios/revisiones'; // Revisión y video
import { texto_ritmo } from '@/lib/calculos_running'; // Ritmo de la carrera
import { estacion_de_catalogo, mejor_tiempo_estacion } from '@/lib/calculos_hyrox'; // Estación del video y su mejor tiempo
import { formatear_fecha } from '@/lib/fechas'; // Fechas
import { formatear_kg, formatear_numero } from '@/lib/formato'; // Formato de números
import { formatear_tiempo, parsear_tiempo } from '@/lib/formato_tiempo'; // Segundos a m:ss
import type { UsuarioAtleta, VideoTecnica } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsVistaRevision
{
    id_revision: string;
}

interface PropsFormularios
{
    atleta: UsuarioAtleta;
    video: VideoTecnica;
}

// VARIABLES
const calificaciones_val = ['1', '2', '3', '4', '5']; // Escala de técnica

// FUNCIONES
// Video, comentarios por segundo y retroalimentación con calificación (crevision, addComment y sendReview de legacy)
function RevisionVideo({ atleta, video }: PropsFormularios)
{
    const router = useRouter(); // Navegación
    const video_ref = useRef<HTMLVideoElement>(null); // Reproductor
    const url_val = useUrlVideo(video); // Video local o URL firmada de Supabase
    const es_running = video.escenario === 'Running'; // Video de running
    const carrera_val = es_running ? atleta.datos.carreras.find((item_val) => item_val.id === video.carrera_id) : undefined; // Carrera vinculada
    const [notas_val, set_notas_val] = useState<[string, string][]>(() => video.comentarios.map(([tiempo_val, texto_val]) => [tiempo_val, texto_val])); // Comentarios por segundo
    const [segundo_val, set_segundo_val] = useState('0'); // Segundo del comentario
    const [comentario_val, set_comentario_val] = useState(''); // Texto del comentario
    const [error_comentario, set_error_comentario] = useState({ campo: '', mensaje: '' }); // Error del comentario
    const [general_val, set_general_val] = useState(video.retroalimentacion ?? ''); // Comentario general
    const [calificacion_val, set_calificacion_val] = useState(String(video.calificacion || 3)); // Calificación
    const [error_general, set_error_general] = useState(''); // Error de la retroalimentación
    const [enviando_val, set_enviando_val] = useState(false); // Evita dobles envíos

    // Al pausar o adelantar, el segundo del comentario sigue al video
    function sincronizar_segundo()
    {
        set_segundo_val(String(Math.floor(video_ref.current?.currentTime ?? 0)));
    }

    // Valida y agrega un comentario anclado a un segundo
    function agregar_comentario(evento_val: React.FormEvent<HTMLFormElement>)
    {
        evento_val.preventDefault();

        const segundos_val = parseInt(segundo_val, 10); // Segundo elegido
        const duracion_val = video_ref.current?.duration; // Duración del video

        if (!(segundos_val >= 0 && segundos_val <= 3600))
        {
            set_error_comentario({ campo: 'segundo', mensaje: 'Escribe un segundo válido.' });

            return;
        }

        if (duracion_val && Number.isFinite(duracion_val) && segundos_val > duracion_val)
        {
            set_error_comentario({ campo: 'segundo', mensaje: 'Ese segundo supera la duración del video.' });

            return;
        }

        if (!comentario_val.trim())
        {
            set_error_comentario({ campo: 'texto', mensaje: 'Escribe el comentario.' });

            return;
        }

        set_notas_val([...notas_val, [formatear_tiempo(segundos_val), comentario_val.trim()] as [string, string]].sort((a_val, b_val) => parsear_tiempo(a_val[0]) - parsear_tiempo(b_val[0])));
        set_comentario_val('');
        set_error_comentario({ campo: '', mensaje: '' });
    }

    // Valida y envía la revisión completa
    async function enviar_revision(evento_val: React.FormEvent<HTMLFormElement>)
    {
        evento_val.preventDefault();

        if (enviando_val)
        {
            return;
        }

        if (!notas_val.length && general_val.trim().length < 3)
        {
            set_error_general('Agrega un comentario general o al menos uno por segundo.');

            return;
        }

        set_enviando_val(true);
        const guardado_val = await calificar_video(atleta, video, { retroalimentacion: general_val.trim(), calificacion: Number(calificacion_val), comentarios: notas_val }); // Supabase y store
        set_enviando_val(false);

        if (!guardado_val)
        {
            return;
        }

        notificar(`Enviado a ${atleta.nombre.split(' ')[0]}: aviso en su dashboard y correo`);
        router.push('/coach/bandeja');
    }

    return (
        <div className="stack">
            <section className="card">
                <div className="rv-video">
                    {url_val
                        ? <video ref={video_ref} src={url_val} controls playsInline preload="metadata" onPause={sincronizar_segundo} onSeeked={sincronizar_segundo} />
                        // eslint-disable-next-line @next/next/no-img-element
                        : video.imagen ? <img src={video.imagen} alt={`Fotograma del video de ${atleta.nombre}`} /> : <span className="rv-empty">Video de ejemplo sin archivo</span>}
                </div>
                <RejillaKpi columnas={3} style={{ marginTop: 16 }}>
                    <div className="stat"><span>{es_running ? 'Carrera' : video.escenario === 'HYROX' ? 'Estación HYROX' : 'Ejercicio'}</span><b style={{ fontSize: 18, lineHeight: 1.2 }}>{video.ejercicio}</b></div>
                    {es_running ? (
                        <>
                            <Kpi etiqueta="Distancia" valor={carrera_val ? formatear_numero(carrera_val.km, 2) : '—'} unidad="km" />
                            <Kpi etiqueta="Tiempo" valor={carrera_val ? formatear_tiempo(carrera_val.tiempo_seg) : '—'} />
                        </>
                    ) : (
                        <>
                            <Kpi etiqueta="Peso" valor={video.peso ? formatear_numero(video.peso, video.peso % 1 ? 1 : 0) : '—'} unidad="kg" />
                            <Kpi etiqueta="Repeticiones" valor={video.reps || '—'} />
                        </>
                    )}
                </RejillaKpi>
                {es_running && carrera_val ? (
                    <p className="muted small" style={{ margin: '12px 0 0' }}>
                        {formatear_fecha(carrera_val.fecha)} · {texto_ritmo(carrera_val.tiempo_seg, carrera_val.km)} /km · Sensaciones {carrera_val.sensaciones}/10
                        {carrera_val.pulso ? ` · ${carrera_val.pulso} lpm` : ''}
                        {carrera_val.calorias ? ` · ${formatear_numero(carrera_val.calorias)} kcal` : ''}
                    </p>
                ) : null}
                {video.nota ? <p className="muted" style={{ margin: '16px 0 0', lineHeight: 1.5 }}>Nota del atleta: «{video.nota}»</p> : null}
            </section>
            <form className="card log-form" noValidate onSubmit={agregar_comentario}>
                <p className="card-t" style={{ margin: 0 }}>Comentarios por segundo</p>
                <div className="grid2" style={{ gridTemplateColumns: '120px minmax(0,1fr)' }}>
                    <label className="field"><span>Segundo</span><input className={clsx('input', error_comentario.campo === 'segundo' && 'is-invalid')} aria-invalid={error_comentario.campo === 'segundo' || undefined} type="number" min="0" max="3600" step="1" value={segundo_val} onChange={(evento) => set_segundo_val(evento.target.value)} /></label>
                    <label className="field"><span>Comentario</span><input className={clsx('input', error_comentario.campo === 'texto' && 'is-invalid')} aria-invalid={error_comentario.campo === 'texto' || undefined} type="text" maxLength={200} placeholder="Rodillas hacia dentro al subir." value={comentario_val} onChange={(evento) => set_comentario_val(evento.target.value)} /></label>
                </div>
                <p className="form-msg" role="status" aria-live="polite">{error_comentario.mensaje}</p>
                <button className="btn btn-ghost btn-sm" type="submit" style={{ width: 'max-content' }}>Añadir comentario</button>
                <ul className="notes edit">
                    {notas_val.length ? notas_val.map(([tiempo_val, texto_val], indice_val) => (
                        <li key={tiempo_val + indice_val}>
                            <span>{tiempo_val}</span>{texto_val}
                            <button type="button" className="x" aria-label={`Quitar comentario de ${tiempo_val}`} onClick={() => set_notas_val(notas_val.filter((_, posicion_val) => posicion_val !== indice_val))}>×</button>
                        </li>
                    )) : <li style={{ display: 'block', color: 'var(--color-texto-tenue)' }}>Aún no hay comentarios por segundo.</li>}
                </ul>
            </form>
            <form className="card log-form" noValidate onSubmit={enviar_revision}>
                <p className="card-t" style={{ margin: 0 }}>Retroalimentación</p>
                <label className="field"><span>Comentario general</span><textarea className="input reg-notes" rows={2} maxLength={400} placeholder="Resumen breve para el cliente…" value={general_val} onChange={(evento) => set_general_val(evento.target.value)} /></label>
                <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                    <legend className="legend" style={{ marginBottom: 10 }}>Calificación de técnica (1 a 5)</legend>
                    <GrupoPildoras nombre="score" opciones={calificaciones_val} valor={calificacion_val} al_cambiar={set_calificacion_val} />
                </fieldset>
                <p className="form-msg" role="status" aria-live="polite">{error_general}</p>
                <button className="btn btn-primary" type="submit" style={{ width: 'max-content' }} disabled={enviando_val}>{enviando_val ? 'Enviando…' : video.estado === 'Calificado' ? 'Actualizar retroalimentación' : 'Enviar retroalimentación'}</button>
                <p className="muted small">El cliente recibe un aviso en su dashboard y un correo.</p>
            </form>
        </div>
    );
}

// COMPONENTE PRINCIPAL
// Revisión detallada de un video con el historial del atleta al lado (crevision de legacy)
export default function VistaRevision({ id_revision }: PropsVistaRevision)
{
    const usuarios_val = useUsuarios(); // Todas las cuentas
    const separador_val = id_revision.lastIndexOf('|'); // Divide correo e id del video
    const atleta_val = usuarios_val[id_revision.slice(0, separador_val)]; // Atleta dueño del video
    const video_val = atleta_val?.rol === 'atleta' ? atleta_val.datos.videos.find((item_val) => item_val.id === id_revision.slice(separador_val + 1)) : undefined; // Video revisado

    if (!video_val || atleta_val?.rol !== 'atleta')
    {
        return (
            <>
                <EncabezadoVista antetitulo="Coach" titulo="No encontramos el video" />
                <Link className="btn btn-ghost" href="/coach/bandeja">Volver a vídeos</Link>
            </>
        );
    }

    const sesiones_val = atleta_val.datos.historial.slice().sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha)).slice(0, 5); // Últimas sesiones
    const record_val = atleta_val.datos.records.find((item_val) => item_val.nombre === video_val.ejercicio); // Mejor marca del ejercicio
    const estacion_val = video_val.escenario === 'HYROX' ? estacion_de_catalogo(video_val.ejercicio) : undefined; // Estación del video
    const mejor_estacion = estacion_val ? mejor_tiempo_estacion(atleta_val.datos.simulacros, estacion_val) : null; // Mejor tiempo en esa estación
    const pestana_ficha = video_val.escenario === 'Running' ? 'running' : estacion_val ? 'hyrox' : 'rutina'; // Pestaña relacionada de la ficha
    let texto_historial: React.ReactNode = record_val ? <>Mejor marca en {video_val.ejercicio}: <b style={{ color: 'var(--color-texto)' }}>{formatear_kg(record_val.valor)}</b></> : `Sin marca registrada en ${video_val.ejercicio}.`; // Contexto del ejercicio

    if (video_val.escenario === 'Running')
    {
        texto_historial = <>Carreras registradas: <b style={{ color: 'var(--color-texto)' }}>{atleta_val.datos.carreras.length}</b></>;
    }
    else if (estacion_val)
    {
        texto_historial = mejor_estacion != null ? <>Mejor tiempo en {estacion_val.nombre}: <b style={{ color: 'var(--color-texto)' }}>{formatear_tiempo(mejor_estacion)}</b> · {atleta_val.datos.simulacros.length} registros HYROX</> : `Aún no registra ${estacion_val.nombre} en un simulacro.`;
    }

    return (
        <>
            <EncabezadoVista
                antetitulo="Coach · Revisión detallada"
                titulo={video_val.ejercicio}
                entradilla={`${atleta_val.nombre} · enviado el ${formatear_fecha(video_val.fecha)}`}
                derecha={<Link className="btn btn-ghost btn-sm" href="/coach/bandeja">← Vídeos</Link>}
            />
            <div className="two-col">
                <RevisionVideo key={atleta_val.correo + video_val.id} atleta={atleta_val} video={video_val} />
                <aside className="stack">
                    <section className="card">
                        <p className="card-t">Historial de {atleta_val.nombre.split(' ')[0]}</p>
                        <div className="profile-tags" style={{ margin: '0 0 16px' }}><span className="tag neon">{atleta_val.disciplina}</span><span className="tag">{atleta_val.nivel}</span><span className="tag">{atleta_val.objetivo}</span></div>
                        <p className="muted small" style={{ marginBottom: 16 }}>
                            {texto_historial}
                        </p>
                        <p className="card-t" style={{ margin: '0 0 4px' }}>Últimas sesiones</p>
                        {sesiones_val.length ? <ul className="list">{sesiones_val.map((sesion_val) => <FilaHistorial key={sesion_val.fecha + sesion_val.titulo} sesion={sesion_val} />)}</ul> : <p className="empty">Sin sesiones.</p>}
                        <Link className="btn btn-ghost btn-sm" href={href_ficha(atleta_val, pestana_ficha)} style={{ marginTop: 16 }}>Ver ficha completa</Link>
                    </section>
                </aside>
            </div>
        </>
    );
}
