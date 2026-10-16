// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { calc_cumplimiento, calc_racha, crear_ejercicio_borrador, ejercicios_para, etiqueta_cumplimiento, resultado_ejercicio, resumen_sesion, series_hechas } from './calculos_entrenamiento'; // Funciones a probar
import type { Borrador, EjercicioRegistrado, SesionHistorial } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const hoy_val = new Date(2026, 9, 15); // Jueves 15 de octubre de 2026

// FUNCIONES
// Ejercicio registrado de prueba
function ejercicio_prueba(series_val: [number, number][]): EjercicioRegistrado
{
    return {
        nombre: 'Sentadilla trasera',
        series_hechas: series_val.length,
        reps: 6,
        peso: 100,
        peso_asignado: 100,
        reps_objetivo: '6',
        series: series_val.map(([peso_val, reps_val]) => ({ peso_asignado: 100, peso: peso_val, reps: reps_val })),
    };
}

// COMPONENTE PRINCIPAL
describe('calculos_entrenamiento', () =>
{
    it('ajusta la plantilla al nivel y la disciplina', () =>
    {
        expect(ejercicios_para('Upper Body', 'Hipertrofia', 'Intermedio')).toHaveLength(6);
        expect(ejercicios_para('Lower Body', 'Running', 'Intermedio')).toHaveLength(5);
        expect(ejercicios_para('Lower Body', 'Hipertrofia', 'Principiante')[0].peso).toBe(62.5);
    });

    it('cuenta series y volumen de la sesión en curso', () =>
    {
        const ejercicio_val = crear_ejercicio_borrador('Remo con barra', 3, 60, 10, ''); // Tres series de 60 kg

        ejercicio_val.series[0].reps = 10;
        ejercicio_val.series[1].reps = 8;

        const borrador_val: Borrador = { fecha: '2026-10-15', clave: 't:Upper Body', titulo: 'Upper Body', duracion_min: 50, ejercicios: [ejercicio_val], notas: '', rpe: null, guardado_en: null }; // Sesión con un ejercicio

        expect(series_hechas(ejercicio_val)).toBe(2);
        expect(resumen_sesion(borrador_val)).toEqual({ ejercicios: 1, ejercicios_completos: 0, series_totales: 3, series_hechas: 2, volumen: 1080 });
    });

    it('no rompe la racha en días de descanso del plan', () =>
    {
        // Hipertrofia: lunes fuerza, martes fuerza, miércoles descanso, jueves fuerza
        const historial_val: SesionHistorial[] = ['2026-10-12', '2026-10-13', '2026-10-15'].map((fecha_val) => ({ fecha: fecha_val, tipo: 'Fuerza', titulo: 'Upper Body', duracion_min: 50, sensaciones: 8 })); // Sesiones

        expect(calc_racha(historial_val, 'Hipertrofia', hoy_val)).toBe(3);
        expect(calc_racha([], 'Hipertrofia', hoy_val)).toBe(0);
    });

    it('evalúa el cumplimiento de series contra lo asignado', () =>
    {
        const logrado_val = resultado_ejercicio(ejercicio_prueba([[100, 6], [100, 6], [100, 6], [97.5, 5]])); // 3 de 4 series cumplidas

        expect(logrado_val.series_cumplidas).toBe(3);
        expect(logrado_val.logrado).toBe(true);
        expect(resultado_ejercicio(ejercicio_prueba([[90, 6]])).logrado).toBe(false);

        const historial_val: SesionHistorial[] = [{ fecha: '2026-10-10', tipo: 'Fuerza', titulo: 'Lower Body', duracion_min: 50, sensaciones: 8, ejercicios: [ejercicio_prueba([[100, 6], [97.5, 5]])] }]; // Una sesión reciente

        expect(calc_cumplimiento(historial_val, hoy_val)).toBe(50);
        expect(calc_cumplimiento([], hoy_val)).toBeNull();
        expect(etiqueta_cumplimiento(90)).toEqual(['En objetivo', true]);
        expect(etiqueta_cumplimiento(null)).toEqual(['Sin datos', false]);
    });
});
