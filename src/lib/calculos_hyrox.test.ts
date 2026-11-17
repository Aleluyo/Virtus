// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { estaciones_hyrox, simulacros_semilla } from '@/datos/estaciones_hyrox'; // Datos de ejemplo
import { crear_simulacro, datos_categoria, estado_roxzone, filas_comparacion, mejor_simulacro, puntos_fuertes, ritmo_estacion, simulacro_referencia, simulacros_categoria, texto_diferencia, tiempo_total, volumen_mes } from './calculos_hyrox'; // Funciones a probar
import { clave_fecha, sumar_dias } from './fechas'; // Fechas de ejemplo
import type { Simulacro } from '@/tipos/dominio'; // Tipo de simulacro

// VARIABLES
// Simulacros de ejemplo, uno cada 14 días hacia atrás
const simulacros_val: Simulacro[] = simulacros_semilla.map((semilla_val, indice_val) => crear_simulacro({ ...semilla_val, id: 's' + indice_val, fecha: clave_fecha(sumar_dias(new Date(2026, 9, 12), -14 * indice_val)), categoria: 'Open' }));

// COMPONENTE PRINCIPAL
describe('calculos_hyrox', () =>
{
    it('fabrica simulacros completos y rechaza estaciones inválidas', () =>
    {
        const base_val = { fecha: '2026-10-12', categoria: 'Open' as const, tiempos_estaciones: [268, 135, 142, 225, 275, 88, 192, 290], notas: '' }; // Solo estaciones
        const creado_val = crear_simulacro({ ...base_val, splits_carrera: [248, NaN, 0, -5], tiempos_roxzone: [] }); // Splits y Roxzone incompletos

        expect(creado_val.splits_carrera).toEqual([248, 252, 252, 252, 252, 252, 252, 252]);
        expect(creado_val.tiempos_roxzone).toEqual([32, 32, 32, 32, 32, 32, 32, 32]);
        expect(crear_simulacro(simulacros_val[0])).toEqual(simulacros_val[0]);
        expect(() => crear_simulacro({ ...base_val, tiempos_estaciones: [268, 135], splits_carrera: [], tiempos_roxzone: [] })).toThrow();
        expect(() => crear_simulacro({ ...base_val, tiempos_estaciones: [268, 135, 142, 225, 275, 88, 192, NaN], splits_carrera: [], tiempos_roxzone: [] })).toThrow();
    });

    it('suma estaciones, carrera y Roxzone', () =>
    {
        expect(tiempo_total(simulacros_val[0])).toBe(1615 + 2045 + 252);
    });

    it('elige el mejor simulacro y filtra por categoría', () =>
    {
        expect(mejor_simulacro(simulacros_val)?.id).toBe('s1');
        expect(mejor_simulacro([])).toBeNull();
        expect(simulacros_categoria(simulacros_val, 'Pro')).toHaveLength(0);
        expect(simulacros_categoria(simulacros_val, 'Open')[0].id).toBe('s0');
        expect(datos_categoria(simulacros_val, 'Open')).toMatchObject({ ultimo: { id: 's0' }, anterior: { id: 's1' }, record: { id: 's1' } });
        expect(datos_categoria(simulacros_val, 'Relay')).toEqual({ lista: [], ultimo: null, anterior: null, record: null });
    });

    it('usa la referencia correcta cuando no hay simulacro previo', () =>
    {
        expect(simulacro_referencia('anterior', simulacros_val[0], null, null)).toBe(simulacros_val[0]);
        expect(simulacro_referencia('pr', simulacros_val[0], simulacros_val[1], simulacros_val[1])).toBe(simulacros_val[1]);
    });

    it('arma la tabla con la carrera y las 8 estaciones', () =>
    {
        const filas_val = filas_comparacion(simulacros_val[0], simulacros_val[1], 'anterior'); // Tabla

        expect(filas_val).toHaveLength(9);
        expect(filas_val[0].clave).toBe('RUN');
        expect(filas_val[1].diferencia_seg).toBe(268 - 280);
        expect(texto_diferencia(-12)).toBe('−0:12');
        expect(texto_diferencia(0)).toBe('±0:00');
    });

    it('calcula ritmos por estación y Roxzone', () =>
    {
        expect(ritmo_estacion(estaciones_hyrox[0], 268)).toBe('2:14/500m');
        expect(ritmo_estacion(estaciones_hyrox[7], 300)).toBe('20 rep/min');
        expect(ritmo_estacion(estaciones_hyrox[1], 135)).toBe('—');
        expect(estado_roxzone(36)).toBe('lenta');
        expect(estado_roxzone(28)).toBe('rapida');
        expect(puntos_fuertes(simulacros_val[0], simulacros_val[1])[2].valor).toBe('32s por transición');
    });

    it('acumula el volumen de los simulacros del mes', () =>
    {
        // Los simulacros de ejemplo caen el 12 oct, 28 sep, 14 sep, 31 ago y 17 ago de 2026
        expect(volumen_mes(simulacros_val, new Date(2026, 8, 30))).toEqual({ simulacros: 2, carrera_km: 16, sled_kg: 640, erg_m: 4000 });
        expect(volumen_mes(simulacros_val, new Date(2026, 9, 1))).toEqual({ simulacros: 1, carrera_km: 8, sled_kg: 320, erg_m: 2000 });
        expect(volumen_mes(simulacros_val, new Date(2026, 10, 16))).toEqual({ simulacros: 0, carrera_km: 0, sled_kg: 0, erg_m: 0 });
    });
});
