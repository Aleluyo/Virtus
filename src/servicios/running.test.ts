// IMPORTACIONES
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'; // Pruebas unitarias
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { eliminar_carrera, eliminar_meta, guardar_carrera, guardar_meta, guardar_metas_km, mensaje_carrera_guardada, programar_carrera, quitar_programada } from './running'; // Servicio de running
import type { Carrera, CarreraProgramada, DatosAtleta, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const correo_val = 'atleta@test.virtus'; // Cuenta de prueba
const hoy_val = new Date(2026, 9, 15, 12, 0, 0); // Jueves 15 de octubre de 2026

// FUNCIONES
// Datos vacíos de un atleta
function datos_vacios(): DatosAtleta
{
    return { historial: [], carreras: [], simulacros: [], records: [], videos: [], pesos: [], fotos: [], mensajes: [], ultima_vez: {}, rutinas: [], plan_carreras: [], metas_carrera: [] };
}

// Atleta de prueba con los datos indicados
function atleta_prueba(datos_val: Partial<DatosAtleta> = {}): UsuarioAtleta
{
    return { nombre: 'Atleta', correo: correo_val, hash: null, foto: null, creado: '2026-01-01', rol: 'atleta', disciplina: 'Running', nivel: 'Intermedio', objetivo: 'Resistencia', rutina: 'plantilla', peso: 70, estatura: 175, datos: { ...datos_vacios(), ...datos_val } };
}

// Carrera de prueba con valores por defecto
function carrera_prueba(datos_val: Partial<Carrera> = {}): Carrera
{
    return { id: 'r1', fecha: '2026-10-15', km: 8, tiempo_seg: 2400, pulso: 150, titulo: 'Rodaje', tipo: 'Rodaje', calorias: 576, calorias_auto: true, notas: '', sensaciones: 8, ...datos_val };
}

// Carrera programada de prueba
function programada_prueba(datos_val: Partial<CarreraProgramada> = {}): CarreraProgramada
{
    return { id: 'p1', fecha: '2026-10-15', tipo: 'Rodaje', titulo: 'Programada', km: 8, notas: 'Zona 2', ...datos_val };
}

// Atleta guardado en el store
function atleta_guardado(): UsuarioAtleta
{
    return useCuenta.getState().usuarios[correo_val] as UsuarioAtleta;
}

// COMPONENTE PRINCIPAL
describe('servicios/running', () =>
{
    beforeEach(() =>
    {
        vi.useFakeTimers();
        vi.setSystemTime(hoy_val);
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba() }, correo_activo: correo_val, hidratado: true });
    });

    afterEach(() =>
    {
        vi.useRealTimers();
        useCuenta.setState({ usuarios: {}, correo_activo: null });
    });

    it('guarda una carrera, crea su sesión y devuelve la meta cumplida', () =>
    {
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba({ metas_carrera: [{ id: 'semana', clase: 'km', periodo: 'semana', objetivo: 5 }, { id: 'mes', clase: 'km', periodo: 'mes', objetivo: 20 }] }) } }); // Metas de prueba

        const carrera_val = carrera_prueba(); // Carrera nueva
        const cumplidas_val = guardar_carrera(carrera_val); // Guardar
        const atleta_val = atleta_guardado(); // Estado nuevo

        expect(atleta_val.datos.carreras).toEqual([carrera_val]);
        expect(atleta_val.datos.historial).toHaveLength(1);
        expect(atleta_val.datos.historial[0]).toMatchObject({ id_carrera: 'r1', tipo: 'Running', km: 8, tiempo_seg: 2400, sensaciones: 8 });
        expect(cumplidas_val.map((meta_val) => meta_val.id)).toEqual(['semana']);
        expect(mensaje_carrera_guardada('Carrera guardada', cumplidas_val)).toContain('Meta cumplida');
    });

    it('edita una carrera sin duplicar la sesión del historial', () =>
    {
        guardar_carrera(carrera_prueba()); // Alta
        guardar_carrera(carrera_prueba({ km: 10, tiempo_seg: 3000, titulo: 'Rodaje largo', notas: 'Bien' })); // Edición
        const atleta_val = atleta_guardado(); // Estado nuevo

        expect(atleta_val.datos.carreras).toHaveLength(1);
        expect(atleta_val.datos.carreras[0]).toMatchObject({ km: 10, tiempo_seg: 3000, titulo: 'Rodaje largo', notas: 'Bien' });
        expect(atleta_val.datos.historial).toHaveLength(1);
        expect(atleta_val.datos.historial[0]).toMatchObject({ km: 10, tiempo_seg: 3000, titulo: 'Rodaje largo' });
    });

    it('elimina la carrera y su sesión del historial', () =>
    {
        guardar_carrera(carrera_prueba()); // Alta
        eliminar_carrera('r1'); // Borrado
        const atleta_val = atleta_guardado(); // Estado nuevo

        expect(atleta_val.datos.carreras).toHaveLength(0);
        expect(atleta_val.datos.historial).toHaveLength(0);
    });

    it('conserva la carrera programada al registrar y al borrar la carrera', () =>
    {
        programar_carrera(programada_prueba(), null); // Programada del mismo día
        guardar_carrera(carrera_prueba({ notas: 'Hecha' })); // Se registra la carrera

        expect(atleta_guardado().datos.plan_carreras).toHaveLength(1);

        eliminar_carrera('r1'); // Se borra la carrera

        expect(atleta_guardado().datos.plan_carreras).toEqual([programada_prueba()]);
    });

    it('crea, edita por id y elimina metas', () =>
    {
        guardar_meta({ id: 'g1', clase: 'km', periodo: 'semana', objetivo: 20 }); // Alta
        expect(atleta_guardado().datos.metas_carrera).toHaveLength(1);

        guardar_meta({ id: 'g1', clase: 'km', periodo: 'semana', objetivo: 30 }); // Edición del objetivo
        expect(atleta_guardado().datos.metas_carrera).toEqual([{ id: 'g1', clase: 'km', periodo: 'semana', objetivo: 30 }]);

        guardar_meta({ id: 'g1', clase: 'km', periodo: 'mes', objetivo: 100 }); // Cambio de periodo
        expect(atleta_guardado().datos.metas_carrera).toEqual([{ id: 'g1', clase: 'km', periodo: 'mes', objetivo: 100 }]);

        guardar_meta({ id: 'g2', clase: 'km', periodo: 'semana', objetivo: 25 }); // Otra meta
        guardar_meta({ id: 'g3', clase: 'km', periodo: 'mes', objetivo: 120 }); // Equivalente: actualiza g1
        expect(atleta_guardado().datos.metas_carrera).toEqual([
            { id: 'g1', clase: 'km', periodo: 'mes', objetivo: 120 },
            { id: 'g2', clase: 'km', periodo: 'semana', objetivo: 25 },
        ]);

        guardar_meta({ id: 'g4', clase: 'tiempo', distancia: 5, objetivo: 1500 }); // Meta de tiempo
        guardar_meta({ id: 'g4', clase: 'tiempo', distancia: 10, objetivo: 3000 }); // Cambio de distancia
        expect(atleta_guardado().datos.metas_carrera.filter((meta_val) => meta_val.clase === 'tiempo')).toEqual([{ id: 'g4', clase: 'tiempo', distancia: 10, objetivo: 3000 }]);

        eliminar_meta('g1'); // Borrado
        expect(atleta_guardado().datos.metas_carrera.some((meta_val) => meta_val.id === 'g1')).toBe(false);
    });

    it('guarda las metas de kilómetros semanal y mensual', () =>
    {
        guardar_metas_km({ semana: 25, mes: 100 }); // Ambas
        expect(atleta_guardado().datos.metas_carrera).toHaveLength(2);

        guardar_metas_km({ semana: 30, mes: null }); // Cambia la semanal y quita la mensual
        expect(atleta_guardado().datos.metas_carrera).toEqual([{ id: expect.any(String), clase: 'km', periodo: 'semana', objetivo: 30 }]);

        guardar_metas_km({ semana: null, mes: null }); // Quita todas
        expect(atleta_guardado().datos.metas_carrera).toHaveLength(0);
    });

    it('programa, reemplaza y quita carreras futuras', () =>
    {
        const primera_val = programada_prueba(); // Día 15
        const segunda_val = programada_prueba({ id: 'p2', titulo: 'Otra' }); // Mismo día
        const tercera_val = programada_prueba({ id: 'p3', fecha: '2026-10-20', titulo: 'Editada' }); // Otro día

        programar_carrera(primera_val, null);
        expect(atleta_guardado().datos.plan_carreras).toEqual([primera_val]);

        programar_carrera(segunda_val, null); // Reemplaza la del mismo día
        expect(atleta_guardado().datos.plan_carreras).toEqual([segunda_val]);

        programar_carrera(tercera_val, segunda_val.id); // Edita la fecha
        expect(atleta_guardado().datos.plan_carreras).toEqual([tercera_val]);

        quitar_programada(tercera_val.id); // Quita
        expect(atleta_guardado().datos.plan_carreras).toHaveLength(0);
    });
});
