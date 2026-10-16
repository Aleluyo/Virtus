// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaEscaner from '@/componentes/escaner/VistaEscaner'; // Escáner de máquinas

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Escáner IA',
};

// COMPONENTE PRINCIPAL
export default function Escaner()
{
    return <VistaEscaner />;
}
