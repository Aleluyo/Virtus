// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { carrera_a_bd, carrera_desde_bd, meta_a_bd, meta_desde_bd, programada_a_bd, programada_desde_bd, tipo_carrera_a_bd, tipo_carrera_desde_bd } from './running_bd'; // Adaptador de Running
import type { Carrera, CarreraProgramada, MetaCarrera, TipoCarrera } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const uuid_carrera = '11111111-1111-4111-8111-111111111111'; // Carrera de prueba
const uuid_atleta = '22222222-2222-4222-8222-222222222222'; // Atleta de prueba
const uuid_programada = '33333333-3333-4333-8333-333333333333'; // Programada de prueba
const uuid_meta = '44444444-4444-4444-8444-444444444444'; // Meta de prueba

// FUNCIONES
// Carrera de prueba con valores por defecto
function carrera_prueba(datos_val: Partial<Carrera> = {}): Carrera
{
    return { id: uuid_carrera, fecha: '2026-10-15', km: 8.5, tiempo_seg: 2550, pulso: 152, titulo: 'Rodaje suave', tipo: 'Rodaje', calorias: 612, calorias_auto: true, notas: 'Zona 2', sensaciones: 8, ...datos_val };
}

// COMPONENTE PRINCIPAL
describe('running_bd', () =>
{
    it('traduce todos los tipos de carrera al enum de la base y de vuelta', () =>
    {
        const esperado_val: Record<TipoCarrera, string> = { Rodaje: 'rodaje', Series: 'series', Tempo: 'tempo', 'Tirada larga': 'tirada_larga', Competencia: 'competencia', Libre: 'libre' }; // Pares tipo visible / enum

        for (const [tipo_val, valor_bd] of Object.entries(esperado_val))
        {
            expect(tipo_carrera_a_bd(tipo_val as TipoCarrera)).toBe(valor_bd);
            expect(tipo_carrera_desde_bd(valor_bd)).toBe(tipo_val);
        }

        expect(tipo_carrera_desde_bd('desconocido')).toBe('Libre');
        expect(tipo_carrera_desde_bd(null)).toBe('Libre');
    });

    it('convierte una carrera de ida y vuelta sin perder datos', () =>
    {
        const carrera_val = carrera_prueba(); // Carrera original
        const fila_val = carrera_a_bd(carrera_val, uuid_atleta); // Fila para Supabase

        expect(fila_val).toEqual({
            id: uuid_carrera,
            atleta_id: uuid_atleta,
            fecha: '2026-10-15',
            tipo: 'rodaje',
            titulo: 'Rodaje suave',
            distancia_km: 8.5,
            duracion_seg: 2550,
            pulso_medio: 152,
            calorias: 612,
            calorias_auto: true,
            sensaciones: 8,
            notas: 'Zona 2',
        });
        expect(carrera_desde_bd(fila_val)).toEqual(carrera_val);
    });

    it('lee números de PostgREST y normaliza campos nulos', () =>
    {
        const fila_val = {
            id: uuid_carrera,
            fecha: '2026-10-20',
            tipo: 'tirada_larga',
            titulo: 'Larga',
            distancia_km: '21.10',
            duracion_seg: 6600,
            pulso_medio: null,
            calorias: null,
            calorias_auto: false,
            sensaciones: null,
            notas: null,
        }; // Fila como la devuelve PostgREST

        expect(carrera_desde_bd(fila_val)).toEqual(carrera_prueba({ fecha: '2026-10-20', tipo: 'Tirada larga', titulo: 'Larga', km: 21.1, tiempo_seg: 6600, pulso: 0, calorias: 0, calorias_auto: false, notas: '', sensaciones: 0 }));
    });

    it('guarda como null el pulso, las sensaciones y las notas vacías', () =>
    {
        const fila_val = carrera_a_bd(carrera_prueba({ pulso: 0, sensaciones: 0, notas: '   ' }), uuid_atleta); // Carrera incompleta

        expect(fila_val.pulso_medio).toBeNull();
        expect(fila_val.sensaciones).toBeNull();
        expect(fila_val.notas).toBeNull();
        expect(fila_val.calorias).toBe(612);
    });

    it('convierte una carrera programada de ida y vuelta', () =>
    {
        const programada_val: CarreraProgramada = { id: uuid_programada, fecha: '2026-10-25', tipo: 'Tirada larga', titulo: 'Larga del domingo', km: 15, notas: 'Ritmo suave' }; // Programada original
        const fila_val = programada_a_bd(programada_val, uuid_atleta); // Fila para Supabase

        expect(fila_val).toEqual({ id: uuid_programada, atleta_id: uuid_atleta, fecha: '2026-10-25', tipo: 'tirada_larga', titulo: 'Larga del domingo', distancia_km: 15, notas: 'Ritmo suave' });
        expect(programada_desde_bd(fila_val)).toEqual(programada_val);
    });

    it('deja null la distancia y las notas de una programada sin datos', () =>
    {
        const fila_val = programada_a_bd({ id: uuid_programada, fecha: '2026-10-26', tipo: 'Libre', titulo: 'Libre', km: null, notas: '' }, uuid_atleta); // Programada mínima

        expect(fila_val.distancia_km).toBeNull();
        expect(fila_val.notas).toBeNull();
        expect(programada_desde_bd(fila_val)).toEqual({ id: uuid_programada, fecha: '2026-10-26', tipo: 'Libre', titulo: 'Libre', km: null, notas: '' });
    });

    it('convierte las tres clases de meta de ida y vuelta', () =>
    {
        const metas_val: MetaCarrera[] = [
            { id: uuid_meta, clase: 'km', periodo: 'semana', objetivo: 25 },
            { id: uuid_meta, clase: 'carreras', periodo: 'mes', objetivo: 2 },
            { id: uuid_meta, clase: 'tiempo', distancia: 5, objetivo: 1500 },
        ]; // Metas de km, carreras y tiempo

        for (const meta_val of metas_val)
        {
            const fila_val = meta_a_bd(meta_val, uuid_atleta); // Fila para Supabase

            expect(meta_desde_bd(fila_val)).toEqual(meta_val);
        }
    });

    it('respeta la restricción de periodo y distancia de metas_running', () =>
    {
        const km_val = meta_a_bd({ id: uuid_meta, clase: 'km', periodo: 'semana', objetivo: 30 }, uuid_atleta); // Meta de km
        const tiempo_val = meta_a_bd({ id: uuid_meta, clase: 'tiempo', distancia: 10, objetivo: 3000 }, uuid_atleta); // Meta de tiempo

        expect(km_val).toEqual({ id: uuid_meta, atleta_id: uuid_atleta, clase: 'km', periodo: 'semana', distancia_km: null, objetivo: 30 });
        expect(tiempo_val).toEqual({ id: uuid_meta, atleta_id: uuid_atleta, clase: 'tiempo', periodo: null, distancia_km: 10, objetivo: 3000 });
    });

    it('lee metas con números de PostgREST y completa el periodo', () =>
    {
        const km_val = meta_desde_bd({ id: uuid_meta, clase: 'km', periodo: null, distancia_km: null, objetivo: '40.00' }); // Meta semanal sin periodo
        const tiempo_val = meta_desde_bd({ id: uuid_meta, clase: 'tiempo', periodo: null, distancia_km: '10.00', objetivo: '3000' }); // Meta de 10 km

        expect(km_val).toEqual({ id: uuid_meta, clase: 'km', periodo: 'semana', objetivo: 40 });
        expect(tiempo_val).toEqual({ id: uuid_meta, clase: 'tiempo', distancia: 10, objetivo: 3000 });
    });

    it('cae en una meta de km si la clase no se reconoce', () =>
    {
        expect(meta_desde_bd({ id: uuid_meta, clase: 'otra', periodo: 'mes', distancia_km: null, objetivo: 5 })).toEqual({ id: uuid_meta, clase: 'km', periodo: 'mes', objetivo: 5 });
    });
});
