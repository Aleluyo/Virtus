// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaRegistro from '@/componentes/entrenamiento/VistaRegistro'; // Registro serie por serie

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Registro',
};

// COMPONENTE PRINCIPAL
export default function Registro()
{
    return <VistaRegistro />;
}
