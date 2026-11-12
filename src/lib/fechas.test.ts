// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { clave_fecha, dia_semana, dias_entre, fecha_de_clave, fecha_mas_reciente, hace_cuanto, lunes_de, rango_periodo, sumar_dias } from './fechas'; // Funciones a probar

// COMPONENTE PRINCIPAL
describe('fechas', () =>
{
    it('encuentra la fecha más reciente sin ordenar', () =>
    {
        const registros_val = [{ fecha: '2026-10-02' }, { fecha: '2026-10-14' }, { fecha: '2025-12-31' }, { fecha: '2026-10-14' }]; // Desordenados y con repetidos

        expect(fecha_mas_reciente(registros_val)).toBe('2026-10-14');
        expect(fecha_mas_reciente(registros_val)).toBe(registros_val.map((registro_val) => registro_val.fecha).sort().slice(-1)[0]);
        expect(fecha_mas_reciente([{ fecha: '2026-01-01' }])).toBe('2026-01-01');
        expect(fecha_mas_reciente([])).toBeUndefined();
    });

    it('convierte entre fecha y clave', () =>
    {
        expect(clave_fecha(new Date(2026, 9, 5))).toBe('2026-10-05');
        expect(fecha_de_clave('2026-10-05').getDate()).toBe(5);
    });

    it('suma días cruzando de mes sin mutar la original', () =>
    {
        const original_val = new Date(2026, 9, 30); // 30 de octubre

        expect(clave_fecha(sumar_dias(original_val, 3))).toBe('2026-11-02');
        expect(clave_fecha(original_val)).toBe('2026-10-30');
    });

    it('usa lunes como primer día de la semana', () =>
    {
        expect(dia_semana(new Date(2026, 9, 12))).toBe(0);
        expect(dia_semana(new Date(2026, 9, 18))).toBe(6);
        expect(clave_fecha(lunes_de(new Date(2026, 9, 15)))).toBe('2026-10-12');
    });

    it('calcula rangos de semana, mes y año', () =>
    {
        const [inicio_semana, fin_semana] = rango_periodo('semana', new Date(2026, 9, 15)); // Semana del 15 de octubre

        expect(clave_fecha(inicio_semana)).toBe('2026-10-12');
        expect(clave_fecha(fin_semana)).toBe('2026-10-19');
        expect(clave_fecha(rango_periodo('mes', new Date(2026, 9, 15))[1])).toBe('2026-11-01');
        expect(clave_fecha(rango_periodo('anio', new Date(2026, 9, 15))[0])).toBe('2026-01-01');
    });

    it('describe cuánto pasó desde una fecha', () =>
    {
        const hoy_val = new Date(2026, 9, 15); // Referencia

        expect(dias_entre(new Date(2026, 9, 10), hoy_val)).toBe(5);
        expect(hace_cuanto('2026-10-15', hoy_val)).toBe('Hoy');
        expect(hace_cuanto('2026-10-14', hoy_val)).toBe('Ayer');
        expect(hace_cuanto('2026-10-10', hoy_val)).toBe('Hace 5 d');
        expect(hace_cuanto('2026-10-20', hoy_val)).toBe('Hoy');
    });
});
