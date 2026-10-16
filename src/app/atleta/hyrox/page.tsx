// IMPORTACIONES
import { redirect } from 'next/navigation'; // Redirección del servidor

// COMPONENTE PRINCIPAL
// /atleta/hyrox lleva al Resumen
export default function InicioHyrox()
{
    redirect('/atleta/hyrox/resumen');
}
