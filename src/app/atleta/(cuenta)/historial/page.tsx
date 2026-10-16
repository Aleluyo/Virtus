// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaHistorial from '@/componentes/entrenamiento/VistaHistorial'; // Vista Historial

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Historial',
};

// COMPONENTE PRINCIPAL
export default function PaginaVistaHistorial()
{
    return <VistaHistorial />;
}
