'use client';

// IMPORTACIONES
import { useEffect } from 'react'; // Bloqueo del scroll del fondo
import Modal from '@/componentes/ui/Modal'; // Diálogo base
import { IconoCerrar } from '@/componentes/running/Iconos'; // Ícono de cerrar

// TIPOS
interface PropsModalDashboard
{
    antetitulo: string;
    titulo: string;
    ancho?: boolean;
    ancho_maximo?: number; // Ancho máximo en px para modales con más contenido
    clase_zona?: string;
    pie: React.ReactNode;
    al_cerrar: () => void;
    al_enviar?: (evento_val: React.FormEvent<HTMLFormElement>) => void;
    children: React.ReactNode;
}

// COMPONENTE PRINCIPAL
// Modal de los dashboards: encabezado, cuerpo con scroll y pie de botones; bloquea el scroll del fondo (openModal de legacy)
export default function ModalDashboard({ antetitulo, titulo, ancho, ancho_maximo, clase_zona = 'zona-running', pie, al_cerrar, al_enviar, children }: PropsModalDashboard)
{
    // Mientras está abierto el documento no hace scroll
    useEffect(() =>
    {
        document.documentElement.style.overflow = 'hidden';

        return () =>
        {
            document.documentElement.style.overflow = '';
        };
    }, []);

    return (
        <Modal id_titulo="m-title" al_cerrar={al_cerrar} clase_zona={clase_zona}>
            <form className="modal" noValidate style={ancho_maximo ? { maxWidth: ancho_maximo } : ancho ? { maxWidth: 640 } : undefined} onSubmit={(evento_val) => { evento_val.preventDefault(); al_enviar?.(evento_val); }}>
                <div className="modal-head">
                    <div><p className="eyebrow" style={{ marginBottom: 4 }}>{antetitulo}</p><h2 id="m-title">{titulo}</h2></div>
                    <button type="button" className="modal-close" data-cerrar aria-label="Cerrar"><IconoCerrar /></button>
                </div>
                <div className="modal-body">{children}</div>
                <div className="modal-foot">{pie}</div>
            </form>
        </Modal>
    );
}
