// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaAvance from '@/componentes/avance/VistaAvance'; // Vista Avance

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Avance',
};

// COMPONENTE PRINCIPAL
export default function PaginaVistaAvance()
{
    return <VistaAvance />;
}
