// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { marca_de_tipo } from './calculos_entrenamiento'; // Marcas de cada tipo
import { combinar_historial_fuerza, es_fila_plan, marcador_plan, nombres_ejercicios, plan_a_bd, plan_desde_bd, rutina_a_bd, rutina_desde_bd, sesion_a_bd, sesion_desde_bd } from './entrenamiento_bd'; // Funciones a probar
import { constructor_sesion } from './constructor_sesion'; // Sesiones de prueba
import { dia_lower, dia_upper } from './calculos_entrenamiento'; // Días del plan personalizado
import type { FilaRutina, FilaSesion } from './entrenamiento_bd'; // Filas de Supabase
import type { Rutina, SesionHistorial } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const atleta_id = 'atleta-1'; // Dueño de prueba
const ids_val = new Map([['Sentadilla trasera', 'e-sentadilla'], ['Press banca', 'e-press']]); // Catálogo de prueba
const split_val: Rutina = { id: 'r-1', nombre: 'Pierna', grupos: ['Cuádriceps', 'Glúteo'], ejercicios: [{ nombre: 'Sentadilla trasera', series: 4, reps: 8, reps_objetivo: '8–10', peso: 100 }] }; // Split de prueba

// FUNCIONES
// Generador de ids predecible
function generador_ids()
{
    let contador_val = 0; // Ids entregados

    return () =>
    {
        contador_val = contador_val + 1;

        return `id-${contador_val}`;
    };
}

// Sesión de prueba: sentadilla 2 series y press 1 serie
function sesion_prueba(): SesionHistorial
{
    const sesion_val = constructor_sesion('2026-11-10', 'Lower Body').duracion(55).rpe(8).notas('Buena')
        .ejercicio('Sentadilla trasera', 100, '6', 'Rodilla bien').serie(100, 6).serie(102.5, 5)
        .ejercicio('Press banca', 70, '8').serie(70, 8)
        .construir(); // Sesión construida

    return { ...sesion_val, id_sesion: 'sesion-1' };
}

