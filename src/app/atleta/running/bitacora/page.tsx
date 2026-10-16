// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaBitacora from '@/componentes/running/VistaBitacora'; // Bitácora de carreras

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Running · Bitácora',
};

// COMPONENTE PRINCIPAL
export default function Bitacora()
{
    return <VistaBitacora />;
}
