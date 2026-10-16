// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaCoachAtleta from '@/componentes/coaching/VistaCoachAtleta'; // Vista Coach

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Coach',
};

// COMPONENTE PRINCIPAL
export default function PaginaVistaCoachAtleta()
{
    return <VistaCoachAtleta />;
}
