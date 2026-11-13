// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { borrador_desde_sesion, calc_cumplimiento, catalogo_por_tipo, tipo_de_ejercicio, construir_ejercicios, dia_lower, dia_upper, opciones_sesion, descripcion_variante, nombre_variante, siguiente_nombre_split, tipo_de_split, calc_racha, calcular_records, calcular_ultima_vez, clave_por_defecto, crear_ejercicio_borrador, ejercicios_para, estimar_1rm, etiqueta_cumplimiento, hizo_sesion, plan_atleta, sesion_fuerza_del_dia, resultado_ejercicio, resumen_sesion, series_hechas, sin_splits_propios } from './calculos_entrenamiento'; // Funciones a probar
import { constructor_sesion } from './constructor_sesion'; // Constructor de sesiones de prueba
import type { Borrador, Rutina, SesionHistorial, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const hoy_val = new Date(2026, 9, 15); // Jueves 15 de octubre de 2026

// FUNCIONES
// Sesión de prueba con una sentadilla de 100 kg × 6 asignados y las series [peso, reps] indicadas
function sesion_prueba(series_val: [number, number][], fecha_val = '2026-10-10')
{
    const constructor_val = constructor_sesion(fecha_val, 'Lower Body').duracion(50).ejercicio('Sentadilla trasera', 100, '6'); // Sesión en armado

    series_val.forEach(([peso_val, reps_val]) => constructor_val.serie(peso_val, reps_val));

    return constructor_val.construir();
}

// Ejercicio registrado de prueba
function ejercicio_prueba(series_val: [number, number][])
{
    return (sesion_prueba(series_val).ejercicios ?? [])[0];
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

        const historial_val = [sesion_prueba([[100, 6], [97.5, 5]])]; // Una sesión reciente

        expect(calc_cumplimiento(historial_val, hoy_val)).toBe(50);
        expect(calc_cumplimiento([], hoy_val)).toBeNull();
        expect(etiqueta_cumplimiento(90)).toEqual(['En objetivo', true]);
        expect(etiqueta_cumplimiento(null)).toEqual(['Sin datos', false]);
    });
});

