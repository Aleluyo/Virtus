'use client';

// IMPORTACIONES
import { useState } from 'react'; // Texto de la retroalimentación
import Link from 'next/link'; // Navegación interna
import clsx from 'clsx'; // Composición de clases condicionales
import MiniaturaVideo from '@/componentes/coaching/MiniaturaVideo'; // Miniatura
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { href_revision } from '@/servicios/coach'; // Enlace a la revisión
import { calificar_video } from '@/servicios/revisiones'; // Retroalimentación
import { texto_peso } from '@/lib/calculos_entrenamiento'; // "80 kg" o "Sin peso"
import { formatear_fecha } from '@/lib/fechas'; // Fechas
import type { UsuarioAtleta, VideoTecnica } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsFilaVideo
{
    atleta: UsuarioAtleta;
    video: VideoTecnica;
    mostrar_atleta?: boolean;
}

// FUNCIONES
// Nombre del archivo, o uno armado con ejercicio y peso (fileOf de legacy)
function nombre_archivo(video_val: VideoTecnica)
{
    return video_val.archivo || `${video_val.ejercicio.replace(/\s+/g, '_')}_${video_val.peso || 0}kg.mp4`;
}

// COMPONENTE PRINCIPAL
// Video con sus datos y un formulario de retroalimentación rápida (videoRow y sendFeedback de legacy)
export default function FilaVideo({ atleta, video, mostrar_atleta }: PropsFilaVideo)
{
    const [texto_val, set_texto_val] = useState(video.retroalimentacion ?? ''); // Retroalimentación
    const [mensaje_val, set_mensaje_val] = useState(''); // Error visible

    // Valida y envía la retroalimentación
    function manejar_enviar(evento_val: React.FormEvent<HTMLFormElement>)
    {
        evento_val.preventDefault();

        if (texto_val.trim().length < 3)
        {
            set_mensaje_val('Escribe una retroalimentación breve.');

            return;
        }

        calificar_video(atleta.correo, video.id, { retroalimentacion: texto_val.trim() });
        set_mensaje_val('');
        notificar(`Feedback enviado a ${atleta.nombre.split(' ')[0]}`);
    }

    return (
        <article className="vrow">
            <div className="vthumb"><MiniaturaVideo video={video} /></div>
            <div className="vbody">
                <div className="row between wrap" style={{ gap: 8 }}><b>{nombre_archivo(video)}</b><span className={clsx('tag', video.estado !== 'Pendiente' && 'neon')}>{video.estado}</span></div>
                <span className="muted small">{mostrar_atleta ? `${atleta.nombre} · ` : ''}{video.ejercicio} · {texto_peso(video.peso)}{video.reps ? ` · ${video.reps} reps` : ''} · Enviado el {formatear_fecha(video.fecha)}</span>
                {video.nota ? <span className="muted small">«{video.nota}»</span> : null}
                <form className="fbform" noValidate onSubmit={manejar_enviar}>
                    <textarea className="input reg-notes" rows={2} maxLength={400} placeholder="Escribir retroalimentación sencilla…" aria-label={`Retroalimentación para ${atleta.nombre}`} value={texto_val} onChange={(evento) => set_texto_val(evento.target.value)} />
                    <p className="form-msg" role="status" aria-live="polite">{mensaje_val}</p>
                    <div className="row wrap">
                        <button className="btn btn-primary btn-sm" type="submit">{video.retroalimentacion ? 'Actualizar feedback' : 'Enviar feedback'}</button>
                        <Link className="btn btn-ghost btn-sm" href={href_revision(atleta, video)}>Revisión detallada</Link>
                    </div>
                </form>
            </div>
        </article>
    );
}
