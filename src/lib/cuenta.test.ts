// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { a_valor_bd, desde_valor_bd, validar_contrasena, validar_correo } from './cuenta'; // Funciones a probar

// COMPONENTE PRINCIPAL
describe('cuenta', () =>
{
    it('acepta correos con usuario, dominio y extensión', () =>
    {
        expect(validar_correo('ana@correo.com')).toBe(true);
        expect(validar_correo('alumno@itt.edu.mx')).toBe(true);
        expect(validar_correo('Ana.Lopez+gym@Gmail.COM')).toBe(true);
    });

    it('rechaza correos sin @, sin dominio o sin extensión', () =>
    {
        expect(validar_correo('anacorreo.com')).toBe(false);
        expect(validar_correo('ana@')).toBe(false);
        expect(validar_correo('ana@correo')).toBe(false);
        expect(validar_correo('ana@correo.c')).toBe(false);
        expect(validar_correo('ana@correo.123')).toBe(false);
        expect(validar_correo('ana@.com')).toBe(false);
        expect(validar_correo('ana @correo.com')).toBe(false);
    });

    it('pide 8 caracteres con minúscula, mayúscula y número', () =>
    {
        expect(validar_contrasena('Virtus2026')).toBeNull();
        expect(validar_contrasena('Vi2026')).toMatch('8 caracteres');
        expect(validar_contrasena('VIRTUS2026')).toMatch('minúscula');
        expect(validar_contrasena('virtus2026')).toMatch('mayúscula');
        expect(validar_contrasena('VirtusVirtus')).toMatch('número');
    });

    it('convierte entre texto visible y enum de la base de datos', () =>
    {
        expect(a_valor_bd('Definición')).toBe('definicion');
        expect(a_valor_bd('HYROX')).toBe('hyrox');
        expect(desde_valor_bd(['Volumen', 'Definición'] as const, 'definicion', 'Volumen')).toBe('Definición');
        expect(desde_valor_bd(['Volumen', 'Definición'] as const, null, 'Volumen')).toBe('Volumen');
    });
});
