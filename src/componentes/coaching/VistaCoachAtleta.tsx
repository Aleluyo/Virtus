'use client';

// IMPORTACIONES
import { useEffect, useRef, useState } from 'react'; // Estado del formulario
import clsx from 'clsx'; // Composición de clases condicionales
import Boton from '@/componentes/ui/Boton'; // Botones de la marca
import CampoFormulario, { ConUnidad, Selector } from '@/componentes/ui/CampoFormulario'; // Campos
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import Modal from '@/componentes/ui/Modal'; // Reproductor del video enviado
import MiniaturaVideo from '@/componentes/coaching/MiniaturaVideo'; // Miniatura
import TarjetaVinculos from '@/componentes/coaching/TarjetaVinculos'; // Vincularse con un coach
import TarjetaComunicacionCoach from '@/componentes/coaching/TarjetaComunicacionCoach'; // Mensajes e indicaciones del coach
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { enviar_video, marcar_revisiones_vistas, useUrlVideo, validar_archivo_video } from '@/servicios/revisiones'; // Videos de técnica
import { sincronizar_revisiones } from '@/servicios/revisiones_sincronizacion'; // Videos de la nube
import { useEstadoVinculoAtleta } from '@/servicios/vinculos'; // Vínculo con el coach
import { catalogo_ejercicios, texto_peso } from '@/lib/calculos_entrenamiento'; // Catálogo y peso
import { carga_estacion, categoria_reciente, detalle_estacion, rama_reciente } from '@/lib/calculos_hyrox'; // Pesos oficiales de las estaciones
import { estaciones_hyrox } from '@/datos/estaciones_hyrox'; // Estaciones de HYROX
import { formatear_fecha } from '@/lib/fechas'; // Fecha corta
import type { Carrera, VideoTecnica } from '@/tipos/dominio'; // Carrera vinculada y video enviado

// TIPOS
interface PropsReproductorVideo
{
    video: VideoTecnica;
    al_cerrar: () => void;
}

// VARIABLES
const texto_archivo_base = 'MP4, MOV o WEBM · máximo 50 MB. De lado y de cuerpo completo.'; // Ayuda del selector de archivo

// FUNCIONES
// Texto de una carrera para el selector del video ("12 oct · Rodaje · 8 km")
function texto_carrera(carrera_val: Carrera)
{
    return `${formatear_fecha(carrera_val.fecha)} · ${carrera_val.titulo} · ${carrera_val.km} km`;
}

// Video enviado en grande, con controles y los comentarios del coach
function ReproductorVideo({ video, al_cerrar }: PropsReproductorVideo)
{
    const url_val = useUrlVideo(video); // Video local o URL firmada de Supabase

    return (
        <Modal id_titulo="titulo-video-enviado" al_cerrar={al_cerrar}>
            <div className="modal-card" style={{ maxWidth: 720 }}>
                <div className="row between">
                    <h2 id="titulo-video-enviado" style={{ fontSize: 22 }}>{video.ejercicio}</h2>
                    <button type="button" className="link-btn" onClick={al_cerrar}>Cerrar</button>
                </div>
                <div className="rv-video">
                    {url_val ? <video src={url_val} controls autoPlay playsInline preload="metadata" /> : <span className="rv-empty">{video.ruta ? 'Cargando…' : 'Este video no tiene archivo.'}</span>}
                </div>
                <p className="muted small" style={{ margin: 0 }}>Enviado el {formatear_fecha(video.fecha)} · {video.estado}</p>
                {video.estado === 'Calificado' && video.comentarios.length ? <ul className="notes">{video.comentarios.map(([segundo_val, texto_val], indice_val) => <li key={indice_val}><span>{segundo_val}</span>{texto_val}</li>)}</ul> : null}
            </div>
        </Modal>
    );
}

