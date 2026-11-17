// IMPORTACIONES
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'; // Pruebas unitarias
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { useNotificacion } from '@/estado/useNotificacion'; // Avisos
import { atleta_id_actual, cargar_carreras_bd, cargar_metas_bd, cargar_programadas_bd, guardar_carrera_bd, guardar_meta_bd, guardar_programada_bd } from '@/servicios/running_repositorio'; // Persistencia simulada
import { sincronizar_running } from './running_sincronizacion'; // Servicio a probar
import { es_uuid } from '@/lib/numeros'; // Forma de los ids
import type { Carrera, CarreraProgramada, DatosAtleta, MetaCarrera, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// SIMULACIÓN
// La sincronización solo habla con el repositorio; Supabase no se toca en las pruebas
vi.mock('@/servicios/running_repositorio', () => ({
    atleta_id_actual: vi.fn(),
    cargar_carreras_bd: vi.fn(),
    cargar_programadas_bd: vi.fn(),
    cargar_metas_bd: vi.fn(),
    guardar_carrera_bd: vi.fn(),
    guardar_programada_bd: vi.fn(),
    guardar_meta_bd: vi.fn(),
}));

// VARIABLES
const correo_val = 'atleta@test.virtus'; // Cuenta de prueba
const uuid_atleta = '22222222-2222-4222-8222-222222222222'; // Atleta de Supabase
const uuid_carrera = '11111111-1111-4111-8111-111111111111'; // Carrera de Supabase
const uuid_programada = '33333333-3333-4333-8333-333333333333'; // Programada de Supabase
const uuid_meta = '44444444-4444-4444-8444-444444444444'; // Meta de Supabase
const almacen_val = new Map<string, string>(); // localStorage simulado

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

// Carrera de prueba
function carrera_prueba(datos_val: Partial<Carrera> = {}): Carrera
{
    return { id: uuid_carrera, fecha: '2026-10-15', km: 8, tiempo_seg: 2400, pulso: 150, titulo: 'Rodaje', tipo: 'Rodaje', calorias: 576, calorias_auto: true, notas: '', sensaciones: 8, ...datos_val };
}

// Carrera programada de prueba
function programada_prueba(datos_val: Partial<CarreraProgramada> = {}): CarreraProgramada
{
    return { id: uuid_programada, fecha: '2026-10-25', tipo: 'Tirada larga', titulo: 'Larga', km: 15, notas: '', ...datos_val };
}

// Meta de prueba
function meta_prueba(datos_val: Partial<MetaCarrera> = {}): MetaCarrera
{
    return { id: uuid_meta, clase: 'km', periodo: 'semana', objetivo: 25, ...datos_val };
}

// Atleta guardado en el store
function atleta_guardado(): UsuarioAtleta
{
    return useCuenta.getState().usuarios[correo_val] as UsuarioAtleta;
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
describe('servicios/running_sincronizacion', () =>
{
    beforeEach(() =>
    {
        almacen_val.clear();
        vi.stubGlobal('window', { localStorage: almacenamiento_simulado() });
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba() }, correo_activo: correo_val, hidratado: true });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
        vi.mocked(atleta_id_actual).mockResolvedValue(uuid_atleta);
        vi.mocked(cargar_carreras_bd).mockResolvedValue([]);
        vi.mocked(cargar_programadas_bd).mockResolvedValue([]);
        vi.mocked(cargar_metas_bd).mockResolvedValue([]);
        vi.mocked(guardar_carrera_bd).mockResolvedValue(true);
        vi.mocked(guardar_programada_bd).mockResolvedValue(true);
        vi.mocked(guardar_meta_bd).mockResolvedValue(true);
    });

    afterEach(() =>
    {
        useCuenta.setState({ usuarios: {}, correo_activo: null });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
        vi.clearAllMocks();
        vi.unstubAllGlobals();
    });

    it('carga las carreras, el calendario y las metas de Supabase y reconstruye el historial', async () =>
    {
        const carrera_val = carrera_prueba(); // Carrera en la nube
        const programada_val = programada_prueba(); // Programada en la nube
        const meta_val = meta_prueba(); // Meta en la nube
        vi.mocked(cargar_carreras_bd).mockResolvedValue([carrera_val]);
        vi.mocked(cargar_programadas_bd).mockResolvedValue([programada_val]);
        vi.mocked(cargar_metas_bd).mockResolvedValue([meta_val]);

        expect(await sincronizar_running()).toBe(true);
        const atleta_val = atleta_guardado(); // Estado nuevo

        expect(atleta_val.datos.carreras).toEqual([carrera_val]);
        expect(atleta_val.datos.plan_carreras).toEqual([programada_val]);
        expect(atleta_val.datos.metas_carrera).toEqual([meta_val]);
        expect(atleta_val.datos.historial).toHaveLength(1);
        expect(atleta_val.datos.historial[0]).toMatchObject({ tipo: 'Running', id_carrera: uuid_carrera, km: 8, tiempo_seg: 2400 });
        expect(guardar_carrera_bd).not.toHaveBeenCalled(); // No había nada local que subir
        expect(almacen_val.get('virtus.running.importado')).toContain(correo_val);
    });

    it('sube una sola vez los datos locales antiguos y los convierte en UUID', async () =>
    {
        const carrera_local = carrera_prueba({ id: 'r1' }); // Carrera antigua
        const programada_local = programada_prueba({ id: 'p1' }); // Programada antigua
        const meta_local = meta_prueba({ id: 'g1' }); // Meta antigua
        const carreras_val: Carrera[] = []; // Lo que va quedando en la nube
        const programadas_val: CarreraProgramada[] = [];
        const metas_val: MetaCarrera[] = [];
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba({ carreras: [carrera_local], plan_carreras: [programada_local], metas_carrera: [meta_local] }) } });

        vi.mocked(cargar_carreras_bd).mockImplementation(async () => carreras_val);
        vi.mocked(cargar_programadas_bd).mockImplementation(async () => programadas_val);
        vi.mocked(cargar_metas_bd).mockImplementation(async () => metas_val);
        vi.mocked(guardar_carrera_bd).mockImplementation(async (fila_val) => { carreras_val.push(fila_val); return true; });
        vi.mocked(guardar_programada_bd).mockImplementation(async (fila_val) => { programadas_val.push(fila_val); return true; });
        vi.mocked(guardar_meta_bd).mockImplementation(async (fila_val) => { metas_val.push(fila_val); return true; });

        expect(await sincronizar_running()).toBe(true);
        const guardada_val = atleta_guardado().datos.carreras[0]; // Carrera en el store

        expect(es_uuid(guardada_val.id)).toBe(true);
        expect(guardar_carrera_bd).toHaveBeenCalledWith(expect.objectContaining({ id: guardada_val.id }), uuid_atleta);
        expect(atleta_guardado().datos.historial[0].id_carrera).toBe(guardada_val.id);
        expect(es_uuid(atleta_guardado().datos.plan_carreras[0].id)).toBe(true);
        expect(es_uuid(atleta_guardado().datos.metas_carrera[0].id)).toBe(true);

        vi.mocked(guardar_carrera_bd).mockClear();
        vi.mocked(guardar_programada_bd).mockClear();
        vi.mocked(guardar_meta_bd).mockClear();

        expect(await sincronizar_running()).toBe(true); // Segunda entrada
        expect(guardar_carrera_bd).not.toHaveBeenCalled(); // Ya no se reimporta
        expect(guardar_programada_bd).not.toHaveBeenCalled();
        expect(guardar_meta_bd).not.toHaveBeenCalled();
    });

    it('no duplica metas equivalentes que ya están en Supabase', async () =>
    {
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba({ metas_carrera: [meta_prueba({ id: 'g1', objetivo: 30 })] }) } }); // Meta local
        vi.mocked(cargar_metas_bd).mockResolvedValue([meta_prueba({ id: uuid_meta, objetivo: 25 })]); // Misma meta en la nube

        expect(await sincronizar_running()).toBe(true);

        expect(guardar_meta_bd).not.toHaveBeenCalled();
        expect(atleta_guardado().datos.metas_carrera).toEqual([meta_prueba({ id: uuid_meta, objetivo: 25 })]);
    });

    it('deja el store intacto si Supabase no responde al cargar', async () =>
    {
        const carrera_local = carrera_prueba({ id: uuid_carrera }); // Carrera ya cargada
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba({ carreras: [carrera_local] }) } });
        vi.mocked(cargar_carreras_bd).mockResolvedValue(null); // Error de lectura

        expect(await sincronizar_running()).toBe(false);
        expect(atleta_guardado().datos.carreras).toEqual([carrera_local]);
        expect(useNotificacion.getState().tipo).toBe('aviso');
    });

    // Ana cierra sesión y entra Beto en la misma pestaña antes de que termine la carga de Ana
    it('si cambia la cuenta a mitad de la carga, no escribe en ninguna de las dos', async () =>
    {
        const correo_beto = 'beto@test.virtus'; // Segunda cuenta en el navegador
        const carrera_beto = carrera_prueba({ id: '55555555-5555-4555-8555-555555555555', titulo: 'De Beto' }); // Dato local de Beto
        let terminar_lectura: (carreras_val: Carrera[]) => void = () => undefined; // Libera la lectura lenta de Ana
        useCuenta.setState({ usuarios: { [correo_val]: atleta_prueba(), [correo_beto]: { ...atleta_prueba({ carreras: [carrera_beto] }), correo: correo_beto } } });
        vi.mocked(cargar_carreras_bd).mockImplementationOnce(() => new Promise((resolver_val) =>
        {
            terminar_lectura = resolver_val;
        }));

        almacen_val.set('virtus.running.importado', JSON.stringify({ [correo_val]: true })); // Ana ya subió lo local antes

        const carga_ana = sincronizar_running(); // Empieza con la sesión de Ana

        await vi.waitFor(() => expect(cargar_carreras_bd).toHaveBeenCalled());
        useCuenta.setState({ correo_activo: correo_beto });
        terminar_lectura([]); // Con la sesión de Beto la RLS ya no devuelve las carreras de Ana

        expect(await carga_ana).toBe(false);
        expect(atleta_guardado().datos.carreras).toEqual([]);
        expect((useCuenta.getState().usuarios[correo_beto] as UsuarioAtleta).datos.carreras).toEqual([carrera_beto]);
    });

    it('no hace nada sin sesión de atleta', async () =>
    {
        useCuenta.setState({ correo_activo: null }); // Sin sesión

        expect(await sincronizar_running()).toBe(false);
        expect(atleta_id_actual).not.toHaveBeenCalled();
    });
});
