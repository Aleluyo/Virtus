// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { formatear_duracion, formatear_hh_mm, formatear_ritmo, formatear_tiempo, hms_a_segundos, parsear_hh_mm, parsear_tiempo, rellenar_2, segundos_a_hms } from './formato_tiempo'; // Funciones a probar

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

    it('convierte segundos a horas, minutos y segundos, con casos borde', () =>
    {
        expect(segundos_a_hms(3725)).toEqual({ h: '1', m: '2', s: '5' });
        expect(segundos_a_hms(0)).toEqual({ h: '0', m: '0', s: '0' });
        expect(segundos_a_hms(-90)).toEqual({ h: '0', m: '0', s: '0' });
        expect(segundos_a_hms(NaN)).toEqual({ h: '0', m: '0', s: '0' });
        expect(segundos_a_hms(Infinity)).toEqual({ h: '0', m: '0', s: '0' });
        expect(segundos_a_hms(59.6)).toEqual({ h: '0', m: '1', s: '0' });
        expect(segundos_a_hms(25 * 3600 + 61)).toEqual({ h: '25', m: '1', s: '1' });
    });

    it('convierte horas, minutos y segundos a segundos, con casos borde', () =>
    {
        expect(hms_a_segundos('1', '02', '05')).toBe(3725);
        expect(hms_a_segundos('', '42', '30')).toBe(2550);
        expect(hms_a_segundos('', '', '')).toBe(0);
        expect(hms_a_segundos('', '60', '0')).toBeNaN();
        expect(hms_a_segundos('', '0', '60')).toBeNaN();
        expect(hms_a_segundos('', '-1', '0')).toBeNaN();
        expect(hms_a_segundos('', '1.5', '0')).toBeNaN();
        expect(hms_a_segundos('', 'abc', '0')).toBeNaN();
        expect(hms_a_segundos('25', '00', '00')).toBe(25 * 3600);
        expect(hms_a_segundos('99', '00', '00')).toBe(99 * 3600);
        expect(hms_a_segundos('100', '00', '00')).toBeNaN();
    });

    it('la ida y vuelta conserva los segundos', () =>
    {
        const partes_val = segundos_a_hms(90061); // 25 h 1 min 1 s

        expect(hms_a_segundos(partes_val.h, partes_val.m, partes_val.s)).toBe(90061);
    });

    it('formatea el ritmo en casos borde', () =>
    {
        expect(formatear_ritmo(0)).toBe('0:00');
        expect(formatear_ritmo(-90)).toBe('1:30');
        expect(formatear_ritmo(299.6)).toBe('5:00');
        expect(formatear_ritmo(90000)).toBe('1500:00');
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
