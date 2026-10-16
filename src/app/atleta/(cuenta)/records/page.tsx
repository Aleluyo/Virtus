// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaRecords from '@/componentes/entrenamiento/VistaRecords'; // Vista Récords

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Récords',
};

// COMPONENTE PRINCIPAL
export default function PaginaVistaRecords()
{
    return <VistaRecords />;
}
