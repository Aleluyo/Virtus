// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { formatear_duracion, formatear_hh_mm, formatear_ritmo, formatear_tiempo, parsear_hh_mm, parsear_tiempo, rellenar_2 } from './formato_tiempo'; // Funciones a probar

// COMPONENTE PRINCIPAL
describe('formato_tiempo', () =>
{
    it('rellena con dos dígitos y descarta el signo', () =>
    {
        expect(rellenar_2(5)).toBe('05');
        expect(rellenar_2(-7)).toBe('07');
    });

    it('formatea segundos con y sin horas', () =>
    {
        expect(formatear_tiempo(0)).toBe('0:00');
        expect(formatear_tiempo(2550)).toBe('42:30');
        expect(formatear_tiempo(3725)).toBe('1:02:05');
        expect(formatear_ritmo(3725)).toBe('62:05');
    });

    it('parsea mm:ss y h:mm:ss, y rechaza texto', () =>
    {
        expect(parsear_tiempo('42:30')).toBe(2550);
        expect(parsear_tiempo('1:02:05')).toBe(3725);
        expect(parsear_tiempo('abc')).toBeNaN();
    });

    it('formatea la duración larga', () =>
    {
        expect(formatear_duracion(2520)).toBe('42 min');
        expect(formatear_duracion(3900)).toBe('1 h 05 min');
    });

    it('convierte entre minutos y hh:mm', () =>
    {
        expect(formatear_hh_mm(50)).toBe('00:50');
        expect(parsear_hh_mm('01:15')).toBe(75);
        expect(parsear_hh_mm('45')).toBe(45);
        expect(parsear_hh_mm('')).toBeNaN();
    });
});
