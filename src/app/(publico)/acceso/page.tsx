// IMPORTACIONES
import { Suspense } from 'react'; // Lee ?modo y ?rol en el cliente
import type { Metadata } from 'next'; // Tipo de la metadata
import FormularioAcceso from '@/componentes/acceso/FormularioAcceso'; // Login y registro
import '@/estilos/app.css'; // Estilos portados de legacy/VIRTUS App.html

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Iniciar sesión',
};

// COMPONENTE PRINCIPAL
// Iniciar sesión o crear cuenta (?modo=registro, &rol=coach)
export default function Acceso()
{
    return (
        <Suspense>
            <FormularioAcceso />
        </Suspense>
    );
}
