// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaRevision from '@/componentes/coaching/VistaRevision'; // Revisión por segundo

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Revisión',
};

// COMPONENTE PRINCIPAL
// El id es "correo|id del video"
export default async function Revision(props: PageProps<'/coach/bandeja/[id_revision]'>)
{
    const { id_revision } = await props.params; // Segmento dinámico

    return <VistaRevision id_revision={decodeURIComponent(id_revision)} />;
}
