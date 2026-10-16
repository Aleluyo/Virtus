// IMPORTACIONES
import { redirect } from 'next/navigation'; // Redirección del servidor

// COMPONENTE PRINCIPAL
// /coach lleva a la Bandeja
export default function InicioCoach()
{
    redirect('/coach/bandeja');
}
