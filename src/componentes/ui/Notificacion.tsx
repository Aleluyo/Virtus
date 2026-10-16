'use client';

// IMPORTACIONES
import { useEffect } from 'react'; // Temporizador para ocultar
import clsx from 'clsx'; // Composición de clases condicionales
import { useNotificacion } from '@/estado/useNotificacion'; // Mensaje activo

// TIPOS
interface PropsNotificacion
{
    estilo?: 'app' | 'dashboard';
}

// COMPONENTE PRINCIPAL
// Toast inferior: en la App aparece y se quita a los 2.4 s; en los dashboards se desliza y dura 3.2 s
export default function Notificacion({ estilo = 'app' }: PropsNotificacion)
{
    const mensaje = useNotificacion((estado) => estado.mensaje); // Texto a mostrar
    const tipo = useNotificacion((estado) => estado.tipo); // ok o aviso
    const contador_val = useNotificacion((estado) => estado.contador_val); // Cambia en cada aviso nuevo
    const ocultar = useNotificacion((estado) => estado.ocultar); // Cierra el aviso

    // Ocultar después del tiempo de legacy, reiniciando si llega otro aviso
    useEffect(() =>
    {
        if (!mensaje)
        {
            return;
        }

        const temporizador_val = setTimeout(ocultar, estilo === 'app' ? 2400 : 3200);

        return () => clearTimeout(temporizador_val);
    }, [mensaje, contador_val, estilo, ocultar]);

    // Versión de la App: se monta solo cuando hay mensaje
    if (estilo === 'app')
    {
        return mensaje ? (
            <div key={contador_val} className="toast" role="status">
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.5 3.5L13 5" /></svg>
                {mensaje}
            </div>
        ) : null;
    }

    return (
        <div
            className={clsx('toast', mensaje && 'show')}
            role="status"
            aria-live="polite"
            style={{ borderColor: tipo === 'aviso' ? 'rgba(255,77,77,.5)' : 'var(--border-color)' }}
        >
            <div className="toast-icon" style={{ background: tipo === 'aviso' ? 'var(--danger)' : 'var(--accent-lime)' }}>
                <svg viewBox="0 0 12 12" fill="none" width="12" height="12" aria-hidden="true"><path d="M2 6l2.5 2.5L10 3.5" stroke="var(--color-fondo)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </div>
            <span>{mensaje}</span>
        </div>
    );
}
