// IMPORTACIONES
import { defineConfig, globalIgnores } from 'eslint/config'; // Utilidades de la configuración plana de ESLint
import nextVitals from 'eslint-config-next/core-web-vitals'; // Reglas de Next.js y Core Web Vitals
import nextTs from 'eslint-config-next/typescript'; // Reglas de TypeScript para Next.js
import stylistic from '@stylistic/eslint-plugin'; // Reglas de formato de la guía de estilo

// VARIABLES
// Formato obligatorio de GUIA-DESARROLLO.md: Allman, 4 espacios, punto y coma y comillas
const reglas_estilo = {
    '@stylistic/brace-style': ['error', 'allman', { allowSingleLine: true }],
    '@stylistic/indent': ['error', 4],
    '@stylistic/semi': ['error', 'always'],
    '@stylistic/quotes': ['error', 'single', { avoidEscape: true }],
    '@stylistic/jsx-quotes': ['error', 'prefer-double'],
};

// COMPONENTE PRINCIPAL
export default defineConfig([
    ...nextVitals,
    ...nextTs,
    {
        plugins: { '@stylistic': stylistic },
        rules: reglas_estilo,
    },
    // Ignorados de Next más el sitio legacy, el grafo, los reportes y el script de CI viejo
    globalIgnores([
        '.next/**',
        'out/**',
        'build/**',
        'next-env.d.ts',
        'legacy/**',
        'graphify-out/**',
        'docs/**',
        'tasks/**',
        '.claude/**',
        'scripts/**',
        'src/tipos/supabase.ts', // Lo genera `supabase gen types`; se sobrescribe en cada regeneración
    ]),
]);
