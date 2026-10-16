// IMPORTACIONES
import { redirect } from 'next/navigation'; // Redirección del servidor

// COMPONENTE PRINCIPAL
// /atleta/running lleva a Mi actividad
export default function InicioRunning()
{
    redirect('/atleta/running/actividad');
}