// COMPONENTE PRINCIPAL
describe('entrenamiento_bd', () =>
{
    it('convierte una sesión a filas sin valores que la BD rechaza', () =>
    {
        const filas_val = sesion_a_bd(sesion_prueba(), atleta_id, ids_val, generador_ids(), '2026-11-10T18:00:00Z'); // Filas

        expect(filas_val.sesion).toMatchObject({ id: 'sesion-1', atleta_id, estado: 'completada', duracion_min: 55, rpe: 8, sensaciones: 3, pump: null, molestia: null, notas: 'Buena' });
        expect(filas_val.ejercicios).toHaveLength(2);
        expect(filas_val.ejercicios[0]).toMatchObject({ sesion_id: 'sesion-1', ejercicio_id: 'e-sentadilla', orden: 1, nota: 'Rodilla bien', reps_objetivo: '6' });
        expect(filas_val.series.map((serie_val) => [serie_val.numero, serie_val.peso_kg, serie_val.reps])).toEqual([[1, 100, 6], [2, 102.5, 5], [1, 70, 8]]);
        expect(filas_val.series[2].sesion_ejercicio_id).toBe(filas_val.ejercicios[1].id);
    });

    it('falla si un ejercicio no tiene id del catálogo', () =>
    {
        expect(() => sesion_a_bd(sesion_prueba(), atleta_id, new Map(), generador_ids(), '')).toThrow(/Sentadilla/);
    });

    it('reconstruye la sesión desde las filas anidadas', () =>
    {
        const fila_val: FilaSesion = {
            id: 'sesion-1', fecha: '2026-11-10', titulo: 'Lower Body', duracion_min: 55, rpe: 8, sensaciones: 3, notas: 'Buena',
            sesiones_ejercicios: [
                { orden: 2, nota: null, reps_objetivo: '8', ejercicios: { nombre: 'Press banca' }, series: [{ numero: 1, reps: 8, peso_kg: '70.00', peso_asignado_kg: '70.00', completada: true }] },
                { orden: 1, nota: 'Rodilla bien', ejercicios: { nombre: 'Sentadilla trasera' }, series: [{ numero: 2, reps: 5, peso_kg: 102.5, peso_asignado_kg: 100, completada: true }, { numero: 1, reps: 6, peso_kg: 100, peso_asignado_kg: 100, completada: true }, { numero: 3, reps: null, peso_kg: null, peso_asignado_kg: 100, completada: false }] },
            ],
        }; // Fila como la devuelve PostgREST
        const sesion_val = sesion_desde_bd(fila_val)!; // Sesión reconstruida

        expect(sesion_val.id_sesion).toBe('sesion-1');
        expect(sesion_val.ejercicios!.map((ejercicio_val) => ejercicio_val.nombre)).toEqual(['Sentadilla trasera', 'Press banca']);
        expect(sesion_val.ejercicios![0]).toMatchObject({ series_hechas: 2, peso: 102.5, reps_objetivo: '6', nota: 'Rodilla bien' });
        expect(sesion_val.ejercicios![1]).toMatchObject({ peso: 70, reps_objetivo: '8' });
        expect(sesion_val.volumen).toBe(Math.round(100 * 6 + 102.5 * 5 + 70 * 8));
        expect(sesion_val.sensaciones).toBe(3);
    });

    it('descarta una sesión sin series completadas', () =>
    {
        expect(sesion_desde_bd({ id: 's', fecha: '2026-11-10', titulo: 'X', duracion_min: 0, rpe: null, sensaciones: null, notas: null, sesiones_ejercicios: [] })).toBeNull();
    });

    it('guarda y lee un split con sus grupos y rango de reps', () =>
    {
        const filas_val = rutina_a_bd(split_val, atleta_id, ids_val, generador_ids()); // Filas
        const fila_val: FilaRutina = {
            id: 'r-1', nombre: 'Pierna', descripcion: filas_val.rutina.descripcion,
            rutinas_dias: [{ orden: 1, tipo_dia: 'fuerza', titulo: 'Pierna', detalle: '', rutinas_ejercicios: filas_val.ejercicios.map((ejercicio_val) => ({ ...ejercicio_val, ejercicios: { nombre: 'Sentadilla trasera' } })) }],
        }; // Fila de vuelta

        expect(filas_val.rutina.descripcion).toBe('Cuádriceps · Glúteo');
        expect(filas_val.dia.detalle).toBe('Lower Body'); // Tipo deducido y guardado
        expect(rutina_desde_bd({ ...fila_val, rutinas_dias: [{ ...fila_val.rutinas_dias[0], detalle: 'Lower Body' }] }).tipo).toBe('Lower Body');
        expect(filas_val.ejercicios[0]).toMatchObject({ reps_objetivo: 8, reps_objetivo_max: 10, series_objetivo: 4, peso_objetivo_kg: 100 });
        expect(rutina_desde_bd(fila_val)).toEqual(split_val);
    });

    it('guarda el plan semanal como días que apuntan a los splits', () =>
    {
        const plan_val = ['r-1', null, dia_lower, dia_upper, 'borrado', null, null]; // Variante, descanso, Lower y Upper genéricos
        const filas_val = plan_a_bd(plan_val, [split_val], 'plan-1', atleta_id, generador_ids()); // Filas
        const fila_val: FilaRutina = { id: 'plan-1', nombre: 'Plan semanal', descripcion: marcador_plan, rutinas_dias: filas_val.dias.map((dia_val) => ({ ...dia_val, rutinas_ejercicios: [] })) }; // Fila de vuelta

        expect(filas_val.dias.map((dia_val) => dia_val.tipo_dia)).toEqual(['fuerza', 'descanso', 'fuerza', 'fuerza', 'descanso', 'descanso', 'descanso']);
        expect(es_fila_plan(fila_val)).toBe(true);
        expect(plan_desde_bd(fila_val, [split_val])).toEqual(['r-1', null, dia_lower, dia_upper, null, null, null]);
        expect(filas_val.dias[0]).toMatchObject({ titulo: 'Pierna', detalle: 'r-1' });

        // Una variante que ya no existe queda como descanso
        expect(plan_desde_bd(fila_val, [])[0]).toBeNull();
    });

    it('guarda y recupera variantes y días de los demás tipos (Push, Full Body…)', () =>
    {
        const push_val = { id: 'p-1', nombre: 'Push (Hombro)', tipo: 'Push' as const, grupos: ['Hombro'], ejercicios: [{ nombre: 'Press militar', series: 3, reps: 10, peso: 40 }] }; // Variante de Push
        const plan_val = ['p-1', marca_de_tipo['Full Body'], null, null, null, null, null]; // Push y Full Body sin armar
        const filas_val = plan_a_bd(plan_val, [push_val], 'plan-1', atleta_id, generador_ids()); // Filas
        const fila_val: FilaRutina = { id: 'plan-1', nombre: 'Plan semanal', descripcion: marcador_plan, rutinas_dias: filas_val.dias.map((dia_val) => ({ ...dia_val, rutinas_ejercicios: [] })) }; // Fila de vuelta
        const rutina_bd = rutina_a_bd(push_val, atleta_id, new Map([['Press militar', 'e-1']]), generador_ids()); // Variante a la BD

        expect(plan_desde_bd(fila_val, [push_val])).toEqual(['p-1', 'tipo:full_body', null, null, null, null, null]);
        expect(rutina_bd.dia.detalle).toBe('Push');
        expect(rutina_desde_bd({ ...rutina_bd.rutina, rutinas_dias: [{ ...rutina_bd.dia, rutinas_ejercicios: [] }] } as FilaRutina).tipo).toBe('Push');
    });

    it('junta los nombres de ejercicio sin repetir', () =>
    {
        expect(nombres_ejercicios([sesion_prueba()], [split_val]).sort()).toEqual(['Press banca', 'Sentadilla trasera']);
    });

    it('mezcla el historial: la nube reemplaza lo subido y no pisa lo pendiente', () =>
    {
        const subida_val = { ...sesion_prueba(), id_sesion: 'a' }; // Ya en la nube
        const pendiente_val = { ...sesion_prueba(), id_sesion: 'b', pendiente_nube: true, notas: 'local' }; // Sin subir
        const carrera_val: SesionHistorial = { fecha: '2026-11-09', tipo: 'Running', titulo: 'Rodaje', duracion_min: 40, sensaciones: 8 }; // Otra disciplina
        const nube_val = [{ ...sesion_prueba(), id_sesion: 'a', notas: 'nube' }, { ...sesion_prueba(), id_sesion: 'b', notas: 'a medias' }, { ...sesion_prueba(), id_sesion: 'c' }]; // Lo que hay en Supabase
        const resultado_val = combinar_historial_fuerza([subida_val, pendiente_val, carrera_val], nube_val); // Historial mezclado

        expect(resultado_val.map((sesion_val) => sesion_val.id_sesion ?? sesion_val.tipo)).toEqual(['b', 'Running', 'a', 'c']);
        expect(resultado_val.find((sesion_val) => sesion_val.id_sesion === 'a')?.notas).toBe('nube');
        expect(resultado_val.find((sesion_val) => sesion_val.id_sesion === 'b')?.notas).toBe('local');
    });
});
