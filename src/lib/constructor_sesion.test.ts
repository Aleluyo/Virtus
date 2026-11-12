// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { constructor_sesion } from './constructor_sesion'; // Constructor a probar

// COMPONENTE PRINCIPAL
describe('constructor_sesion', () =>
{
    it('arma la sesión y calcula los totales de cada ejercicio', () =>
    {
        const sesion_val = constructor_sesion('2026-10-15', 'Upper Body').duracion(55).rpe(8).notas('Buen día')
            .ejercicio('Press banca', 80, '8').serie(80, 8).serie(82.5, 7, 82.5)
            .ejercicio('Remo con barra', 60, '10', 'Agarre prono').serie(60, 10)
            .construir(); // Dos ejercicios, tres series

        expect(sesion_val).toMatchObject({ fecha: '2026-10-15', tipo: 'Fuerza', titulo: 'Upper Body', duracion_min: 55, rpe: 8, sensaciones: 3, notas: 'Buen día', series: 3, volumen: 1818 });
        expect(sesion_val.ejercicios?.[0]).toEqual({ nombre: 'Press banca', series_hechas: 2, reps: 8, peso: 82.5, peso_asignado: 80, reps_objetivo: '8', series: [{ peso: 80, reps: 8, peso_asignado: 80 }, { peso: 82.5, reps: 7, peso_asignado: 82.5 }] });
        expect(sesion_val.ejercicios?.[1].nota).toBe('Agarre prono');
    });

    it('sin RPE deja las sensaciones en 8', () =>
    {
        expect(constructor_sesion('2026-10-15', 'Core').ejercicio('Plancha', 0, '1').serie(0, 1).construir()).toMatchObject({ rpe: null, sensaciones: 8, volumen: 0 });
    });

    it('valida al construir', () =>
    {
        expect(() => constructor_sesion('', 'Upper Body').ejercicio('Press banca', 80, '8').serie(80, 8).construir()).toThrow('fecha');
        expect(() => constructor_sesion('2026-10-15', 'Upper Body').construir()).toThrow('al menos un ejercicio');
        expect(() => constructor_sesion('2026-10-15', 'Upper Body').ejercicio('Press banca', 80, '8').construir()).toThrow('Press banca');
        expect(() => constructor_sesion('2026-10-15', 'Upper Body').ejercicio('Press banca', 80, '8').serie(80, 0).construir()).toThrow('Press banca');
        expect(() => constructor_sesion('2026-10-15', 'Upper Body').ejercicio('Press banca', 80, '8').serie(-5, 8).construir()).toThrow('Press banca');
        expect(() => constructor_sesion('2026-10-15', 'Upper Body').serie(80, 8)).toThrow('antes de sus series');
    });
});