describe('splits, plan propio, récords y última vez', () =>
{
    const split_pierna = { id: 'r-pierna', nombre: 'Lower Body', grupos: ['Cuádriceps'], ejercicios: [{ nombre: 'Sentadilla trasera', series: 4, reps: 6, peso: 100 }] }; // Lower que armó el atleta
    const atleta_prueba = { disciplina: 'Hipertrofia', rutina: 'propia', creado: '2026-10-01', datos: { historial: [], rutinas: [split_pierna], plan_semanal: [dia_lower, dia_upper, null, dia_lower, null, null, null], ultima_vez: {} } } as unknown as UsuarioAtleta; // Lunes y jueves Lower, martes Upper

    it('arma el plan personalizado con Upper, Lower y descanso', () =>
    {
        const plan_val = plan_atleta(atleta_prueba); // Plan resuelto

        expect(plan_val[0]).toEqual(['fuerza', 'Lower Body', 'Lower Body · Cuádriceps · 1 ejercicio']);
        expect(plan_val[1]).toEqual(['fuerza', 'Upper Body', 'Aún sin ejercicios: ármalo']); // Upper aún no armado
        expect(plan_val[2][0]).toBe('descanso');
        expect(plan_atleta({ ...atleta_prueba, rutina: 'plantilla' })[0][1]).toBe('Upper Body');
        expect(plan_atleta({ ...atleta_prueba, datos: { ...atleta_prueba.datos, plan_semanal: undefined } })[0][1]).toBe('Sin asignar'); // Personalizar no copia la plantilla
    });

    it('en modo personalizado solo ofrece su Upper y su Lower, nunca la plantilla', () =>
    {
        const lunes_val = new Date(2026, 9, 12); // Toca Lower
        const martes_val = new Date(2026, 9, 13); // Toca Upper (aún sin armar)

        expect(opciones_sesion(atleta_prueba, lunes_val)).toEqual([['r:r-pierna', 'Lower Body · hoy']]); // Upper aún sin armar: no se ofrece
        expect(clave_por_defecto(atleta_prueba, lunes_val)).toBe('r:r-pierna');
        expect(clave_por_defecto(atleta_prueba, martes_val)).toBe('r:r-pierna'); // Sin variante de Upper: la que ya armó
        expect(construir_ejercicios('l:Upper Body', atleta_prueba)).toEqual([]);
    });

    it('detecta cuando personaliza pero aún no arma ningún split', () =>
    {
        const vacio_val = { ...atleta_prueba, datos: { ...atleta_prueba.datos, rutinas: [] } } as UsuarioAtleta; // Sin splits

        expect(sin_splits_propios(vacio_val)).toBe(true);
        expect(opciones_sesion(vacio_val, new Date(2026, 9, 12))).toEqual([]);
        expect(sin_splits_propios(atleta_prueba)).toBe(false);
        expect(sin_splits_propios({ ...vacio_val, rutina: 'plantilla' })).toBe(false);
    });

    it('permite varias variantes de Upper y elegir cuál toca cada día', () =>
    {
        const upper_a = { id: 'u-a', nombre: 'Upper A', tipo: 'Upper Body', grupos: ['Pecho', 'Espalda'], ejercicios: [{ nombre: 'Press banca', series: 4, reps: 8, peso: 70 }] }; // Pecho y espalda
        const upper_b = { id: 'u-b', nombre: 'Upper B', tipo: 'Upper Body', grupos: ['Hombro', 'Bíceps'], ejercicios: [{ nombre: 'Press militar', series: 3, reps: 10, peso: 40 }] }; // Hombro y brazos
        const atleta_val = { ...atleta_prueba, datos: { ...atleta_prueba.datos, rutinas: [upper_a, upper_b, split_pierna], plan_semanal: ['u-a', 'r-pierna', null, 'u-b', dia_upper, null, null] } } as UsuarioAtleta; // Lunes Upper A, jueves Upper B
        const plan_val = plan_atleta(atleta_val); // Plan resuelto

        expect(plan_val[0].slice(0, 2)).toEqual(['fuerza', 'Upper A']);
        expect(plan_val[3].slice(0, 2)).toEqual(['fuerza', 'Upper B']);
        expect(plan_val[4].slice(0, 2)).toEqual(['fuerza', 'Upper A']); // Upper genérico: se usa la primera variante
        expect(clave_por_defecto(atleta_val, new Date(2026, 9, 15))).toBe('r:u-b'); // Jueves
        expect(clave_por_defecto(atleta_val, new Date(2026, 9, 16))).toBe('r:u-a'); // Viernes genérico: primera variante
        expect(opciones_sesion(atleta_val, new Date(2026, 9, 15)).map(([, texto_val]) => texto_val)).toEqual(['Upper B · Upper Body · hoy', 'Upper A · Upper Body', 'Lower Body']);
        expect(siguiente_nombre_split(atleta_val.datos.rutinas, 'Upper Body')).toBe('Upper Body');
        expect(siguiente_nombre_split([...atleta_val.datos.rutinas, { id: 'u', nombre: 'Upper Body', ejercicios: [] }, { id: 'u2', nombre: 'Upper Body (2)', ejercicios: [] }], 'Upper Body')).toBe('Upper Body (3)');
        expect(nombre_variante('Upper Body', ' Pecho y espalda ')).toBe('Upper Body (Pecho y espalda)');
        expect(nombre_variante('Lower Body', '')).toBe('Lower Body');
        expect(descripcion_variante({ id: 'x', nombre: 'Upper Body (Hombro)', tipo: 'Upper Body', ejercicios: [] })).toBe('Hombro');
        expect(descripcion_variante(upper_a as Rutina)).toBe('Upper A'); // Nombre anterior: pasa completo
    });

    it('clasifica los ejercicios en Upper o Lower y filtra el catálogo por tipo', () =>
    {
        const atleta_val = { ...atleta_prueba, datos: { ...atleta_prueba.datos, ultima_vez: { 'Mi ejercicio raro': { series: 3, reps: 10, peso: 20 }, 'Hip thrust con barra': { series: 3, reps: 10, peso: 80 } } } } as UsuarioAtleta; // Con ejercicios propios
        const upper_val = catalogo_por_tipo(atleta_val, 'Upper Body'); // Catálogo de Upper
        const lower_val = catalogo_por_tipo(atleta_val, 'Lower Body'); // Catálogo de Lower

        expect(tipo_de_ejercicio('Press banca inclinado')).toBe('Upper Body'); // Plantilla
        expect(tipo_de_ejercicio('Abducción en máquina')).toBe('Lower Body'); // Máquina de tren inferior
        expect(tipo_de_ejercicio('Sentadilla en Smith')).toBe('Lower Body'); // Multiuso: por músculo
        expect(tipo_de_ejercicio('Press de banca en Smith')).toBe('Upper Body');
        expect(tipo_de_ejercicio('Curl femoral acostado')).toBe('Lower Body'); // Palabra clave antes que "curl"
        expect(tipo_de_ejercicio('Mi ejercicio raro')).toBeNull();
        expect(upper_val).toContain('Jalón al pecho');
        expect(upper_val).not.toContain('Sentadilla trasera');
        expect(lower_val).toContain('Sentadilla trasera');
        expect(lower_val).toContain('Hip thrust con barra');
        expect(lower_val).not.toContain('Press militar');
        expect(upper_val.concat(lower_val)).not.toContain('Mi ejercicio raro'); // Sin clasificar y sin usar en ningún tipo
    });

    it('deduce el tipo de splits anteriores a las variantes', () =>
    {
        expect(tipo_de_split({ id: 'x', nombre: 'Pierna', ejercicios: [] })).toBe('Lower Body');
        expect(tipo_de_split({ id: 'x', nombre: 'Empuje', grupos: ['Pecho', 'Tríceps'], ejercicios: [] })).toBe('Upper Body');
        expect(tipo_de_split({ id: 'x', nombre: 'Día 3', grupos: ['Glúteo', 'Isquios', 'Core'], ejercicios: [] })).toBe('Lower Body');
    });

    it('la racha respeta los descansos del plan propio', () =>
    {
        const historial_val = [sesion_prueba([[100, 6]], '2026-10-12'), sesion_prueba([[100, 6]], '2026-10-15')]; // Lunes y jueves

        const solo_lower = { ...atleta_prueba, datos: { ...atleta_prueba.datos, plan_semanal: [dia_lower, null, null, dia_lower, null, null, null] } } as UsuarioAtleta; // Martes y miércoles de descanso

        expect(calc_racha(historial_val, plan_atleta(solo_lower), hoy_val)).toBe(2);
        expect(calc_racha(historial_val, plan_atleta(atleta_prueba), hoy_val)).toBe(1); // El martes tocaba Upper
    });

    it('calcula récords con reps y marca anterior, sin perder los previos', () =>
    {
        const historial_val = [sesion_prueba([[100, 6], [105, 3]], '2026-10-01'), sesion_prueba([[110, 2], [110, 4]], '2026-10-08'), sesion_prueba([[110, 4]], '2026-10-10')]; // Tres sesiones
        const records_val = calcular_records(historial_val, [{ nombre: 'Press militar', valor: 50, previo: 45, fecha: '2026-09-01' }]); // Récords

        expect(records_val).toEqual([
            { nombre: 'Press militar', valor: 50, previo: 45, fecha: '2026-09-01' },
            { nombre: 'Sentadilla trasera', valor: 110, previo: 105, fecha: '2026-10-08', reps: 4 },
        ]);
        expect(calcular_records(historial_val, [{ nombre: 'Sentadilla trasera', valor: 120, previo: 115, fecha: '2026-09-01' }])[0].valor).toBe(110); // Una corrección baja el récord
    });

    it('la última vez toma la sesión más reciente e ignora las marcas sueltas', () =>
    {
        const marca_val = { ...sesion_prueba([[140, 1]], '2026-10-12'), titulo: 'Marca personal' }; // Máximo suelto
        const ultima_val = calcular_ultima_vez([sesion_prueba([[100, 6], [100, 6]], '2026-10-10'), marca_val], {}); // Última vez

        expect(ultima_val['Sentadilla trasera']).toEqual({ series: 2, reps: 6, peso: 100, fecha: '2026-10-10' });
        expect(hizo_sesion([marca_val], '2026-10-12')).toBe(false);
    });

    it('encuentra la sesión de fuerza del día sin contar marcas ni otras disciplinas', () =>
    {
        const marca_val = { ...sesion_prueba([[140, 1]], '2026-10-12'), titulo: 'Marca personal' }; // Máximo suelto
        const carrera_val: SesionHistorial = { fecha: '2026-10-13', tipo: 'Running', titulo: 'Rodaje', duracion_min: 40, sensaciones: 8 }; // Otra disciplina

        expect(sesion_fuerza_del_dia([marca_val, carrera_val], '2026-10-12')).toBeUndefined();
        expect(sesion_fuerza_del_dia([marca_val, carrera_val], '2026-10-13')).toBeUndefined();
        expect(sesion_fuerza_del_dia([sesion_prueba([[100, 6]], '2026-10-12')], '2026-10-12')?.titulo).toBe('Lower Body');
    });

    it('arma un borrador editable con las series guardadas de una sesión', () =>
    {
        const sesion_val = { ...sesion_prueba([[100, 6], [97.5, 5]], '2026-10-12'), titulo: 'Lower Body', notas: 'Bien', rpe: 8, id_sesion: 'uuid-1' }; // Sesión registrada
        const borrador_val = borrador_desde_sesion(sesion_val, atleta_prueba); // Borrador para corregir

        expect(borrador_val).toMatchObject({ fecha: '2026-10-12', clave: 'r:r-pierna', titulo: 'Lower Body', notas: 'Bien', rpe: 8, id_sesion: 'uuid-1' });
        expect(borrador_val.ejercicios[0].series).toEqual([{ peso_asignado: 100, peso: 100, reps: 6 }, { peso_asignado: 100, peso: 97.5, reps: 5 }]);
    });

    it('estima el 1RM con Epley', () =>
    {
        expect(estimar_1rm(100, 1)).toBe(100);
        expect(estimar_1rm(100, 5)).toBe(116.5);
    });
});
