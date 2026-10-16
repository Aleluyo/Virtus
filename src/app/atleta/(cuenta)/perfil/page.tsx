// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaPerfil from '@/componentes/perfil/VistaPerfil'; // Vista Perfil

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Perfil',
};

// COMPONENTE PRINCIPAL
export default function PaginaVistaPerfil()
{
    return <VistaPerfil />;
}
