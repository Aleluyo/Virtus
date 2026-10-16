// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaHoy from '@/componentes/entrenamiento/VistaHoy'; // Vista Hoy

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Hoy',
};

// COMPONENTE PRINCIPAL
export default function Hoy()
{
    return <VistaHoy />;
}
