// IMPORTACIONES
import type { NextConfig } from 'next'; // Tipo de la configuración de Next.js

// VARIABLES
// Encabezados de seguridad para todas las rutas. La CSP solo fija frame-ancestors (contra clickjacking):
// una CSP completa de scripts e imágenes va aparte y primero en modo Report-Only, porque puede romper la app.
const encabezados_seguridad = [
    { key: 'Content-Security-Policy', value: 'frame-ancestors \'self\'' },
    { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' },
];

const configuracion_next: NextConfig = {
    // Se aplican a páginas y a los archivos de public/
    headers: async () => [{ source: '/:path*', headers: encabezados_seguridad }],
    cacheComponents: true, // Valor por defecto de create-next-app 16.4
    partialPrefetching: true, // Valor por defecto de create-next-app 16.4
    experimental: {
        // Las áreas con sesión se pintan en el cliente desde localStorage; solo se validan los segmentos que declaren `instant`
        instantInsights: { validationLevel: 'manual-warning' },
    },
    allowedDevOrigins: ['192.168.*.*'], // next dev bloquea otros orígenes; así la app se prueba desde la red local (IP del Mac o el celular)
    agentRules: false, // Evita que next dev genere AGENTS.md; las reglas viven en GUIA-DESARROLLO.md
    images: {
        formats: ['image/avif', 'image/webp'], // Formatos modernos para next/image
    },
    turbopack: {
        rules: {
            // Tailwind v4 procesado por Turbopack
            '*.css': {
                loaders: ['@tailwindcss/turbopack'],
                as: '*.css',
            },
        },
    },
};

// COMPONENTE PRINCIPAL
export default configuracion_next;
