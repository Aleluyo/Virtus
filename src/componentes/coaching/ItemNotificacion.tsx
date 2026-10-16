'use client';

// IMPORTACIONES
import Link from 'next/link'; // Navegación interna
import clsx from 'clsx'; // Composición de clases condicionales
import { marcar_evento_visto } from '@/servicios/coach'; // Leídas
import { hace_cuanto } from '@/lib/fechas'; // "Hace N d"
import type { EventoCoach } from '@/servicios/coach'; // Evento del coach

// TIPOS
interface PropsItemNotificacion
{
    evento: EventoCoach;
    leida: boolean;
    hoy: Date;
}

// COMPONENTE PRINCIPAL
// Notificación que lleva a la ficha y se marca como leída al abrirla (notifHTML de legacy)
export default function ItemNotificacion({ evento, leida, hoy }: PropsItemNotificacion)
{
    return (
        <Link className={clsx('notif', !leida && 'unread')} href={evento.href} onClick={() => marcar_evento_visto(evento.id)}>
            <span className="bell">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M6 9a6 6 0 1112 0c0 5 2 6 2 6H4s2-1 2-6z" /><path d="M10 19a2 2 0 004 0" /></svg>
            </span>
            <span className="nt"><b>{evento.texto}</b><small>{evento.detalle ? `${evento.detalle} · ` : ''}{hace_cuanto(evento.fecha, hoy)}</small></span>
        </Link>
    );
}
