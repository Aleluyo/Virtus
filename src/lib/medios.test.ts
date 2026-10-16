// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { ruta_poster, ruta_video } from './medios'; // Funciones a probar

// COMPONENTE PRINCIPAL
describe('medios', () =>
{
    it('usa la versión ligera en ventanas chicas o de baja densidad', () =>
    {
        expect(ruta_video('fuerza_bucle', 1280, 1)).toBe('/assets/videos/fuerza_bucle-ligero.mp4');
        expect(ruta_video('fuerza_bucle', 1440, 2)).toBe('/assets/videos/fuerza_bucle.mp4');
        expect(ruta_video('fuerza_bucle', 1920, 1)).toBe('/assets/videos/fuerza_bucle.mp4');
    });

    it('arma la ruta del póster', () =>
    {
        expect(ruta_poster('precarga')).toBe('/assets/videos/precarga.webp');
    });
});
