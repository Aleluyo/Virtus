// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaSimulacro from '@/componentes/hyrox/VistaSimulacro'; // Simulacro

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — HYROX · Simulacro',
};

// COMPONENTE PRINCIPAL
export default function Simulacro()
{
    return <VistaSimulacro />;
}
