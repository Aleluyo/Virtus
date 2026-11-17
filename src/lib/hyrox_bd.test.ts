// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { categoria_a_bd, categoria_desde_bd, rama_desde_bd, simulacro_a_bd, simulacro_desde_bd, simulacros_desde_bd } from './hyrox_bd'; // Adaptador de HYROX
import type { FilaSimulacro, FilaTramo } from './hyrox_bd'; // Filas de Supabase
import type { CategoriaHyrox, Simulacro } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const uuid_simulacro = '55555555-5555-4555-8555-555555555555'; // Simulacro de prueba
const simulacro_val: Simulacro = {
    id: uuid_simulacro,
    fecha: '2026-11-16',
    categoria: 'Pro',
    rama: 'Mujeres',
    tiempos_estaciones: [268, 135, 142, 225, 275, 88, 192, 290],
    splits_carrera: [248, 252, 255, 260, 256, 254, 258, 262],
    tiempos_roxzone: [32, 28, 35, 30, 34, 29, 31, 33],
    notas: 'Buen ritmo',
}; // Simulacro completo

// FUNCIONES
// Los 24 tramos del simulacro de prueba, desordenados como puede devolverlos PostgREST
function tramos_prueba(): FilaTramo[]
{
    const tramos_val: FilaTramo[] = []; // Tramos de los tres tipos

    simulacro_val.tiempos_roxzone.forEach((tiempo_seg, indice_val) => tramos_val.push({ tipo_tramo: 'roxzone', orden: indice_val + 1, tiempo_seg }));
    simulacro_val.tiempos_estaciones.forEach((tiempo_seg, indice_val) => tramos_val.push({ tipo_tramo: 'estacion', orden: indice_val + 1, tiempo_seg }));
    simulacro_val.splits_carrera.forEach((tiempo_seg, indice_val) => tramos_val.push({ tipo_tramo: 'carrera', orden: indice_val + 1, tiempo_seg }));

    return tramos_val.reverse();
}

// Fila de Supabase del simulacro de prueba
function fila_prueba(datos_val: Partial<FilaSimulacro> = {}): FilaSimulacro
{
    return { id: uuid_simulacro, fecha: '2026-11-16', categoria: 'pro', rama: 'mujeres', notas: 'Buen ritmo', simulacros_tramos: tramos_prueba(), ...datos_val };
}

// COMPONENTE PRINCIPAL
describe('hyrox_bd', () =>
{
    it('traduce las categorías al enum de la base y de vuelta', () =>
    {
        const esperado_val: Record<CategoriaHyrox, string> = { Open: 'open', Pro: 'pro', Doubles: 'doubles', Relay: 'relay' }; // Pares categoría visible / enum

        for (const [categoria_val, valor_bd] of Object.entries(esperado_val))
        {
            expect(categoria_a_bd(categoria_val as CategoriaHyrox)).toBe(valor_bd);
            expect(categoria_desde_bd(valor_bd)).toBe(categoria_val);
        }

        expect(categoria_desde_bd('desconocida')).toBe('Open');
        expect(categoria_desde_bd(null)).toBe('Open');
    });

    it('arma el simulacro con sus tramos en orden aunque lleguen desordenados', () =>
    {
        expect(simulacro_desde_bd(fila_prueba())).toEqual(simulacro_val);
        expect(simulacro_desde_bd(fila_prueba({ notas: null }))?.notas).toBe('');
    });

    it('arma los bloques parciales con 0 en los tramos que no se guardaron', () =>
    {
        const parcial_val = fila_prueba({ simulacros_tramos: tramos_prueba().filter((tramo_val) => tramo_val.orden <= 2 && tramo_val.tipo_tramo !== 'roxzone') }); // Dos estaciones y dos km

        expect(simulacro_desde_bd(parcial_val)).toEqual({ ...simulacro_val, tiempos_estaciones: [268, 135, 0, 0, 0, 0, 0, 0], splits_carrera: [248, 252, 0, 0, 0, 0, 0, 0], tiempos_roxzone: [0, 0, 0, 0, 0, 0, 0, 0] });
    });

    it('descarta los registros sin ninguna estación', () =>
    {
        const vacia_val = fila_prueba({ simulacros_tramos: tramos_prueba().filter((tramo_val) => tramo_val.tipo_tramo !== 'estacion') }); // Solo carrera y Roxzone

        expect(simulacro_desde_bd(vacia_val)).toBeNull();
        expect(simulacros_desde_bd([fila_prueba(), vacia_val])).toEqual([simulacro_val]);
    });

    it('prepara los argumentos de crear_simulacro con segundos enteros y 0 en los tramos sin hacer', () =>
    {
        const argumentos_val = simulacro_a_bd({ ...simulacro_val, notas: '  Buen ritmo  ', tiempos_estaciones: [268.4, 135, 142, 225, 275, 88, 192, 290], tiempos_roxzone: [0.2, 28, NaN, 0, 34, 29, 31, 33] }); // Con decimales y tramos sin hacer

        expect(argumentos_val).toEqual({
            id: uuid_simulacro,
            fecha: '2026-11-16',
            categoria: 'pro',
            rama: 'mujeres',
            notas: 'Buen ritmo',
            tiempos_estaciones: [268, 135, 142, 225, 275, 88, 192, 290],
            splits_carrera: simulacro_val.splits_carrera,
            tiempos_roxzone: [1, 28, 0, 0, 34, 29, 31, 33],
        });
    });

    it('lee y escribe la rama; sin rama son hombres', () =>
    {
        expect(rama_desde_bd('mujeres')).toBe('Mujeres');
        expect(rama_desde_bd('hombres')).toBe('Hombres');
        expect(rama_desde_bd(null)).toBe('Hombres');
        expect(simulacro_desde_bd(fila_prueba({ rama: undefined }))?.rama).toBe('Hombres');
        expect(simulacro_a_bd({ ...simulacro_val, rama: undefined }).rama).toBe('hombres');
    });
});