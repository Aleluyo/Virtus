// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaObjetivos from '@/componentes/running/VistaObjetivos'; // Objetivos

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Running · Objetivos',
};

// COMPONENTE PRINCIPAL
export default function Objetivos()
{
    return <VistaObjetivos />;
}
