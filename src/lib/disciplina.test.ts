// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { cuenta_atleta, inicio_atleta, ruta_permitida, sesiones_de_disciplina } from './disciplina'; // Funciones a probar
import { navegacion_por_disciplina, navegacion_running } from '@/datos/navegacion'; // Menú por disciplina y dashboard Running
import type { SesionHistorial } from '@/tipos/dominio'; // Sesión del historial

// VARIABLES
const historial_val: SesionHistorial[] = [
    { fecha: '2026-11-10', tipo: 'Fuerza', titulo: 'Upper Body', duracion_min: 50, sensaciones: 8 },
    { fecha: '2026-11-11', tipo: 'Running', titulo: 'Rodaje', duracion_min: 40, sensaciones: 8 },
    { fecha: '2026-11-12', tipo: 'HYROX', titulo: 'Estaciones', duracion_min: 30, sensaciones: 7 },
]; // Una sesión de cada disciplina

// COMPONENTE PRINCIPAL
describe('disciplina', () =>
{
    it('lleva a cada disciplina a su inicio', () =>
    {
        expect(inicio_atleta('Hipertrofia')).toBe('/atleta/hoy');
        expect(inicio_atleta('Running')).toBe('/atleta/running/actividad');
        expect(inicio_atleta('HYROX')).toBe('/atleta/hyrox/resumen');
        expect(cuenta_atleta('Running')).toBe('/atleta/perfil');
    });

    it('solo permite las secciones de su disciplina y las comunes', () =>
    {
        expect(ruta_permitida('Hipertrofia', '/atleta/registro')).toBe(true);
        expect(ruta_permitida('Hipertrofia', '/atleta/running/actividad')).toBe(false);
        expect(ruta_permitida('Hipertrofia', '/atleta/hyrox/resumen')).toBe(false);
        expect(ruta_permitida('Running', '/atleta/running/bitacora')).toBe(true);
        expect(ruta_permitida('Running', '/atleta/plan')).toBe(false);
        expect(ruta_permitida('HYROX', '/atleta/historial')).toBe(true);
        expect(ruta_permitida('HYROX', '/atleta/hoy')).toBe(false);
        expect(ruta_permitida('Hipertrofia', '/atleta/registrox')).toBe(false); // Prefijo parecido no cuenta
        expect(['Hipertrofia', 'Running', 'HYROX'].every((disciplina_val) => ruta_permitida(disciplina_val as 'Hipertrofia', '/atleta/avance'))).toBe(true); // Avance es para todas
    });

    it('el menú y el historial muestran solo su disciplina', () =>
    {
        expect(navegacion_por_disciplina.Hipertrofia.map((seccion_val) => seccion_val.etiqueta)).toEqual(['Hoy', 'Registro', 'Escáner IA', 'Plan', 'Historial', 'Récords', 'Avance', 'Coach', 'Perfil']);
        expect(navegacion_por_disciplina.Running.map((seccion_val) => seccion_val.etiqueta)).toEqual(['Running', 'Historial', 'Récords', 'Avance', 'Coach', 'Perfil']);
        expect(navegacion_por_disciplina.HYROX.map((seccion_val) => seccion_val.etiqueta)).toEqual(['HYROX', 'Historial', 'Récords', 'Avance', 'Coach', 'Perfil']);
        expect(sesiones_de_disciplina(historial_val, 'Hipertrofia').map((sesion_val) => sesion_val.tipo)).toEqual(['Fuerza']);
        expect(sesiones_de_disciplina(historial_val, 'Running').map((sesion_val) => sesion_val.tipo)).toEqual(['Running']);
    });

    it('el dashboard de Running lleva a Avance', () =>
    {
        expect(navegacion_running.some((seccion_val) => seccion_val.href === '/atleta/avance')).toBe(true);
    });
});
