// IMPORTACIONES
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'; // Pruebas unitarias
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { useNotificacion } from '@/estado/useNotificacion'; // Avisos
import { cargar_bloques_bd, cargar_metas_hyrox_bd, cargar_simulacros_bd, crear_simulacro_bd, guardar_bloque_bd } from '@/servicios/hyrox_repositorio'; // Persistencia simulada
import { atleta_id_actual } from '@/servicios/running_repositorio'; // Sesión simulada
import { sincronizar_hyrox } from './hyrox_sincronizacion'; // Servicio a probar
import { es_uuid } from '@/lib/numeros'; // Forma de los ids
import type { FilaBloque } from '@/lib/hyrox_bd'; // Fila de bloques rápidos
import type { DatosAtleta, SesionHistorial, Simulacro, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// SIMULACIÓN
// La sincronización solo habla con los repositorios; Supabase no se toca en las pruebas
vi.mock('@/servicios/hyrox_repositorio', () => ({ cargar_bloques_bd: vi.fn(), cargar_metas_hyrox_bd: vi.fn(), cargar_simulacros_bd: vi.fn(), crear_simulacro_bd: vi.fn(), guardar_bloque_bd: vi.fn() }));
vi.mock('@/servicios/running_repositorio', () => ({ atleta_id_actual: vi.fn() }));

// VARIABLES
const correo_val = 'atleta@test.virtus'; // Cuenta de prueba
const uuid_atleta = '22222222-2222-4222-8222-222222222222'; // Atleta de Supabase
const uuid_simulacro = '55555555-5555-4555-8555-555555555555'; // Simulacro de Supabase
const almacen_val = new Map<string, string>(); // localStorage simulado

// FUNCIONES
// Datos vacíos de un atleta
function datos_vacios(): DatosAtleta
{
    return { historial: [], carreras: [], simulacros: [], records: [], videos: [], pesos: [], fotos: [], mensajes: [], ultima_vez: {}, rutinas: [], plan_carreras: [], metas_carrera: [] };
}

// Atleta de prueba con los simulacros indicados
function atleta_prueba(simulacros_val: Simulacro[] = []): UsuarioAtleta
{
    return { nombre: 'Atleta', correo: correo_val, hash: null, foto: null, creado: '2026-01-01', rol: 'atleta', disciplina: 'HYROX', nivel: 'Intermedio', objetivo: 'Resistencia', rutina: 'plantilla', peso: 70, estatura: 175, datos: { ...datos_vacios(), simulacros: simulacros_val } };
}

// Simulacro de prueba
function simulacro_prueba(datos_val: Partial<Simulacro> = {}): Simulacro
{
    return { id: uuid_simulacro, fecha: '2026-11-01', categoria: 'Open', tiempos_estaciones: [268, 135, 142, 225, 275, 88, 192, 290], splits_carrera: [248, 252, 255, 260, 256, 254, 258, 262], tiempos_roxzone: [32, 28, 35, 30, 34, 29, 31, 33], notas: '', ...datos_val };
}

// Simulacros guardados en el store
function simulacros_guardados()
{
    return (useCuenta.getState().usuarios[correo_val] as UsuarioAtleta).datos.simulacros;
}

// Historial guardado en el store
function historial_guardado()
{
    return (useCuenta.getState().usuarios[correo_val] as UsuarioAtleta).datos.historial;
}

// localStorage mínimo para la marca de importación
function almacenamiento_simulado()
{
    return {
        getItem: (clave_val: string) => almacen_val.get(clave_val) ?? null,
        setItem: (clave_val: string, valor_val: string) => almacen_val.set(clave_val, valor_val),
        removeItem: (clave_val: string) => almacen_val.delete(clave_val),
    };
}

// COMPONENTE PRINCIPAL
describe('servicios/hyrox_sincronizacion', () =>
{
    beforeEach(() =>
    {
        almacen_val.clear();
        vi.stubGlobal('window', { localStorage: almacenamiento_simulado() });
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba() }, correo_activo: correo_val, hidratado: true });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
        vi.mocked(atleta_id_actual).mockResolvedValue(uuid_atleta);
        vi.mocked(cargar_simulacros_bd).mockResolvedValue([]);
        vi.mocked(crear_simulacro_bd).mockResolvedValue(true);
        vi.mocked(cargar_metas_hyrox_bd).mockResolvedValue({});
        vi.mocked(cargar_bloques_bd).mockResolvedValue([]);
        vi.mocked(guardar_bloque_bd).mockResolvedValue(true);
    });

    afterEach(() =>
    {
        useCuenta.setState({ usuarios: {}, correo_activo: null });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
        vi.clearAllMocks();
        vi.unstubAllGlobals();
    });

    it('carga los simulacros de Supabase en el store', async () =>
    {
        const simulacro_val = simulacro_prueba(); // Simulacro en la nube
        vi.mocked(cargar_simulacros_bd).mockResolvedValue([simulacro_val]);

        expect(await sincronizar_hyrox()).toBe(true);
        expect(simulacros_guardados()).toEqual([simulacro_val]);
        expect(cargar_simulacros_bd).toHaveBeenCalledWith(uuid_atleta);
        expect(crear_simulacro_bd).not.toHaveBeenCalled(); // No había nada local que subir
        expect(almacen_val.get('virtus.hyrox.importado')).toContain(correo_val);
    });

    it('sube una sola vez los simulacros locales antiguos y los convierte en UUID', async () =>
    {
        const nube_val: Simulacro[] = []; // Lo que va quedando en la nube
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba([simulacro_prueba({ id: 's1' }), simulacro_prueba({ id: 's2', tiempos_estaciones: [268, 135] }), simulacro_prueba({ id: 's3', tiempos_estaciones: [] })]) } }); // Uno completo, un bloque parcial y uno sin estaciones
        vi.mocked(cargar_simulacros_bd).mockImplementation(async () => [...nube_val]);
        vi.mocked(crear_simulacro_bd).mockImplementation(async (simulacro_val) => { nube_val.push(simulacro_val); return true; });

        expect(await sincronizar_hyrox()).toBe(true);

        expect(crear_simulacro_bd).toHaveBeenCalledTimes(2); // El que no tiene estaciones no se sube
        expect(crear_simulacro_bd).toHaveBeenCalledWith(expect.objectContaining({ tiempos_estaciones: [268, 135, 0, 0, 0, 0, 0, 0] })); // El bloque parcial sube con sus tramos sin hacer en 0
        expect(simulacros_guardados()).toHaveLength(2);
        expect(simulacros_guardados().every((simulacro_val) => es_uuid(simulacro_val.id))).toBe(true);

        vi.mocked(crear_simulacro_bd).mockClear();

        expect(await sincronizar_hyrox()).toBe(true); // Segunda entrada
        expect(crear_simulacro_bd).not.toHaveBeenCalled(); // Ya no se reimporta
    });

    it('reintenta la importación con los mismos ids si la subida falla', async () =>
    {
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba([simulacro_prueba({ id: 's1' })]) } }); // Simulacro antiguo
        vi.mocked(crear_simulacro_bd).mockResolvedValue(false); // Error de escritura

        expect(await sincronizar_hyrox()).toBe(false);
        const id_primero = simulacros_guardados()[0].id; // Id asignado en el primer intento

        expect(es_uuid(id_primero)).toBe(true); // El simulacro local se conserva
        expect(useNotificacion.getState().tipo).toBe('aviso');
        expect(almacen_val.has('virtus.hyrox.importado')).toBe(false);

        vi.mocked(crear_simulacro_bd).mockResolvedValue(true);
        vi.mocked(cargar_simulacros_bd).mockResolvedValueOnce([]).mockResolvedValue([simulacro_prueba({ id: id_primero })]);

        expect(await sincronizar_hyrox()).toBe(true);
        expect(crear_simulacro_bd).toHaveBeenLastCalledWith(expect.objectContaining({ id: id_primero }));
    });

    it('deja el store intacto si Supabase no responde al cargar', async () =>
    {
        const simulacro_local = simulacro_prueba(); // Simulacro ya cargado
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba([simulacro_local]) } });
        vi.mocked(cargar_simulacros_bd).mockResolvedValue(null); // Error de lectura

        expect(await sincronizar_hyrox()).toBe(false);
        expect(simulacros_guardados()).toEqual([simulacro_local]);
        expect(useNotificacion.getState().tipo).toBe('aviso');
    });

    it('no hace nada sin sesión de atleta', async () =>
    {
        useCuenta.setState({ correo_activo: null }); // Sin sesión

        expect(await sincronizar_hyrox()).toBe(false);
        expect(atleta_id_actual).not.toHaveBeenCalled();
    });

    it('carga los objetivos por categoría y conserva los que había si su lectura falla', async () =>
    {
        vi.mocked(cargar_metas_hyrox_bd).mockResolvedValue({ Open: 4200, Pro: 3900 }); // Objetivos en la nube

        expect(await sincronizar_hyrox()).toBe(true);
        expect((useCuenta.getState().usuarios[correo_val] as UsuarioAtleta).datos.metas_hyrox).toEqual({ Open: 4200, Pro: 3900 });

        vi.mocked(cargar_metas_hyrox_bd).mockResolvedValue(null); // Error de lectura

        expect(await sincronizar_hyrox()).toBe(true); // Los simulacros se cargan igual
        expect((useCuenta.getState().usuarios[correo_val] as UsuarioAtleta).datos.metas_hyrox).toEqual({ Open: 4200, Pro: 3900 });
    });

    it('sube los bloques rápidos que solo vivían en el navegador y trae los de la nube', async () =>
    {
        const nube_val: FilaBloque[] = []; // Lo que va quedando en la nube
        const fuerza_val: SesionHistorial = { fecha: '2026-11-02', tipo: 'Fuerza', titulo: 'Upper', duracion_min: 50, sensaciones: 8 }; // Otra sesión que no se toca
        const bloque_local: SesionHistorial = { fecha: '2026-11-05', tipo: 'HYROX', titulo: 'WOD parcial', duracion_min: 38, tiempo_seg: 2300, pulso: 160, sensaciones: 8 }; // Bloque de antes, sin id
        useCuenta.setState({ usuarios: { [correo_val]: { ...atleta_prueba(), datos: { ...datos_vacios(), historial: [fuerza_val, bloque_local] } } } });
        vi.mocked(guardar_bloque_bd).mockImplementation(async (fila_val) => { nube_val.push(fila_val); return true; });
        vi.mocked(cargar_bloques_bd).mockImplementation(async () => [...nube_val]);

        expect(await sincronizar_hyrox()).toBe(true);

        expect(guardar_bloque_bd).toHaveBeenCalledWith(expect.objectContaining({ atleta_id: uuid_atleta, fecha: '2026-11-05', titulo: 'WOD parcial', tiempo_seg: 2300, pulso_medio: 160 }));
        expect(historial_guardado()).toEqual([fuerza_val, expect.objectContaining({ tipo: 'HYROX', id_bloque: nube_val[0].id })]);
        expect(historial_guardado()[1].pendiente_nube).toBeFalsy(); // Ya no queda pendiente

        vi.mocked(guardar_bloque_bd).mockClear();

        expect(await sincronizar_hyrox()).toBe(true); // Segunda entrada
        expect(guardar_bloque_bd).not.toHaveBeenCalled(); // Ya no se vuelve a subir
        expect(historial_guardado()).toHaveLength(2);
    });

    it('conserva el bloque pendiente con el mismo id si la subida falla y lo sube después', async () =>
    {
        useCuenta.setState({ usuarios: { [correo_val]: { ...atleta_prueba(), datos: { ...datos_vacios(), historial: [{ fecha: '2026-11-05', tipo: 'HYROX', titulo: 'Estaciones', duracion_min: 40, tiempo_seg: 2400, sensaciones: 8 }] } } } });
        vi.mocked(guardar_bloque_bd).mockResolvedValue(false); // Sin conexión al subir

        expect(await sincronizar_hyrox()).toBe(true);
        const [pendiente_val] = historial_guardado(); // Bloque aún local

        expect(pendiente_val).toMatchObject({ pendiente_nube: true });
        expect(es_uuid(pendiente_val.id_bloque ?? '')).toBe(true);

        vi.mocked(guardar_bloque_bd).mockResolvedValue(true);

        expect(await sincronizar_hyrox()).toBe(true);
        expect(guardar_bloque_bd).toHaveBeenLastCalledWith(expect.objectContaining({ id: pendiente_val.id_bloque }));
    });

    it('quita del historial los bloques que ya no están en la nube', async () =>
    {
        const borrado_val: SesionHistorial = { fecha: '2026-11-05', tipo: 'HYROX', titulo: 'Estaciones', duracion_min: 40, tiempo_seg: 2400, sensaciones: 8, id_bloque: '77777777-7777-4777-8777-777777777777' }; // Ya subido y borrado desde otro dispositivo
        useCuenta.setState({ usuarios: { [correo_val]: { ...atleta_prueba(), datos: { ...datos_vacios(), historial: [borrado_val] } } } });

        expect(await sincronizar_hyrox()).toBe(true);
        expect(historial_guardado()).toEqual([]);
        expect(guardar_bloque_bd).not.toHaveBeenCalled();
    });
});