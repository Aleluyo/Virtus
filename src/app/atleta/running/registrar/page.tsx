// IMPORTACIONES
import { Suspense } from 'react'; // Lee ?fecha y ?editar en el cliente
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaRegistrarCarrera from '@/componentes/running/VistaRegistrarCarrera'; // Registrar o editar carrera

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Running · Registrar',
};

// COMPONENTE PRINCIPAL
export default function Registrar()
{
    return (
        <Suspense>
            <VistaRegistrarCarrera />
        </Suspense>
    );
}
