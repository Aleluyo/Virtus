// IMPORTACIONES
import { Suspense } from 'react'; // Lee ?pestana en el cliente
import type { Metadata } from 'next'; // Tipo de la metadata
import VistaBandeja from '@/componentes/coaching/VistaBandeja'; // Videos y notificaciones

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Bandeja',
};

// COMPONENTE PRINCIPAL
export default function Bandeja()
{
    return (
        <Suspense>
            <VistaBandeja />
        </Suspense>
    );
}
