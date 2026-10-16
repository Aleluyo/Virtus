// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaAnalytics from '@/componentes/hyrox/VistaAnalytics'; // Analytics

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — HYROX · Analytics',
};

// COMPONENTE PRINCIPAL
export default function Analytics()
{
    return <VistaAnalytics />;
}
