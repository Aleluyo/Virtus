// IMPORTACIONES
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'; // Pruebas unitarias
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { useNotificacion } from '@/estado/useNotificacion'; // Avisos
import { atleta_id_actual, eliminar_carrera_bd, eliminar_meta_bd, eliminar_programada_bd, guardar_carrera_bd, guardar_meta_bd, guardar_programada_bd, limpiar_programadas_bd } from '@/servicios/running_repositorio'; // Persistencia simulada
import { eliminar_carrera, eliminar_meta, guardar_carrera, guardar_meta, guardar_metas_km, mensaje_carrera_guardada, programar_carrera, quitar_programada } from './running'; // Servicio de running
import { es_uuid } from '@/lib/numeros'; // Forma de los ids
import type { Carrera, CarreraProgramada, DatosAtleta, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// SIMULACIÓN
// El servicio solo habla con el repositorio; Supabase no se toca en las pruebas
vi.mock('@/servicios/running_repositorio', () => ({
    atleta_id_actual: vi.fn(),
    guardar_carrera_bd: vi.fn(),
    eliminar_carrera_bd: vi.fn(),
    guardar_programada_bd: vi.fn(),
    eliminar_programada_bd: vi.fn(),
    limpiar_programadas_bd: vi.fn(),
    guardar_meta_bd: vi.fn(),
    eliminar_meta_bd: vi.fn(),
}));

// VARIABLES
const correo_val = 'atleta@test.virtus'; // Cuenta de prueba
const hoy_val = new Date(2026, 9, 15, 12, 0, 0); // Jueves 15 de octubre de 2026
const uuid_atleta = '22222222-2222-4222-8222-222222222222'; // Atleta de Supabase
const uuid_carrera = '11111111-1111-4111-8111-111111111111'; // Carrera de Supabase
const uuid_programada = '33333333-3333-4333-8333-333333333333'; // Programada de Supabase
const uuid_programada_2 = '33333333-3333-4333-8333-333333333334'; // Segunda programada
const uuid_programada_3 = '33333333-3333-4333-8333-333333333335'; // Tercera programada
const uuid_meta = '44444444-4444-4444-8444-444444444444'; // Meta de Supabase
const uuid_meta_2 = '44444444-4444-4444-8444-444444444445'; // Segunda meta
const uuid_meta_3 = '44444444-4444-4444-8444-444444444446'; // Tercera meta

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
    return { id: uuid_carrera, fecha: '2026-10-15', km: 8, tiempo_seg: 2400, pulso: 150, titulo: 'Rodaje', tipo: 'Rodaje', calorias: 576, calorias_auto: true, notas: '', sensaciones: 8, ...datos_val };
}

// Carrera programada de prueba
function programada_prueba(datos_val: Partial<CarreraProgramada> = {}): CarreraProgramada
{
    return { id: uuid_programada, fecha: '2026-10-15', tipo: 'Rodaje', titulo: 'Programada', km: 8, notas: 'Zona 2', ...datos_val };
}

// Atleta guardado en el store
function atleta_guardado(): UsuarioAtleta
{
    return useCuenta.getState().usuarios[correo_val] as UsuarioAtleta;
}

// El repositorio responde como si Supabase estuviera disponible
function simular_repositorio_ok()
{
    vi.mocked(atleta_id_actual).mockResolvedValue(uuid_atleta);
    vi.mocked(guardar_carrera_bd).mockResolvedValue(true);
    vi.mocked(eliminar_carrera_bd).mockResolvedValue(true);
    vi.mocked(guardar_programada_bd).mockResolvedValue(true);
    vi.mocked(eliminar_programada_bd).mockResolvedValue(true);
    vi.mocked(limpiar_programadas_bd).mockResolvedValue(true);
    vi.mocked(guardar_meta_bd).mockResolvedValue(true);
    vi.mocked(eliminar_meta_bd).mockResolvedValue(true);
}

