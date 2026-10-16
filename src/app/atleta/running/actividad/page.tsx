// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaActividad from '@/componentes/running/VistaActividad'; // Mi actividad

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Running · Mi actividad',
};

// COMPONENTE PRINCIPAL
export default function Actividad()
{
    return <VistaActividad />;
}
