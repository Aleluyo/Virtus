// IMPORTACIONES
import type { Metadata } from 'next'; // Tipo de la metadata de la página
import './globals.css'; // Estilos globales y Tailwind

// VARIABLES
export const metadata: Metadata = {
    title: 'VIRTUS — Entrena sin fricción',
};

// COMPONENTE PRINCIPAL
export default function RootLayout({ children }: LayoutProps<'/'>)
{
    return (
        <html lang="es">
            <body>{children}</body>
        </html>
    );
}
