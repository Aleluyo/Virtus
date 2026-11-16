// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { calc_calorias, calc_logros, calc_velocidad, carrera_a_historial, estadisticas_mes, etiqueta_cuando, etiqueta_meta, evolucion_tiempos, filtrar_bitacora, km_de_detalle, meses_analisis, mejor_tiempo_distancia, metas_iniciales, nombre_distancia, progreso_meta, proyectar_tiempo, proximas_carreras, rachas_semanales, rango_bitacora, ritmo_12_semanas, sumar_carreras, tendencia_4_semanas, texto_ritmo, tipo_desde_titulo, validar_carrera, veredicto } from './calculos_running'; // Funciones a probar
import { generar_csv_carreras } from './csv'; // Exportación
import { clave_fecha, sumar_dias } from './fechas'; // Fechas
import type { Carrera } from '@/tipos/dominio'; // Tipo de carrera

// VARIABLES
const hoy_val = new Date(2026, 9, 15); // Jueves 15 de octubre de 2026

// FUNCIONES
// Carrera de prueba con valores por defecto
function carrera_prueba(datos_val: Partial<Carrera>): Carrera
{
    return { id: 'r1', fecha: '2026-10-14', km: 5, tiempo_seg: 1500, pulso: 150, titulo: 'Rodaje', tipo: 'Rodaje', calorias: 360, calorias_auto: true, notas: '', sensaciones: 8, ...datos_val };
}

