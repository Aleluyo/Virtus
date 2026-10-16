// IMPORTACIONES
import { defineConfig } from 'vitest/config'; // Configuración de Vitest
import { fileURLToPath } from 'node:url'; // Ruta absoluta de src

// COMPONENTE PRINCIPAL
// Resuelve el alias @/ igual que tsconfig.json
export default defineConfig({
    resolve: {
        alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
});
