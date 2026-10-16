// IMPORTACIONES
import type { NextConfig } from 'next'; // Tipo de la configuración de Next.js

// VARIABLES
const configuracion_next: NextConfig = {
    cacheComponents: true, // Valor por defecto de create-next-app 16.4
    partialPrefetching: true, // Valor por defecto de create-next-app 16.4
    experimental: {
        // Las áreas con sesión se pintan en el cliente desde localStorage; solo se validan los segmentos que declaren `instant`
        instantInsights: { validationLevel: 'manual-warning' },
    },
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
