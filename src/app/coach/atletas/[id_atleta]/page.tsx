// IMPORTACIONES
import { Suspense } from 'react'; // Lee ?pestana y ?s en el cliente
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaAtletas from '@/componentes/coaching/VistaAtletas'; // Ficha del atleta

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Ficha del atleta',
};

// COMPONENTE PRINCIPAL
// El id es el correo del atleta
export default async function FichaAtleta(props: PageProps<'/coach/atletas/[id_atleta]'>)
{
    const { id_atleta } = await props.params; // Segmento dinámico

    return (
        <Suspense>
            <VistaAtletas correo_atleta={decodeURIComponent(id_atleta)} />
        </Suspense>
    );
}
