// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { calc_calorias, calc_logros, calc_velocidad, etiqueta_meta, filtrar_bitacora, leer_tiempo, meses_analisis, mejor_tiempo_distancia, progreso_meta, proyectar_tiempo, rachas_semanales, ritmo_12_semanas, sumar_carreras, tendencia_4_semanas, texto_ritmo, tipo_desde_titulo, validar_carrera, veredicto } from './calculos_running'; // Funciones a probar
import { generar_csv_carreras } from './csv'; // Exportación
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

    it('lee el tiempo de tres campos y rechaza minutos inválidos', () =>
    {
        expect(leer_tiempo('1', '02', '05')).toBe(3725);
        expect(leer_tiempo('', '42', '30')).toBe(2550);
        expect(leer_tiempo('', '60', '0')).toBeNaN();
    });

    it('elige el mejor tiempo estimado en una distancia', () =>
    {
        const carreras_val = [carrera_prueba({ id: 'a', km: 5, tiempo_seg: 1500 }), carrera_prueba({ id: 'b', km: 10, tiempo_seg: 2800 }), carrera_prueba({ id: 'c', km: 3, tiempo_seg: 600 })]; // Lista de prueba

        expect(mejor_tiempo_distancia(carreras_val, 5)?.estimado_seg).toBe(1400);
        expect(mejor_tiempo_distancia([], 5)).toBeNull();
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
});
