// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { estaciones_hyrox, simulacros_semilla } from '@/datos/estaciones_hyrox'; // Datos de ejemplo
import { carga_estacion, cargas_de, categoria_reciente, crear_bloque, crear_simulacro, datos_categoria, detalle_estacion, estacion_de_catalogo, mejor_tiempo_estacion, rama_reciente, es_completo, estaciones_hechas, objetivo_categoria, objetivo_defecto_seg, objetivo_valido, estado_roxzone, filas_comparacion, mejor_simulacro, puntos_fuertes, ritmo_estacion, simulacro_referencia, simulacros_categoria, texto_diferencia, texto_km, tiempo_total, volumen_mes } from './calculos_hyrox'; // Funciones a probar
import { clave_fecha, sumar_dias } from './fechas'; // Fechas de ejemplo
import type { Carrera, Simulacro } from '@/tipos/dominio'; // Tipos de carrera y simulacro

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
        expect(datos_categoria(simulacros_val, 'Relay')).toEqual({ todos: [], lista: [], ultimo: null, anterior: null, record: null });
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
        expect(volumen_mes(simulacros_val, new Date(2026, 8, 30))).toMatchObject({ registros: 2, carrera_km: 16, sled_kg: 510, erg_m: 4000 }); // Open hombres: 152 + 103 kg por simulacro
        expect(volumen_mes(simulacros_val, new Date(2026, 9, 1))).toMatchObject({ registros: 1, carrera_km: 8, sled_kg: 255, erg_m: 2000 });
        expect(volumen_mes(simulacros_val, new Date(2026, 10, 16))).toEqual({ registros: 0, carrera_km: 0, km_simulacros: 0, carreras: 0, km_carreras: 0, sled_kg: 0, erg_m: 0 });
    });

    it('fabrica bloques parciales con solo las estaciones hechas', () =>
    {
        const base_val = { fecha: '2026-10-12', categoria: 'Open' as const, notas: '' }; // Datos generales
        const bloque_val = crear_bloque({ ...base_val, tiempos_estaciones: [268, NaN, 142, 0], splits_carrera: [248, NaN], tiempos_roxzone: [] }); // SkiErg y Sled Pull con un km

        expect(bloque_val.tiempos_estaciones).toEqual([268, 0, 142, 0, 0, 0, 0, 0]);
        expect(bloque_val.splits_carrera).toEqual([248, 0, 0, 0, 0, 0, 0, 0]); // Sin valores por defecto
        expect(bloque_val.tiempos_roxzone).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
        expect(es_completo(bloque_val)).toBe(false);
        expect(estaciones_hechas(bloque_val)).toBe(2);
        expect(tiempo_total({ ...bloque_val, id: 'b' })).toBe(268 + 142 + 248);
        expect(() => crear_bloque({ ...base_val, tiempos_estaciones: [0, NaN], splits_carrera: [248], tiempos_roxzone: [] })).toThrow();

        const completo_val = crear_bloque({ ...base_val, tiempos_estaciones: [268, 135, 142, 225, 275, 88, 192, 290], splits_carrera: [], tiempos_roxzone: [] }); // Con las 8 estaciones es un simulacro completo

        expect(es_completo(completo_val)).toBe(true);
        expect(completo_val.splits_carrera).toEqual([252, 252, 252, 252, 252, 252, 252, 252]);
    });

    it('deja los bloques parciales fuera de las marcas y las comparaciones, pero no del volumen', () =>
    {
        const bloque_val: Simulacro = { id: 'b', fecha: '2026-10-13', categoria: 'Open', tiempos_estaciones: [60, 60, 0, 0, 0, 0, 0, 0], splits_carrera: [240, 240, 0, 0, 0, 0, 0, 0], tiempos_roxzone: [0, 0, 0, 0, 0, 0, 0, 0], notas: '' }; // El más reciente y el más corto
        const con_bloque = [...simulacros_val, bloque_val]; // Simulacros de ejemplo más el bloque
        const datos_val = datos_categoria(con_bloque, 'Open'); // Categoría con el bloque

        expect(mejor_simulacro(con_bloque)?.id).toBe('s1');
        expect(mejor_simulacro([bloque_val])).toBeNull();
        expect(datos_val.todos[0].id).toBe('b');
        expect(datos_val.lista.map((simulacro_val) => simulacro_val.id)).not.toContain('b');
        expect(datos_val).toMatchObject({ ultimo: { id: 's0' }, anterior: { id: 's1' }, record: { id: 's1' } });
        expect(volumen_mes(datos_val.todos, new Date(2026, 9, 20))).toMatchObject({ registros: 2, carrera_km: 10, sled_kg: 407, erg_m: 3000 }); // Simulacro del 12 oct (255 kg) + SkiErg, Sled Push (152 kg) y 2 km del bloque
    });

    it('compara contra el objetivo real repartiéndolo en proporción a la referencia', () =>
    {
        const ultimo_val = simulacros_val[0]; // Último simulacro
        const objetivo_seg = 3600; // Objetivo de 1:00:00
        const filas_val = filas_comparacion(ultimo_val, ultimo_val, 'objetivo', objetivo_seg); // Tabla contra el objetivo
        const factor_val = objetivo_seg / tiempo_total(ultimo_val); // Proporción para llegar a 1:00:00

        expect(filas_val[1].diferencia_seg).toBeCloseTo(268 - 268 * factor_val, 6);
        expect(filas_val[0].diferencia_seg).toBeCloseTo(2045 - 2045 * factor_val, 6); // La carrera completa
        expect(objetivo_categoria(undefined, 'Open')).toBe(objetivo_defecto_seg);
        expect(objetivo_categoria({ Pro: 3900 }, 'Open')).toBe(4500);
        expect(objetivo_categoria({ Pro: 3900 }, 'Pro')).toBe(3900);
        expect(objetivo_valido(4500)).toBe(true);
        expect(objetivo_valido(1199)).toBe(false);
        expect(objetivo_valido(14401)).toBe(false);
        expect(objetivo_valido(NaN)).toBe(false);
    });

    it('usa los pesos oficiales de la categoría y la rama', () =>
    {
        const sled_push = estaciones_hyrox[1]; // Sled Push
        const farmers = estaciones_hyrox[5]; // Farmers Carry

        expect(detalle_estacion(sled_push, 'Open')).toBe('152 kg'); // Sin rama: hombres
        expect(detalle_estacion(sled_push, 'Pro', 'Hombres')).toBe('202 kg');
        expect(detalle_estacion(sled_push, 'Open', 'Mujeres')).toBe('102 kg');
        expect(detalle_estacion(sled_push, 'Doubles', 'Mujeres')).toBe('102 kg'); // Doubles y Relay con pesos de Open
        expect(detalle_estacion(farmers, 'Pro', 'Mujeres')).toBe('2 × 24 kg');
        expect(detalle_estacion(estaciones_hyrox[0], 'Pro', 'Mujeres')).toBe('Ski ergómetro'); // Sin peso
        expect(cargas_de('Relay', 'Hombres')).toEqual(cargas_de('Open', 'Hombres'));

        const pro_mujer: Simulacro = { ...simulacros_val[0], id: 'pm', categoria: 'Pro', rama: 'Mujeres' }; // Pro mujeres: 152 + 103 kg
        const pro_hombre: Simulacro = { ...simulacros_val[0], id: 'ph', categoria: 'Pro', rama: 'Hombres' }; // Pro hombres: 202 + 153 kg

        expect(volumen_mes([pro_mujer], new Date(2026, 9, 20)).sled_kg).toBe(255);
        expect(volumen_mes([pro_hombre], new Date(2026, 9, 20)).sled_kg).toBe(355);
        expect(filas_comparacion(pro_hombre, pro_hombre, 'anterior')[2].detalle).toBe('202 kg'); // La tabla usa los pesos del simulacro
        expect(rama_reciente([])).toBe('Hombres');
        expect(rama_reciente([pro_hombre, { ...pro_mujer, fecha: '2026-10-20' }])).toBe('Mujeres');
    });

    it('suma a la distancia del mes las carreras sueltas, sin tocar sleds ni ergs', () =>
    {
        const carrera_base = { tiempo_seg: 1800, pulso: 150, titulo: 'Rodaje', tipo: 'Rodaje' as const, calorias: 400, calorias_auto: true, notas: '', sensaciones: 8 }; // Datos que no importan aquí
        const carreras_val: Carrera[] = [
            { ...carrera_base, id: 'c1', fecha: '2026-10-03', km: 5.25 },
            { ...carrera_base, id: 'c2', fecha: '2026-10-28', km: 10 },
            { ...carrera_base, id: 'c3', fecha: '2026-09-30', km: 12 }, // Otro mes
            { ...carrera_base, id: 'c4', fecha: '2026-10-05', km: 0 }, // Sin distancia
        ]; // Carreras sueltas

        expect(volumen_mes(simulacros_val, new Date(2026, 9, 20), carreras_val)).toEqual({ registros: 1, carrera_km: 23.25, km_simulacros: 8, carreras: 2, km_carreras: 15.25, sled_kg: 255, erg_m: 2000 });
        expect(volumen_mes([], new Date(2026, 9, 20), carreras_val)).toMatchObject({ registros: 0, carrera_km: 15.25, carreras: 2, sled_kg: 0, erg_m: 0 }); // Solo corrió
        expect(volumen_mes(simulacros_val, new Date(2026, 9, 20)).carrera_km).toBe(8); // Sin carreras, como antes
        expect(texto_km(16)).toBe('16');
        expect(texto_km(23.25)).toBe('23.3');
    });

    it('da el peso oficial, el mejor tiempo y la estación de catálogo para los videos', () =>
    {
        const parcial_val: Simulacro = { id: 'p', fecha: '2026-10-20', categoria: 'Pro', rama: 'Mujeres', tiempos_estaciones: [250, 0, 0, 0, 0, 0, 0, 0], splits_carrera: [0, 0, 0, 0, 0, 0, 0, 0], tiempos_roxzone: [0, 0, 0, 0, 0, 0, 0, 0], notas: '' }; // SkiErg en 4:10

        expect(carga_estacion(estaciones_hyrox[1], 'Pro', 'Hombres')).toBe(202);
        expect(carga_estacion(estaciones_hyrox[5], 'Open', 'Mujeres')).toBe(16); // Farmers: cada mancuerna
        expect(carga_estacion(estaciones_hyrox[0], 'Open')).toBeNull(); // SkiErg sin peso
        expect(estacion_de_catalogo('Wall balls')?.numero).toBe(8);
        expect(estacion_de_catalogo('Sentadilla trasera')).toBeUndefined();
        expect(estaciones_hyrox.every((estacion_val) => estacion_de_catalogo(estacion_val.catalogo) === estacion_val)).toBe(true);
        expect(mejor_tiempo_estacion([...simulacros_val, parcial_val], estaciones_hyrox[0])).toBe(250); // El bloque parcial cuenta
        expect(mejor_tiempo_estacion([parcial_val], estaciones_hyrox[1])).toBeNull(); // Nunca hizo Sled Push
        expect(categoria_reciente([...simulacros_val, parcial_val])).toBe('Pro');
        expect(categoria_reciente([])).toBe('Open');
    });
});