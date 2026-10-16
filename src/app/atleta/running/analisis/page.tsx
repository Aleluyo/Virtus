// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaAnalisis from '@/componentes/running/VistaAnalisis'; // Análisis

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Running · Análisis',
};

// COMPONENTE PRINCIPAL
export default function Analisis()
{
    return <VistaAnalisis />;
}