// COMPONENTE PRINCIPAL
describe('servicios/running', () =>
{
    beforeEach(() =>
    {
        vi.useFakeTimers();
        vi.setSystemTime(hoy_val);
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba() }, correo_activo: correo_val, hidratado: true });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
        simular_repositorio_ok();
    });

    afterEach(() =>
    {
        vi.clearAllMocks();
        vi.useRealTimers();
        useCuenta.setState({ usuarios: {}, correo_activo: null });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
    });

    it('guarda una carrera en Supabase, crea su sesión y devuelve la meta cumplida', async () =>
    {
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba({ metas_carrera: [{ id: uuid_meta, clase: 'km', periodo: 'semana', objetivo: 5 }, { id: uuid_meta_2, clase: 'km', periodo: 'mes', objetivo: 20 }] }) } }); // Metas de prueba

        const carrera_val = carrera_prueba(); // Carrera nueva
        const cumplidas_val = await guardar_carrera(carrera_val); // Guardar
        const atleta_val = atleta_guardado(); // Estado nuevo

        expect(guardar_carrera_bd).toHaveBeenCalledWith(carrera_val, uuid_atleta);
        expect(atleta_val.datos.carreras).toEqual([carrera_val]);
        expect(atleta_val.datos.historial).toHaveLength(1);
        expect(atleta_val.datos.historial[0]).toMatchObject({ id_carrera: uuid_carrera, tipo: 'Running', km: 8, tiempo_seg: 2400, sensaciones: 8 });
        expect(cumplidas_val?.map((meta_val) => meta_val.id)).toEqual([uuid_meta]);
        expect(mensaje_carrera_guardada('Carrera guardada', cumplidas_val ?? [])).toContain('Meta cumplida');
    });

    it('edita una carrera sin duplicar la sesión del historial', async () =>
    {
        await guardar_carrera(carrera_prueba()); // Alta
        await guardar_carrera(carrera_prueba({ km: 10, tiempo_seg: 3000, titulo: 'Rodaje largo', notas: 'Bien' })); // Edición
        const atleta_val = atleta_guardado(); // Estado nuevo

        expect(atleta_val.datos.carreras).toHaveLength(1);
        expect(atleta_val.datos.carreras[0]).toMatchObject({ km: 10, tiempo_seg: 3000, titulo: 'Rodaje largo', notas: 'Bien' });
        expect(atleta_val.datos.historial).toHaveLength(1);
        expect(atleta_val.datos.historial[0]).toMatchObject({ km: 10, tiempo_seg: 3000, titulo: 'Rodaje largo' });
    });

    it('elimina la carrera de Supabase y su sesión del historial', async () =>
    {
        await guardar_carrera(carrera_prueba()); // Alta
        await eliminar_carrera(uuid_carrera); // Borrado
        const atleta_val = atleta_guardado(); // Estado nuevo

        expect(eliminar_carrera_bd).toHaveBeenCalledWith(uuid_carrera, uuid_atleta);
        expect(atleta_val.datos.carreras).toHaveLength(0);
        expect(atleta_val.datos.historial).toHaveLength(0);
    });

    it('convierte los ids antiguos en UUID antes de llegar a Supabase', async () =>
    {
        const metas_val = await guardar_carrera(carrera_prueba({ id: 'r1' })); // Carrera con id antiguo
        const guardada_val = atleta_guardado().datos.carreras[0]; // Carrera en el store

        expect(metas_val).not.toBeNull();
        expect(es_uuid(guardada_val.id)).toBe(true);
        expect(guardar_carrera_bd).toHaveBeenCalledWith(expect.objectContaining({ id: guardada_val.id }), uuid_atleta);
        expect(atleta_guardado().datos.historial[0].id_carrera).toBe(guardada_val.id);
    });

    it('no llama a Supabase al borrar una carrera con id antiguo', async () =>
    {
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba({ carreras: [carrera_prueba({ id: 'r1' })] }) } }); // Carrera local

        expect(await eliminar_carrera('r1')).toBe(true);
        expect(eliminar_carrera_bd).not.toHaveBeenCalled();
        expect(atleta_guardado().datos.carreras).toHaveLength(0);
    });

    it('conserva la carrera programada al registrar y al borrar la carrera', async () =>
    {
        await programar_carrera(programada_prueba(), null); // Programada del mismo día
        await guardar_carrera(carrera_prueba({ notas: 'Hecha' })); // Se registra la carrera

        expect(atleta_guardado().datos.plan_carreras).toHaveLength(1);

        await eliminar_carrera(uuid_carrera); // Se borra la carrera

        expect(atleta_guardado().datos.plan_carreras).toEqual([programada_prueba()]);
    });

    it('crea, edita por id y elimina metas en Supabase', async () =>
    {
        await guardar_meta({ id: uuid_meta, clase: 'km', periodo: 'semana', objetivo: 20 }); // Alta
        expect(atleta_guardado().datos.metas_carrera).toHaveLength(1);

        await guardar_meta({ id: uuid_meta, clase: 'km', periodo: 'semana', objetivo: 30 }); // Edición del objetivo
        expect(atleta_guardado().datos.metas_carrera).toEqual([{ id: uuid_meta, clase: 'km', periodo: 'semana', objetivo: 30 }]);

        await guardar_meta({ id: uuid_meta, clase: 'km', periodo: 'mes', objetivo: 100 }); // Cambio de periodo
        expect(atleta_guardado().datos.metas_carrera).toEqual([{ id: uuid_meta, clase: 'km', periodo: 'mes', objetivo: 100 }]);

        await guardar_meta({ id: uuid_meta_2, clase: 'km', periodo: 'semana', objetivo: 25 }); // Otra meta
        await guardar_meta({ id: uuid_meta_3, clase: 'km', periodo: 'mes', objetivo: 120 }); // Equivalente: actualiza la primera
        expect(atleta_guardado().datos.metas_carrera).toEqual([
            { id: uuid_meta, clase: 'km', periodo: 'mes', objetivo: 120 },
            { id: uuid_meta_2, clase: 'km', periodo: 'semana', objetivo: 25 },
        ]);

        await guardar_meta({ id: uuid_meta_3, clase: 'tiempo', distancia: 5, objetivo: 1500 }); // Meta de tiempo
        await guardar_meta({ id: uuid_meta_3, clase: 'tiempo', distancia: 10, objetivo: 3000 }); // Cambio de distancia
        expect(atleta_guardado().datos.metas_carrera.filter((meta_val) => meta_val.clase === 'tiempo')).toEqual([{ id: uuid_meta_3, clase: 'tiempo', distancia: 10, objetivo: 3000 }]);

        await eliminar_meta(uuid_meta); // Borrado
        expect(eliminar_meta_bd).toHaveBeenCalledWith(uuid_meta, uuid_atleta);
        expect(atleta_guardado().datos.metas_carrera.some((meta_val) => meta_val.id === uuid_meta)).toBe(false);
    });

    it('guarda las metas de kilómetros semanal y mensual en Supabase', async () =>
    {
        await guardar_metas_km({ semana: 25, mes: 100 }); // Ambas
        expect(atleta_guardado().datos.metas_carrera).toHaveLength(2);
        expect(guardar_meta_bd).toHaveBeenCalledTimes(2);

        await guardar_metas_km({ semana: 30, mes: null }); // Cambia la semanal y quita la mensual
        expect(atleta_guardado().datos.metas_carrera).toEqual([{ id: expect.any(String), clase: 'km', periodo: 'semana', objetivo: 30 }]);
        expect(eliminar_meta_bd).toHaveBeenCalledTimes(1);

        await guardar_metas_km({ semana: null, mes: null }); // Quita todas
        expect(atleta_guardado().datos.metas_carrera).toHaveLength(0);
    });

    it('convierte una meta antigua en UUID al guardarla', async () =>
    {
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba({ metas_carrera: [{ id: 'g1', clase: 'km', periodo: 'semana', objetivo: 10 }] }) } }); // Meta local

        await guardar_metas_km({ semana: 20, mes: null }); // Se actualiza
        const guardada_val = atleta_guardado().datos.metas_carrera[0]; // Meta en el store

        expect(es_uuid(guardada_val.id)).toBe(true);
        expect(guardada_val).toMatchObject({ clase: 'km', periodo: 'semana', objetivo: 20 });
        expect(guardar_meta_bd).toHaveBeenCalledWith(expect.objectContaining({ id: guardada_val.id }), uuid_atleta);
    });

    it('programa, reemplaza y quita carreras futuras en Supabase', async () =>
    {
        const primera_val = programada_prueba(); // Día 15
        const segunda_val = programada_prueba({ id: uuid_programada_2, titulo: 'Otra' }); // Mismo día
        const tercera_val = programada_prueba({ id: uuid_programada_3, fecha: '2026-10-20', titulo: 'Editada' }); // Otro día

        await programar_carrera(primera_val, null);
        expect(atleta_guardado().datos.plan_carreras).toEqual([primera_val]);
        expect(guardar_programada_bd).toHaveBeenCalledWith(primera_val, uuid_atleta);

        await programar_carrera(segunda_val, null); // Reemplaza la del mismo día
        expect(limpiar_programadas_bd).toHaveBeenCalledWith(segunda_val.fecha, uuid_atleta, segunda_val.id);
        expect(atleta_guardado().datos.plan_carreras).toEqual([segunda_val]);

        await programar_carrera(tercera_val, segunda_val.id); // Edita la fecha
        expect(atleta_guardado().datos.plan_carreras).toEqual([tercera_val]);

        await quitar_programada(tercera_val.id); // Quita
        expect(eliminar_programada_bd).toHaveBeenCalledWith(tercera_val.id, uuid_atleta);
        expect(atleta_guardado().datos.plan_carreras).toHaveLength(0);
    });

    it('no toca el store si no hay sesión de Supabase', async () =>
    {
        vi.mocked(atleta_id_actual).mockResolvedValue(null); // Sin sesión
        const resultado_val = await guardar_carrera(carrera_prueba()); // Guardar

        expect(resultado_val).toBeNull();
        expect(guardar_carrera_bd).not.toHaveBeenCalled();
        expect(atleta_guardado().datos.carreras).toHaveLength(0);
        expect(useNotificacion.getState().tipo).toBe('aviso');
    });

    it('no toca el store ni navega si Supabase falla al guardar', async () =>
    {
        vi.mocked(guardar_carrera_bd).mockResolvedValue(false); // Error de escritura
        const resultado_val = await guardar_carrera(carrera_prueba()); // Guardar

        expect(resultado_val).toBeNull();
        expect(atleta_guardado().datos.carreras).toHaveLength(0);
        expect(atleta_guardado().datos.historial).toHaveLength(0);
        expect(useNotificacion.getState().tipo).toBe('aviso');
    });

    it('no borra en local si Supabase falla al eliminar', async () =>
    {
        await guardar_carrera(carrera_prueba()); // Alta
        vi.mocked(eliminar_carrera_bd).mockResolvedValue(false); // Error de borrado

        expect(await eliminar_carrera(uuid_carrera)).toBe(false);
        expect(atleta_guardado().datos.carreras).toHaveLength(1);
        expect(useNotificacion.getState().tipo).toBe('aviso');
    });

    it('no programa en local si Supabase falla', async () =>
    {
        vi.mocked(guardar_programada_bd).mockResolvedValue(false); // Error de escritura

        expect(await programar_carrera(programada_prueba(), null)).toBe(false);
        expect(atleta_guardado().datos.plan_carreras).toHaveLength(0);
        expect(useNotificacion.getState().tipo).toBe('aviso');
    });
});
