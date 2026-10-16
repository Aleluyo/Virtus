// IMPORTACIONES
import { redirect } from 'next/navigation'; // Redirección del servidor

// COMPONENTE PRINCIPAL
// /atleta lleva a Hoy
export default function InicioAtleta()
{
    redirect('/atleta/hoy');
}
