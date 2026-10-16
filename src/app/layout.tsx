// IMPORTACIONES
import type { Metadata, Viewport } from 'next'; // Tipos de metadata y viewport
import { Archivo, Inter } from 'next/font/google'; // Fuentes alojadas en el propio dominio
import './globals.css'; // Tokens, utilidades y Tailwind

// VARIABLES
// Archivo variable con eje de ancho (62 a 125) y pesos de 100 a 900
const fuente_archivo = Archivo({
    subsets: ['latin'],
    axes: ['wdth'],
    display: 'swap',
    variable: '--fuente-archivo',
});

// Inter solo con los pesos que usa legacy
const fuente_inter = Inter({
    subsets: ['latin'],
    weight: ['300', '400', '600', '700'],
    display: 'swap',
    variable: '--fuente-inter',
});

const descripcion_sitio = 'Plataforma web para hipertrofia, running y HYROX. Registra tu sesión completa después de entrenar, recibe la revisión de técnica de un coach y sube una foto para identificar máquinas.'; // Descripción para buscadores y redes

export const metadata: Metadata = {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
    title: 'VIRTUS — Entrena sin fricción',
    description: descripcion_sitio,
    openGraph: {
        type: 'website',
        title: 'VIRTUS — Entrena sin fricción',
        description: descripcion_sitio,
        images: ['/assets/imagenes/og.png'],
    },
    twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    themeColor: '#121212',
};

// COMPONENTE PRINCIPAL
export default function RootLayout({ children }: LayoutProps<'/'>)
{
    return (
        <html lang="es-MX" className={`${fuente_archivo.variable} ${fuente_inter.variable}`}>
            <body className="min-w-[1024px] bg-fondo font-texto text-texto">
                {children}
                {/* Aviso fijo en los despliegues de vista previa de Vercel */}
                {process.env.NEXT_PUBLIC_APP_ENV === 'preview' ? <div className="pointer-events-none fixed right-4 bottom-4 z-[100] rounded-pildora bg-peligro px-3 py-1 text-xs font-semibold text-fondo etiqueta">Entorno de pruebas</div> : null}
            </body>
        </html>
    );
}
