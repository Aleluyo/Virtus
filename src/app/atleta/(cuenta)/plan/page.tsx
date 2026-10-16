// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaPlan from '@/componentes/entrenamiento/VistaPlan'; // Vista Plan

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Plan',
};

// COMPONENTE PRINCIPAL
export default function PaginaVistaPlan()
{
    return <VistaPlan />;
}
