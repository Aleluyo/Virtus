// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaPerfilCoach from '@/componentes/coaching/VistaPerfilCoach'; // Perfil y preferencias

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Perfil',
};

// COMPONENTE PRINCIPAL
export default function PerfilCoach()
{
    return <VistaPerfilCoach />;
}
