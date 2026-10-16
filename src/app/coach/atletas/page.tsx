// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaAtletas from '@/componentes/coaching/VistaAtletas'; // Búsqueda y lista de clientes

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Atletas',
};

// COMPONENTE PRINCIPAL
export default function Atletas()
{
    return <VistaAtletas />;
}
