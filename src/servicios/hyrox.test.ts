// IMPORTACIONES
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'; // Pruebas unitarias
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { useInterfazHyrox } from '@/estado/useInterfazHyrox'; // Categoría elegida
import { useNotificacion } from '@/estado/useNotificacion'; // Avisos
import { actualizar_simulacro_bd, crear_simulacro_bd, eliminar_simulacro_bd, guardar_bloque_bd, guardar_meta_hyrox_bd } from '@/servicios/hyrox_repositorio'; // Persistencia simulada
import { atleta_id_actual } from '@/servicios/running_repositorio'; // Sesión simulada
import { editar_simulacro, eliminar_simulacro, guardar_bloque_hyrox, guardar_objetivo, guardar_simulacro } from './hyrox'; // Servicio a probar
import { es_uuid } from '@/lib/numeros'; // Forma de los ids
import type { DatosAtleta, Simulacro, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// SIMULACIÓN
// El servicio solo habla con los repositorios; Supabase no se toca en las pruebas
vi.mock('@/servicios/hyrox_repositorio', () => ({ actualizar_simulacro_bd: vi.fn(), crear_simulacro_bd: vi.fn(), eliminar_simulacro_bd: vi.fn(), guardar_bloque_bd: vi.fn(), guardar_meta_hyrox_bd: vi.fn() }));
vi.mock('@/servicios/running_repositorio', () => ({ atleta_id_actual: vi.fn() }));

// VARIABLES
const correo_val = 'atleta@test.virtus'; // Cuenta de prueba
const uuid_atleta = '22222222-2222-4222-8222-222222222222'; // Atleta de Supabase
const uuid_simulacro = '55555555-5555-4555-8555-555555555555'; // Simulacro ya guardado
const uuid_otro = '55555555-5555-4555-8555-555555555556'; // Otro simulacro guardado
const datos_simulacro: Omit<Simulacro, 'id'> = {
    fecha: '2026-11-16',
    categoria: 'Pro',
    tiempos_estaciones: [268, 135, 142, 225, 275, 88, 192, 290],
    splits_carrera: [248, NaN, NaN, NaN, NaN, NaN, NaN, NaN],
    tiempos_roxzone: [],
    notas: '',
}; // Captura del modal: solo estaciones y el primer km

// FUNCIONES
// Datos vacíos de un atleta
function datos_vacios(): DatosAtleta
{
    return { historial: [], carreras: [], simulacros: [], records: [], videos: [], pesos: [], fotos: [], mensajes: [], ultima_vez: {}, rutinas: [], plan_carreras: [], metas_carrera: [] };
}

// Simulacro ya guardado, completo
function simulacro_prueba(datos_val: Partial<Simulacro> = {}): Simulacro
{
    return { id: uuid_simulacro, fecha: '2026-11-01', categoria: 'Open', tiempos_estaciones: [268, 135, 142, 225, 275, 88, 192, 290], splits_carrera: [248, 252, 255, 260, 256, 254, 258, 262], tiempos_roxzone: [32, 28, 35, 30, 34, 29, 31, 33], notas: '', ...datos_val };
}

// Deja en el store los simulacros indicados
function cargar_simulacros(simulacros_val: Simulacro[])
{
    useCuenta.setState({ usuarios: { [correo_val]: { ...atleta_prueba(), datos: { ...datos_vacios(), simulacros: simulacros_val } } } });
}

// Atleta de prueba
function atleta_prueba(): UsuarioAtleta
{
    return { nombre: 'Atleta', correo: correo_val, hash: null, foto: null, creado: '2026-01-01', rol: 'atleta', disciplina: 'HYROX', nivel: 'Intermedio', objetivo: 'Resistencia', rutina: 'plantilla', peso: 70, estatura: 175, datos: datos_vacios() };
}

// Simulacros guardados en el store
function simulacros_guardados()
{
    return (useCuenta.getState().usuarios[correo_val] as UsuarioAtleta).datos.simulacros;
}

// COMPONENTE PRINCIPAL
describe('servicios/hyrox', () =>
{
    beforeEach(() =>
    {
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba() }, correo_activo: correo_val, hidratado: true });
        useInterfazHyrox.setState({ categoria: 'Open', comparacion: 'anterior' });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
        vi.mocked(atleta_id_actual).mockResolvedValue(uuid_atleta);
        vi.mocked(crear_simulacro_bd).mockResolvedValue(true);
        vi.mocked(actualizar_simulacro_bd).mockResolvedValue(true);
        vi.mocked(eliminar_simulacro_bd).mockResolvedValue(true);
        vi.mocked(guardar_meta_hyrox_bd).mockResolvedValue(true);
        vi.mocked(guardar_bloque_bd).mockResolvedValue(true);
    });

    afterEach(() =>
    {
        vi.clearAllMocks();
        useCuenta.setState({ usuarios: {}, correo_activo: null });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
    });

    it('guarda el simulacro completo en Supabase y en el store, y cambia a su categoría', async () =>
    {
        expect(await guardar_simulacro(datos_simulacro)).toBe(true);
        const [guardado_val] = simulacros_guardados(); // Simulacro en el store

        expect(es_uuid(guardado_val.id)).toBe(true);
        expect(guardado_val.splits_carrera).toEqual([248, 252, 252, 252, 252, 252, 252, 252]); // Km sin capturar con su valor por defecto
        expect(guardado_val.tiempos_roxzone).toEqual([32, 32, 32, 32, 32, 32, 32, 32]);
        expect(crear_simulacro_bd).toHaveBeenCalledWith(guardado_val);
        expect(useInterfazHyrox.getState().categoria).toBe('Pro');
        expect(useNotificacion.getState().tipo).toBe('ok');
    });

    it('guarda un bloque parcial con solo las estaciones hechas', async () =>
    {
        expect(await guardar_simulacro({ ...datos_simulacro, tiempos_estaciones: [268, 0, 142, 0, 0, 0, 0, 0] }, true)).toBe(true);
        const [guardado_val] = simulacros_guardados(); // Bloque en el store

        expect(guardado_val.tiempos_estaciones).toEqual([268, 0, 142, 0, 0, 0, 0, 0]);
        expect(guardado_val.splits_carrera).toEqual([248, 0, 0, 0, 0, 0, 0, 0]); // Sin valores por defecto
        expect(crear_simulacro_bd).toHaveBeenCalledWith(guardado_val);
        expect(useNotificacion.getState().mensaje).toBe('Bloque guardado correctamente');
    });

    it('convierte un simulacro completo en bloque parcial al corregirlo', async () =>
    {
        const parcial_val = simulacro_prueba({ tiempos_estaciones: [268, 135, 0, 0, 0, 0, 0, 0], splits_carrera: [248, 252, 0, 0, 0, 0, 0, 0], tiempos_roxzone: [32, 0, 0, 0, 0, 0, 0, 0] }); // Solo dos estaciones
        cargar_simulacros([simulacro_prueba()]);

        expect(await editar_simulacro(parcial_val, true)).toBe(true);
        expect(actualizar_simulacro_bd).toHaveBeenCalledWith(parcial_val);
        expect(simulacros_guardados()).toEqual([parcial_val]);
    });

    it('no toca el store si Supabase rechaza la escritura', async () =>
    {
        vi.mocked(crear_simulacro_bd).mockResolvedValue(false); // Error de escritura

        expect(await guardar_simulacro(datos_simulacro)).toBe(false);
        expect(simulacros_guardados()).toEqual([]);
        expect(useInterfazHyrox.getState().categoria).toBe('Open');
        expect(useNotificacion.getState().tipo).toBe('aviso');
    });

    it('no guarda sin sesión de Supabase', async () =>
    {
        vi.mocked(atleta_id_actual).mockResolvedValue(null); // Sin sesión

        expect(await guardar_simulacro(datos_simulacro)).toBe(false);
        expect(crear_simulacro_bd).not.toHaveBeenCalled();
        expect(simulacros_guardados()).toEqual([]);
    });

    it('corrige un simulacro en Supabase y en el store sin tocar los demás', async () =>
    {
        const otro_val = simulacro_prueba({ id: uuid_otro, fecha: '2026-10-11' }); // Simulacro que no se edita
        const editado_val = simulacro_prueba({ fecha: '2026-11-02', categoria: 'Pro', notas: 'Corregido', tiempos_estaciones: [260, 135, 142, 225, 275, 88, 192, 290] }); // Cambios del modal
        cargar_simulacros([simulacro_prueba(), otro_val]);

        expect(await editar_simulacro(editado_val)).toBe(true);
        expect(actualizar_simulacro_bd).toHaveBeenCalledWith(editado_val);
        expect(crear_simulacro_bd).not.toHaveBeenCalled();
        expect(simulacros_guardados()).toEqual([editado_val, otro_val]);
        expect(useInterfazHyrox.getState().categoria).toBe('Pro');
    });

    it('conserva el simulacro original si Supabase rechaza la corrección', async () =>
    {
        const original_val = simulacro_prueba(); // Simulacro guardado
        cargar_simulacros([original_val]);
        vi.mocked(actualizar_simulacro_bd).mockResolvedValue(false); // Error de escritura

        expect(await editar_simulacro(simulacro_prueba({ notas: 'Corregido' }))).toBe(false);
        expect(simulacros_guardados()).toEqual([original_val]);
        expect(useNotificacion.getState().tipo).toBe('aviso');
    });

    it('elimina un simulacro de Supabase y del store', async () =>
    {
        const otro_val = simulacro_prueba({ id: uuid_otro }); // Simulacro que se queda
        cargar_simulacros([simulacro_prueba(), otro_val]);

        expect(await eliminar_simulacro(uuid_simulacro)).toBe(true);
        expect(eliminar_simulacro_bd).toHaveBeenCalledWith(uuid_simulacro, uuid_atleta);
        expect(simulacros_guardados()).toEqual([otro_val]);
    });

    it('no quita el simulacro del store si Supabase no lo pudo eliminar', async () =>
    {
        const original_val = simulacro_prueba(); // Simulacro guardado
        cargar_simulacros([original_val]);
        vi.mocked(eliminar_simulacro_bd).mockResolvedValue(false); // Error de borrado

        expect(await eliminar_simulacro(uuid_simulacro)).toBe(false);
        expect(simulacros_guardados()).toEqual([original_val]);
        expect(useNotificacion.getState().tipo).toBe('aviso');
    });

    it('guarda el objetivo de una categoría sin tocar el de las demás', async () =>
    {
        expect(await guardar_objetivo('Open', 4200)).toBe(true);
        expect(await guardar_objetivo('Pro', 3900)).toBe(true);

        expect(guardar_meta_hyrox_bd).toHaveBeenLastCalledWith(uuid_atleta, 'Pro', 3900);
        expect((useCuenta.getState().usuarios[correo_val] as UsuarioAtleta).datos.metas_hyrox).toEqual({ Open: 4200, Pro: 3900 });
    });

    it('rechaza objetivos fuera de rango y no cambia nada si Supabase falla', async () =>
    {
        expect(await guardar_objetivo('Open', 600)).toBe(false); // 10 minutos
        expect(await guardar_objetivo('Open', 20000)).toBe(false); // Más de 4 horas
        expect(guardar_meta_hyrox_bd).not.toHaveBeenCalled();

        vi.mocked(guardar_meta_hyrox_bd).mockResolvedValue(false); // Error de escritura

        expect(await guardar_objetivo('Open', 4200)).toBe(false);
        expect((useCuenta.getState().usuarios[correo_val] as UsuarioAtleta).datos.metas_hyrox).toBeUndefined();
        expect(useNotificacion.getState().tipo).toBe('aviso');
    });

    it('guarda el bloque rápido de Hoy en Supabase y en el historial', async () =>
    {
        expect(await guardar_bloque_hyrox('WOD parcial', 2300, 162)).toBe(true);
        const [sesion_val] = (useCuenta.getState().usuarios[correo_val] as UsuarioAtleta).datos.historial; // Bloque en el historial

        expect(guardar_bloque_bd).toHaveBeenCalledWith(expect.objectContaining({ atleta_id: uuid_atleta, titulo: 'WOD parcial', tiempo_seg: 2300, pulso_medio: 162, sensaciones: 8 }));
        expect(sesion_val).toMatchObject({ tipo: 'HYROX', titulo: 'WOD parcial', tiempo_seg: 2300, duracion_min: 38, pulso: 162 });
        expect(es_uuid(sesion_val.id_bloque ?? '')).toBe(true);
        expect(useNotificacion.getState().mensaje).toBe('Bloque guardado');
    });

    it('no toca el historial si el bloque no se pudo guardar o no hay sesión', async () =>
    {
        vi.mocked(guardar_bloque_bd).mockResolvedValue(false); // Error de escritura

        expect(await guardar_bloque_hyrox('Estaciones', 2300, 0)).toBe(false);
        expect(useNotificacion.getState().tipo).toBe('aviso');

        expect(await guardar_bloque_hyrox('Estaciones', 20000, 0)).toBe(false); // Más de 4 horas

        vi.mocked(atleta_id_actual).mockResolvedValue(null); // Sin sesión

        expect(await guardar_bloque_hyrox('Estaciones', 2300, 0)).toBe(false);
        expect((useCuenta.getState().usuarios[correo_val] as UsuarioAtleta).datos.historial).toEqual([]);
    });
});