// COMPONENTE PRINCIPAL
describe('calculos_running', () =>
{
    it('calcula ritmo, velocidad, calorías y proyecciones', () =>
    {
        expect(texto_ritmo(1500, 5)).toBe('5:00');
        expect(texto_ritmo(1500, 0)).toBe('—');
        expect(calc_velocidad(10, 3600)).toBe(10);
        expect(calc_calorias(10, 70)).toBe(721);
        expect(calc_calorias(10, undefined)).toBe(721);
        expect(proyectar_tiempo(300, 10)).toBe(3000);
    });

    it('rechaza fecha futura, distancia 0 y ritmo irreal', () =>
    {
        const base_val = { fecha: '2026-10-15', km: 5, tiempo_seg: 1500, calorias: '', pulso: '' }; // Datos válidos

        expect(validar_carrera(base_val, '2026-10-15')).toBeNull();
        expect(validar_carrera({ ...base_val, fecha: '2026-10-16' }, '2026-10-15')?.campo).toBe('fecha');
        expect(validar_carrera({ ...base_val, km: 0 }, '2026-10-15')?.campo).toBe('km');
        expect(validar_carrera({ ...base_val, tiempo_seg: 0 }, '2026-10-15')?.campo).toBe('tiempo');
        expect(validar_carrera({ ...base_val, tiempo_seg: 500 }, '2026-10-15')?.mensaje).toMatch('2:00 /km');
        expect(validar_carrera({ ...base_val, pulso: '20' }, '2026-10-15')?.campo).toBe('pulso');
    });

    it('elige el mejor tiempo estimado en una distancia', () =>
    {
        const carreras_val = [carrera_prueba({ id: 'a', km: 5, tiempo_seg: 1500 }), carrera_prueba({ id: 'b', km: 10, tiempo_seg: 2800 }), carrera_prueba({ id: 'c', km: 3, tiempo_seg: 600 })]; // Lista de prueba

        expect(mejor_tiempo_distancia(carreras_val, 5)?.estimado_seg).toBe(1400);
        expect(mejor_tiempo_distancia([], 5)).toBeNull();
        expect(mejor_tiempo_distancia([carrera_prueba({ km: 4.9, tiempo_seg: 1470 })], 5)?.estimado_seg).toBe(1500);
        expect(mejor_tiempo_distancia([carrera_prueba({ km: 4.8, tiempo_seg: 1440 })], 5)).toBeNull();
    });

    it('arma la evolución de tiempos de una distancia con las últimas salidas', () =>
    {
        const carreras_val = [
            carrera_prueba({ id: 'a', fecha: '2026-10-01', km: 5, tiempo_seg: 1500 }),
            carrera_prueba({ id: 'b', fecha: '2026-10-08', km: 10, tiempo_seg: 2800 }),
            carrera_prueba({ id: 'c', fecha: '2026-10-12', km: 3, tiempo_seg: 600 }),
            carrera_prueba({ id: 'd', fecha: '2026-10-15', km: 6, tiempo_seg: 1950 }),
        ]; // Mezcla de distancias y fechas
        const puntos_val = evolucion_tiempos(carreras_val, 5); // Evolución en 5 km

        expect(puntos_val.map((punto_val) => punto_val.id)).toEqual(['a', 'b', 'd']); // Sin la de 3 km ni desordenar
        expect(puntos_val.map((punto_val) => punto_val.segundos)).toEqual([1500, 1400, 1625]); // Las largas se estiman a ritmo constante
        expect(puntos_val[1]).toMatchObject({ fecha: '2026-10-08', km: 10, titulo: 'Rodaje' });
        expect(evolucion_tiempos(carreras_val, 5, 2).map((punto_val) => punto_val.id)).toEqual(['b', 'd']); // Solo las últimas
        expect(evolucion_tiempos([], 5)).toEqual([]);
        expect(evolucion_tiempos(carreras_val, 42.195)).toEqual([]); // Ninguna carrera llega a la distancia
    });

    it('mide el avance de metas de km y de tiempo', () =>
    {
        const carreras_val = [carrera_prueba({ fecha: '2026-10-13', km: 8 }), carrera_prueba({ id: 'r2', fecha: '2026-10-14', km: 4 })]; // Semana actual
        const semanal_val = progreso_meta({ id: 'g1', clase: 'km', periodo: 'semana', objetivo: 15 }, carreras_val, hoy_val); // Meta semanal

        expect(semanal_val.actual).toBe(12);
        expect(semanal_val.cumplida).toBe(false);
        expect(semanal_val.dias_restantes).toBe(4);
        expect(progreso_meta({ id: 'g2', clase: 'tiempo', distancia: 5, objetivo: 1800 }, carreras_val, hoy_val).cumplida).toBe(true);
        expect(etiqueta_meta({ id: 'g3', clase: 'carreras', periodo: 'mes', objetivo: 3 })).toBe('3 carreras este mes');
    });

    it('cuenta rachas semanales y logros', () =>
    {
        const carreras_val = [carrera_prueba({ fecha: '2026-10-14' }), carrera_prueba({ id: 'b', fecha: '2026-10-06' }), carrera_prueba({ id: 'c', fecha: '2026-09-22' })]; // Dos semanas seguidas y una suelta
        const rachas_val = rachas_semanales(carreras_val, hoy_val); // Rachas

        expect(rachas_val.actual).toBe(2);
        expect(rachas_val.mejor).toBe(2);
        expect(rachas_val.tira).toHaveLength(12);
        expect(calc_logros(carreras_val, [], hoy_val).filter(([, , desbloqueado_val]) => desbloqueado_val).map(([nombre_val]) => nombre_val)).toEqual(['Primera carrera', '5 km de una']);
    });

    it('filtra y ordena la bitácora', () =>
    {
        const carreras_val = [carrera_prueba({ id: 'a', titulo: 'Rodaje del parque', km: 5 }), carrera_prueba({ id: 'b', fecha: '2026-09-01', titulo: 'Series', tipo: 'Series', km: 8 })]; // Dos carreras

        expect(filtrar_bitacora(carreras_val, 'parque', 'todo', 'Todos', 'fecha', -1, hoy_val).map((carrera_val) => carrera_val.id)).toEqual(['a']);
        expect(filtrar_bitacora(carreras_val, '', 'mes', 'Todos', 'fecha', -1, hoy_val)).toHaveLength(1);
        expect(filtrar_bitacora(carreras_val, '', 'todo', 'Todos', 'km', -1, hoy_val)[0].id).toBe('b');
        expect(sumar_carreras(carreras_val).km).toBe(13);
    });

    it('da veredictos y tipos de carrera', () =>
    {
        expect(veredicto(110, 100, 1)).toEqual(['Mejora', 'good']);
        expect(veredicto(101, 100, 1)).toEqual(['Estable', 'neutral']);
        expect(veredicto(null, 100, 1)).toEqual(['Sin datos', 'neutral']);
        expect(tipo_desde_titulo('Tirada larga')).toBe('Tirada larga');
        expect(tipo_desde_titulo('Carrera a ritmo')).toBe('Tempo');
    });

    it('exporta CSV con BOM y escapa comas', () =>
    {
        const csv_val = generar_csv_carreras([carrera_prueba({ notas: 'Lluvia, viento' })]); // CSV generado

        expect(csv_val.startsWith('﻿Fecha,Nombre')).toBe(true);
        expect(csv_val).toContain('"Lluvia, viento"');
        expect(csv_val.split('\r\n')).toHaveLength(2);
    });

    it('lista meses de análisis, tendencia de 4 semanas y ritmo de 12 semanas', () =>
    {
        const recientes_val = [carrera_prueba({ id: 'a', fecha: '2026-10-10', km: 10, tiempo_seg: 3000 }), carrera_prueba({ id: 'b', fecha: '2026-10-14', km: 10, tiempo_seg: 3000 })]; // Últimas 4 semanas
        const previa_val = carrera_prueba({ id: 'c', fecha: '2026-09-01', km: 5, tiempo_seg: 1600 }); // 4 semanas anteriores
        const tendencia_val = tendencia_4_semanas([...recientes_val, previa_val], hoy_val); // Comparación

        expect(meses_analisis([], hoy_val)).toEqual(['2026-10', '2026-09']);
        expect(meses_analisis([previa_val], hoy_val)).toEqual(['2026-10', '2026-09']);
        expect(meses_analisis([carrera_prueba({ fecha: '2026-07-20' })], hoy_val)).toHaveLength(4);
        expect(tendencia_val.filas[0].veredicto).toEqual(['Mejora', 'good']);
        expect(tendencia_val.filas[2].veredicto).toEqual(['Mejora', 'good']);
        expect(tendencia_val.consejo).toMatch('25 %');
        expect(tendencia_4_semanas([], hoy_val).filas[2].veredicto[0]).toBe('Sin datos');

        const semanas_val = ritmo_12_semanas(recientes_val, hoy_val); // Puntos de la gráfica

        expect(semanas_val).toHaveLength(12);
        expect(semanas_val[11].ritmo).toBe(300);
        expect(semanas_val[10].cantidad).toBe(1);
        expect(semanas_val[0].ritmo).toBeNull();
    });

    it('acepta ultradistancias y tiempos de hasta 99 horas', () =>
    {
        const base_val = { fecha: '2026-10-15', km: 500, tiempo_seg: 30 * 3600, calorias: '', pulso: '' }; // 500 km en 30 h

        expect(validar_carrera(base_val, '2026-10-15')).toBeNull();
        expect(validar_carrera({ ...base_val, km: 1001 }, '2026-10-15')?.campo).toBe('km');
        expect(validar_carrera({ ...base_val, tiempo_seg: 100 * 3600 }, '2026-10-15')?.campo).toBe('tiempo');
    });

    it('lista próximas salidas sin repetir un día ya corrido', () =>
    {
        const programada_val = { id: 'p1', fecha: '2026-10-16', tipo: 'Rodaje' as const, titulo: 'Rodaje suave', km: 8, notas: 'Zona 2' }; // Carrera propia
        const carreras_val = [carrera_prueba({ fecha: '2026-10-15' })]; // Hoy ya corrió
        const proximas_val = proximas_carreras(carreras_val, [programada_val], 'Running', hoy_val, 3); // Próximas salidas

        expect(proximas_val).toHaveLength(3);
        expect(proximas_val[0]).toMatchObject({ clave: '2026-10-16', titulo: 'Rodaje suave', propia: true, cuando: 'Mañana' });
        expect(proximas_val[0].detalle).toContain('8.0 km');
        expect(proximas_val.some((proxima_val) => proxima_val.clave === '2026-10-15')).toBe(false);
        expect(proximas_val[1].clave).toBe('2026-10-17');
    });

    it('genera las metas iniciales según la disciplina y la mejor marca', () =>
    {
        const corredor_val = metas_iniciales('Running', [carrera_prueba({ km: 10, tiempo_seg: 3000 })], (prefijo_val) => `${prefijo_val}1`); // Con mejor 5 km
        const fuerza_val = metas_iniciales('Hipertrofia', [], (prefijo_val) => `${prefijo_val}2`); // Sin carreras

        expect(corredor_val.map((meta_val) => meta_val.objetivo)).toEqual([25, 100, 1455]);
        expect(fuerza_val.map((meta_val) => meta_val.objetivo)).toEqual([15, 40, 1800]);
    });

    it('convierte una carrera en sesión del historial', () =>
    {
        const sesion_val = carrera_a_historial(carrera_prueba({ id: 'r9', fecha: '2026-10-14', km: 5, tiempo_seg: 1500, pulso: 150, titulo: 'Rodaje', sensaciones: 7 })); // Sesión generada

        expect(sesion_val).toMatchObject({ fecha: '2026-10-14', tipo: 'Running', titulo: 'Rodaje', duracion_min: 25, km: 5, tiempo_seg: 1500, pulso: 150, sensaciones: 7, id_carrera: 'r9' });
        expect(carrera_a_historial(carrera_prueba({ pulso: 0, sensaciones: 0 })).sensaciones).toBe(8);
    });

    it('calcula rangos de la bitácora y estadísticas de un mes', () =>
    {
        const rango_semana = rango_bitacora('semana', hoy_val); // Semana actual
        const rango_30 = rango_bitacora('30', hoy_val); // Últimos 30 días
        const carreras_val = [
            carrera_prueba({ fecha: '2026-10-01', km: 5, tiempo_seg: 1500, calorias: 360 }),
            carrera_prueba({ id: 'b', fecha: '2026-10-31', km: 10, tiempo_seg: 3000, calorias: 700 }),
            carrera_prueba({ id: 'c', fecha: '2026-11-01', km: 20, tiempo_seg: 6000, calorias: 1400 }),
        ]; // Octubre y noviembre
        const octubre_val = estadisticas_mes(carreras_val, '2026-10'); // Totales de octubre

        expect(rango_bitacora('todo', hoy_val)).toBeNull();
        expect(rango_semana && clave_fecha(rango_semana[0])).toBe('2026-10-12');
        expect(rango_semana && clave_fecha(rango_semana[1])).toBe('2026-10-19');
        expect(rango_30 && clave_fecha(rango_30[0])).toBe(clave_fecha(sumar_dias(hoy_val, -29)));
        expect(rango_30 && clave_fecha(rango_30[1])).toBe('2026-10-16');
        expect(octubre_val).toMatchObject({ cantidad: 2, km: 15, tiempo_seg: 4500, calorias: 1060, ritmo: 300, mas_larga: 10 });
    });

    it('nombra distancias y lee los kilómetros del plan', () =>
    {
        expect(nombre_distancia(5)).toBe('5 km');
        expect(nombre_distancia(21.0975)).toBe('Media maratón');
        expect(nombre_distancia(7.5)).toBe('7.5 km');
        expect(km_de_detalle('8 km · zona 2')).toBe(8);
        expect(km_de_detalle('Series 6 × 800 m')).toBeNull();
    });

    it('etiqueta cuándo es una salida', () =>
    {
        expect(etiqueta_cuando(hoy_val, hoy_val)).toBe('Hoy');
        expect(etiqueta_cuando(sumar_dias(hoy_val, 1), hoy_val)).toBe('Mañana');
        expect(etiqueta_cuando(sumar_dias(hoy_val, 2), hoy_val)).toMatch('Sábado');
    });
});
