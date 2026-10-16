'use client';

// IMPORTACIONES
import { useEffect, useRef } from 'react'; // Teclado, foco y bloqueo del fondo
import { createPortal } from 'react-dom'; // Monta el diálogo al final del body, como legacy

// TIPOS
interface PropsModal
{
    id_titulo: string;
    al_cerrar: () => void;
    clase_zona?: string;
    children: React.ReactNode;
}

// COMPONENTE PRINCIPAL
// Diálogo modal (.modal de legacy): cierra con Escape o clic en el fondo y devuelve el foco al cerrarse.
// El contenido (la tarjeta .modal-card o .modal del dashboard) lo pone quien lo usa.
export default function Modal({ id_titulo, al_cerrar, clase_zona = 'zona-app', children }: PropsModal)
{
    const ref_fondo = useRef<HTMLDivElement>(null); // Capa oscura del diálogo
    const ref_cerrar = useRef(al_cerrar); // Último manejador sin re-suscribir eventos

    useEffect(() =>
    {
        ref_cerrar.current = al_cerrar;
    });

    // Escape cierra, el primer campo recibe el foco y al cerrar vuelve al elemento anterior
    useEffect(() =>
    {
        const elemento_previo = document.activeElement as HTMLElement | null; // Foco antes de abrir

        // Cerrar con la tecla Escape
        function manejar_tecla(evento: KeyboardEvent)
        {
            if (evento.key === 'Escape')
            {
                ref_cerrar.current();
            }
        }

        document.addEventListener('keydown', manejar_tecla);
        const temporizador_foco = setTimeout(() =>
        {
            ref_fondo.current?.querySelector<HTMLElement>('input:not([type=hidden]),select,textarea,button')?.focus();
        }, 50);

        return () =>
        {
            clearTimeout(temporizador_foco);
            document.removeEventListener('keydown', manejar_tecla);
            elemento_previo?.focus?.();
        };
    }, []);

    // Clic en la capa oscura (no en la tarjeta) o en un elemento con data-cerrar
    function manejar_clic(evento: React.MouseEvent<HTMLDivElement>)
    {
        const objetivo_clic = evento.target as HTMLElement; // Elemento pulsado

        if (objetivo_clic === ref_fondo.current || objetivo_clic.closest('[data-cerrar]'))
        {
            al_cerrar();
        }
    }

    // El portal sale de la zona: se vuelve a envolver para conservar los estilos acotados
    return createPortal(
        <div className={clase_zona} style={{ minHeight: 0, background: 'none' }}>
            <div ref={ref_fondo} className={clase_zona === 'zona-app' ? 'modal' : 'modal-overlay'} role="dialog" aria-modal="true" aria-labelledby={id_titulo} onClick={manejar_clic}>
                {children}
            </div>
        </div>,
        document.body
    );
}
