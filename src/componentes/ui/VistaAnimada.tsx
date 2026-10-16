'use client';

// IMPORTACIONES
import { usePathname } from 'next/navigation'; // Ruta actual

// TIPOS
interface PropsVistaAnimada
{
    children: React.ReactNode;
}

// COMPONENTE PRINCIPAL
// Contenedor principal de cada vista; se vuelve a montar al cambiar de ruta para repetir la entrada (main.view de legacy)
export default function VistaAnimada({ children }: PropsVistaAnimada)
{
    const ruta_actual = usePathname(); // Clave para remontar

    return <main key={ruta_actual} className="view" id="view" tabIndex={-1}>{children}</main>;
}
