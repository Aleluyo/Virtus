// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaResumen from '@/componentes/hyrox/VistaResumen'; // Resumen

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — HYROX · Resumen',
};

// COMPONENTE PRINCIPAL
export default function Resumen()
{
    return <VistaResumen />;
}
