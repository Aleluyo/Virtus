// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { crear_aleatorio, crear_id, crear_uuid, es_uuid, redondear_2_5 } from './numeros'; // Funciones a probar
import { capitalizar, formatear_kg, formatear_numero, iniciales, normalizar, plural, primer_entero } from './formato'; // Formato de texto

// COMPONENTE PRINCIPAL
describe('numeros y formato', () =>
{
    it('redondea a múltiplos de 2.5', () =>
    {
        expect(redondear_2_5(71)).toBe(70);
        expect(redondear_2_5(73.8)).toBe(75);
    });

    it('repite la misma serie con la misma semilla y queda en [0, 1)', () =>
    {
        const primero_val = crear_aleatorio('ana@demo.virtus'); // Generador A
        const segundo_val = crear_aleatorio('ana@demo.virtus'); // Generador B con la misma semilla
        const valores_a = [primero_val(), primero_val(), primero_val()]; // Serie A

        expect([segundo_val(), segundo_val(), segundo_val()]).toEqual(valores_a);
        expect(valores_a.every((valor_val) => valor_val >= 0 && valor_val < 1)).toBe(true);
    });

    it('crea ids distintos con su prefijo', () =>
    {
        const id_a = crear_id('r'); // Primer id
        const id_b = crear_id('r'); // Segundo id

        expect(id_a.startsWith('r')).toBe(true);
        expect(id_a).not.toBe(id_b);
    });

    it('crea UUID válidos y distingue los ids antiguos', () =>
    {
        const uuid_a = crear_uuid(); // Primer UUID
        const uuid_b = crear_uuid(); // Segundo UUID

        expect(es_uuid(uuid_a)).toBe(true);
        expect(es_uuid(uuid_b)).toBe(true);
        expect(uuid_a).not.toBe(uuid_b);
        expect(es_uuid('r1abc')).toBe(false);
        expect(es_uuid('')).toBe(false);
    });

    it('formatea textos de la interfaz', () =>
    {
        expect(formatear_kg(80)).toBe('80 kg');
        expect(formatear_kg(82.5)).toBe('82.5 kg');
        expect(iniciales('Ana María López')).toBe('AM');
        expect(normalizar('Técnica')).toBe('tecnica');
        expect(plural(1, 'video', 'videos')).toBe('1 video');
        expect(plural(3, 'video', 'videos')).toBe('3 videos');
        expect(primer_entero('10–12')).toBe(10);
        expect(primer_entero('abc')).toBe(0);
        expect(formatear_numero(1234.5, 1)).toBe('1,234.5');
        expect(capitalizar('hola')).toBe('Hola');
        expect(capitalizar('')).toBe('');
        expect(iniciales('')).toBe('');
    });
});