// COMPONENTE PRINCIPAL
// Envío de videos al coach, sus revisiones y el vínculo con el coach (VIEWS.coach de legacy)
export default function VistaCoachAtleta()
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const vinculo_estado = useEstadoVinculoAtleta(atleta_val); // Vínculo pendiente o activo
    const ref_archivo = useRef<HTMLInputElement>(null); // Input de archivo
    const [archivo_val, set_archivo_val] = useState<File | null>(null); // Video elegido
    const [campos_val, set_campos_val] = useState({ ejercicio: '', estacion: '', peso: '', reps: '', carrera_id: '', nota: '' }); // Contexto del video
    const [error_val, set_error_val] = useState({ campo: '', mensaje: '' }); // Error visible
    const [guardando_val, set_guardando_val] = useState(false); // Evita dobles envíos
    const [video_abierto, set_video_abierto] = useState<VideoTecnica | null>(null); // Video enviado en reproducción
    const atleta_id = atleta_val?.id ?? null; // Id de Supabase

    // Al abrir la vista, se cargan las revisiones de la nube y las nuevas quedan vistas
    useEffect(() =>
    {
        if (!atleta_id)
        {
            return;
        }

        let vigente_val = true; // Evita actualizar un componente desmontado

        (async () =>
        {
            const cargado_val = await sincronizar_revisiones(); // Videos guardados en Supabase

            if (vigente_val && cargado_val)
            {
                await marcar_revisiones_vistas(atleta_id);
            }
        })();

        return () =>
        {
            vigente_val = false;
        };
    }, [atleta_id]);

    if (!atleta_val)
    {
        return null;
    }

    const atleta = atleta_val; // Atleta ya validado (los manejadores conservan el tipo)
    const es_running = atleta.disciplina === 'Running'; // Sin ejercicio, peso ni reps
    const es_hyrox = atleta.disciplina === 'HYROX'; // Video de una estación
    const categoria_hyrox = categoria_reciente(atleta.datos.simulacros); // Categoría con la que compite
    const rama_hyrox = rama_reciente(atleta.datos.simulacros); // Rama con la que compite
    const estacion_val = estaciones_hyrox.find((item_val) => item_val.catalogo === campos_val.estacion) ?? estaciones_hyrox[0]; // Estación elegida
    const carga_oficial = carga_estacion(estacion_val, categoria_hyrox, rama_hyrox); // Peso oficial de la estación, si lleva
    const catalogo_val = catalogo_ejercicios(atleta_val); // Ejercicios disponibles
    const ejercicio_val = campos_val.ejercicio || catalogo_val[0]; // Ejercicio elegido
    const carreras_val = atleta_val.datos.carreras.slice().sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha)); // Recientes primero
    const videos_val = atleta_val.datos.videos.slice().sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha)); // Recientes primero
    const vinculo_val = vinculo_estado.vinculo; // Vínculo actual
    const vinculado_val = vinculo_val?.estado === 'activa'; // Puede enviar videos

    // Valida el archivo al elegirlo
    function elegir_archivo(evento_val: React.ChangeEvent<HTMLInputElement>)
    {
        const archivo_nuevo = evento_val.target.files?.[0] ?? null; // Archivo elegido
        const mensaje_val = archivo_nuevo ? validar_archivo_video(archivo_nuevo) : ''; // Error de formato o tamaño

        set_error_val({ campo: '', mensaje: mensaje_val });

        if (mensaje_val)
        {
            evento_val.target.value = '';
            set_archivo_val(null);

            return;
        }

        set_archivo_val(archivo_nuevo);
    }

    // Valida y envía el video
    async function manejar_envio(evento_val: React.FormEvent)
    {
        evento_val.preventDefault();

        if (guardando_val)
        {
            return;
        }

        if (!archivo_val)
        {
            set_error_val({ campo: '', mensaje: 'Elige un video primero.' });

            return;
        }

        const mensaje_val = validar_archivo_video(archivo_val); // Revisión final

        if (mensaje_val)
        {
            set_error_val({ campo: '', mensaje: mensaje_val });

            return;
        }

        if (es_hyrox)
        {
            set_guardando_val(true);
            const enviado_val = await enviar_video(atleta, archivo_val, {
                ejercicio: estacion_val.catalogo,
                peso: carga_oficial == null ? 0 : parseFloat(campos_val.peso) || carga_oficial,
                reps: parseInt(campos_val.reps, 10) || 0,
                nota: campos_val.nota.trim(),
                escenario: 'HYROX',
            }); // Video de una estación; sin peso escrito se usa el oficial
            set_guardando_val(false);

            if (!enviado_val)
            {
                return;
            }
        }
        else if (es_running)
        {
            const carrera_val = carreras_val.find((item_val) => item_val.id === campos_val.carrera_id) ?? null; // Carrera elegida

            set_guardando_val(true);
            const enviado_val = await enviar_video(atleta, archivo_val, {
                ejercicio: carrera_val?.titulo ?? 'Running',
                peso: 0,
                reps: 0,
                nota: campos_val.nota.trim(),
                escenario: 'Running',
                carrera_id: carrera_val?.id ?? null,
            }); // Video de running
            set_guardando_val(false);

            if (!enviado_val)
            {
                return;
            }
        }
        else
        {
            const reps_val = parseInt(campos_val.reps, 10); // Repeticiones

            if (!(reps_val >= 1))
            {
                set_error_val({ campo: 'reps', mensaje: 'Indica cuántas repeticiones hiciste.' });

                return;
            }

            set_guardando_val(true);
            const enviado_val = await enviar_video(atleta, archivo_val, { ejercicio: ejercicio_val, peso: parseFloat(campos_val.peso) || 0, reps: reps_val, nota: campos_val.nota.trim(), escenario: 'Fuerza' }); // Video de fuerza
            set_guardando_val(false);

            if (!enviado_val)
            {
                return;
            }
        }

        set_archivo_val(null);
        set_campos_val({ ejercicio: '', estacion: '', peso: '', reps: '', carrera_id: '', nota: '' });
        set_error_val({ campo: '', mensaje: '' });

        if (ref_archivo.current)
        {
            ref_archivo.current.value = '';
        }
    }

    return (
        <>
            <EncabezadoVista antetitulo="Coach" titulo="Videos enviados." entradilla="Envías tu sesión con su contexto y un coach la revisa. VIRTUS te conecta con él; la opinión es suya, no de una IA." />
            <div className="stack">
                <TarjetaVinculos rol="atleta" onCambio={() => vinculo_estado.recargar()} />
                <TarjetaComunicacionCoach mensajes={atleta.datos.mensajes} notas={atleta.datos.notas_coach ?? []} etiqueta_ejercicio={es_hyrox ? 'Estación' : 'Ejercicio'} />

                {vinculado_val ? (
                    <form className="card log-form" id="video-form" noValidate onSubmit={manejar_envio}>
                        <p className="card-t" style={{ margin: 0 }}>{es_hyrox ? 'Enviar evidencia de una estación' : 'Enviar un video'}</p>
                        <label className="drop" id="drop">
                            <input ref={ref_archivo} type="file" name="file" accept="video/mp4,video/quicktime,video/webm" onChange={elegir_archivo} />
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 15v5h16v-5" /></svg>
                            <span><b style={{ display: 'block', fontSize: 15 }}>{es_running ? 'Elige el video de tu carrera' : es_hyrox ? 'Elige el video de tu estación' : 'Elige el video de tu serie'}</b><span className="muted small" id="file-name">{archivo_val ? archivo_val.name : texto_archivo_base}</span></span>
                        </label>
                        {es_hyrox ? (
                            <div className="grid2" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
                                <CampoFormulario etiqueta="Estación">
                                    <Selector name="estacion" value={estacion_val.catalogo} onChange={(evento_val) => set_campos_val({ ...campos_val, estacion: evento_val.target.value, peso: '' })}>
                                        {estaciones_hyrox.map((item_val) => <option key={item_val.numero} value={item_val.catalogo}>{item_val.nombre}</option>)}
                                    </Selector>
                                </CampoFormulario>
                                <CampoFormulario etiqueta={carga_oficial == null ? 'Peso' : <>Peso <span className="opt">· {categoria_hyrox} {rama_hyrox}: {detalle_estacion(estacion_val, categoria_hyrox, rama_hyrox)}</span></>}>
                                    {carga_oficial == null
                                        ? <input className="input" type="text" value="Sin peso" disabled aria-label="Peso" />
                                        : <ConUnidad unidad="kg"><input className="input" name="weight" type="number" step="0.5" min="0" max="500" inputMode="decimal" placeholder={String(carga_oficial)} value={campos_val.peso} onChange={(evento_val) => set_campos_val({ ...campos_val, peso: evento_val.target.value })} /></ConUnidad>}
                                </CampoFormulario>
                                <CampoFormulario etiqueta={<>Repeticiones <span className="opt">· opcional</span></>}>
                                    <input className="input" name="reps" type="number" min="1" max="300" inputMode="numeric" placeholder="—" value={campos_val.reps} onChange={(evento_val) => set_campos_val({ ...campos_val, reps: evento_val.target.value })} />
                                </CampoFormulario>
                            </div>
                        ) : es_running ? (
                            <CampoFormulario etiqueta={<>Carrera <span className="opt">· opcional</span></>}>
                                <Selector name="carrera" value={campos_val.carrera_id} onChange={(evento_val) => set_campos_val({ ...campos_val, carrera_id: evento_val.target.value })}>
                                    <option value="">Sin carrera vinculada</option>
                                    {carreras_val.map((carrera_val) => <option key={carrera_val.id} value={carrera_val.id}>{texto_carrera(carrera_val)}</option>)}
                                </Selector>
                            </CampoFormulario>
                        ) : (
                            <div className="grid2" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
                                <CampoFormulario etiqueta="Ejercicio">
                                    <Selector name="ex" value={ejercicio_val} onChange={(evento_val) => set_campos_val({ ...campos_val, ejercicio: evento_val.target.value })}>
                                        {catalogo_val.map((nombre_val) => <option key={nombre_val}>{nombre_val}</option>)}
                                    </Selector>
                                </CampoFormulario>
                                <CampoFormulario etiqueta="Peso">
                                    <ConUnidad unidad="kg"><input className="input" name="weight" type="number" step="0.5" min="0" max="500" inputMode="decimal" placeholder="100" value={campos_val.peso} onChange={(evento_val) => set_campos_val({ ...campos_val, peso: evento_val.target.value })} /></ConUnidad>
                                </CampoFormulario>
                                <CampoFormulario etiqueta="Repeticiones">
                                    <input className={clsx('input', error_val.campo === 'reps' && 'is-invalid')} aria-invalid={error_val.campo === 'reps' || undefined} name="reps" type="number" min="1" max="100" inputMode="numeric" placeholder="5" value={campos_val.reps} onChange={(evento_val) => { set_error_val({ campo: '', mensaje: '' }); set_campos_val({ ...campos_val, reps: evento_val.target.value }); }} />
                                </CampoFormulario>
                            </div>
                        )}
                        <CampoFormulario etiqueta="Nota para tu coach (opcional)">
                            <input className="input" name="note" type="text" maxLength={200} placeholder={es_running ? 'Cómo te sentiste, ruta, clima…' : es_hyrox ? 'Se me cae la cadera al empujar el trineo.' : 'Me molesta la rodilla derecha al subir.'} value={campos_val.nota} onChange={(evento_val) => set_campos_val({ ...campos_val, nota: evento_val.target.value })} />
                        </CampoFormulario>
                        <p className="form-msg" role="status" aria-live="polite">{error_val.mensaje}</p>
                        <Boton type="submit" style={{ width: 'max-content' }} disabled={guardando_val}>{guardando_val ? 'Enviando…' : 'Enviar al coach'}</Boton>
                    </form>
                ) : (
                    <section className="card">
                        <p className="empty" style={{ padding: 0 }}>Cuando tu coach acepte el vínculo podrás enviarle videos.</p>
                    </section>
                )}

                <div className="videos">
                    {videos_val.map((video_val) => (
                        <article key={video_val.id} className="video">
                            <button type="button" className="video-abrir" aria-label={`Ver video de ${video_val.ejercicio} del ${formatear_fecha(video_val.fecha)}`} onClick={() => set_video_abierto(video_val)}><MiniaturaVideo video={video_val} /></button>
                            <div className="video-b">
                                <div className="row between"><span className={clsx('tag', video_val.estado !== 'Pendiente' && 'neon')}>{video_val.estado}</span><span className="muted small">{formatear_fecha(video_val.fecha)}</span></div>
                                <b>{video_val.ejercicio}</b>
                                <span className="muted small">{video_val.escenario === 'Running' ? 'Running' : <>{video_val.escenario === 'HYROX' ? 'Estación HYROX · ' : ''}{video_val.peso || video_val.escenario !== 'HYROX' ? texto_peso(video_val.peso) : 'Sin peso'}{video_val.reps ? ` · ${video_val.reps} reps` : ''}</>}</span>
                                {video_val.nota ? <span className="muted small">«{video_val.nota}»</span> : null}
                                {video_val.estado === 'Calificado' ? (
                                    <>
                                        {video_val.calificacion ? (
                                            <div className="segs" aria-label={`Calificación ${video_val.calificacion} de 5`}>
                                                {[1, 2, 3, 4, 5].map((punto_val) => <i key={punto_val} className={clsx(punto_val <= video_val.calificacion && 'on')} />)}
                                            </div>
                                        ) : null}
                                        {video_val.retroalimentacion ? <p className="fb-text">{video_val.retroalimentacion}</p> : null}
                                        <ul className="notes">{video_val.comentarios.map(([segundo_val, texto_val], indice_val) => <li key={indice_val}><span>{segundo_val}</span>{texto_val}</li>)}</ul>
                                        {video_val.coach ? <span className="muted small">Revisó {video_val.coach}</span> : null}
                                    </>
                                ) : <p className="muted small">Tu coach lo revisará en las próximas 48 h. Te avisaremos en tu dashboard y por correo.</p>}
                            </div>
                        </article>
                    ))}
                </div>
            </div>
            {video_abierto ? <ReproductorVideo video={video_abierto} al_cerrar={() => set_video_abierto(null)} /> : null}
        </>
    );
}
