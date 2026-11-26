// IMPORTACIONES
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'; // Pruebas unitarias
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { useNotificacion } from '@/estado/useNotificacion'; // Avisos
import { cargar_atletas_bd, cargar_avisos_bd, cargar_carreras_bd, cargar_preferencias_bd, cargar_rutinas_bd, cargar_sesiones_bd, cargar_vinculos_bd, usuario_id_actual } from '@/servicios/coach_repositorio'; // Persistencia simulada
import { cargar_bloques_atletas_bd, cargar_simulacros_atletas_bd } from '@/servicios/hyrox_repositorio'; // Simulacros y bloques simulados
import { cargar_comunicacion_bd } from '@/servicios/mensajes_repositorio'; // Mensajes y notas simulados
import { cargar_revisiones_bd } from '@/servicios/revisiones_repositorio'; // Revisiones simuladas
import { cargar_fotos_bd } from '@/servicios/fotos_repositorio'; // Fotos simuladas
import { cargar_codigo_vinculo_bd, cargar_solicitudes_vinculo_bd } from '@/servicios/vinculos_repositorio'; // Vínculos simulados
import { sincronizar_coach } from './coach_sincronizacion'; // Servicio a probar
import type { DatosAtleta, UsuarioAtleta, UsuarioCoach } from '@/tipos/dominio'; // Tipos de dominio

// SIMULACIÓN
// La sincronización solo habla con el repositorio; Supabase no se toca en las pruebas
vi.mock('@/servicios/coach_repositorio', () => ({
    usuario_id_actual: vi.fn(),
    cargar_vinculos_bd: vi.fn(),
    cargar_atletas_bd: vi.fn(),
    cargar_sesiones_bd: vi.fn(),
    cargar_carreras_bd: vi.fn(),
    cargar_rutinas_bd: vi.fn(),
    cargar_preferencias_bd: vi.fn(),
    cargar_avisos_bd: vi.fn(),
}));

vi.mock('@/servicios/vinculos_repositorio', () => ({
    cargar_solicitudes_vinculo_bd: vi.fn(),
    cargar_codigo_vinculo_bd: vi.fn(),
}));

vi.mock('@/servicios/revisiones_repositorio', () => ({
    cargar_revisiones_bd: vi.fn(),
}));

vi.mock('@/servicios/hyrox_repositorio', () => ({
    cargar_simulacros_atletas_bd: vi.fn(),
    cargar_bloques_atletas_bd: vi.fn(),
}));

vi.mock('@/servicios/mensajes_repositorio', () => ({
    cargar_comunicacion_bd: vi.fn(),
}));

vi.mock('@/servicios/fotos_repositorio', () => ({
    cargar_fotos_bd: vi.fn(),
}));

// VARIABLES
const correo_coach = 'coach@test.virtus'; // Cuenta del coach
const uuid_coach = '99999999-9999-4999-8999-999999999999'; // Coach de Supabase
const uuid_atleta = '22222222-2222-4222-8222-222222222222'; // Atleta vinculado
const uuid_ajeno = '33333333-3333-4333-8333-333333333333'; // Atleta que dejó de estar vinculado

// FUNCIONES
// Datos vacíos de un atleta
function datos_vacios(): DatosAtleta
{
    return { historial: [], carreras: [], simulacros: [], records: [], videos: [], pesos: [], fotos: [], mensajes: [], ultima_vez: {}, rutinas: [], plan_carreras: [], metas_carrera: [] };
}

// Atleta de prueba con los datos indicados
function atleta_prueba(cambios_val: Partial<UsuarioAtleta> = {}, datos_val: Partial<DatosAtleta> = {}): UsuarioAtleta
{
    return { id: uuid_atleta, nombre: 'Ana Torres', correo: uuid_atleta, hash: null, foto: null, creado: '2026-01-01', rol: 'atleta', cargado_coach: true, disciplina: 'Hipertrofia', nivel: 'Intermedio', objetivo: 'Volumen', rutina: 'plantilla', peso: 70, estatura: 170, datos: { ...datos_vacios(), ...datos_val }, ...cambios_val };
}

// Coach de prueba
function coach_prueba(cambios_val: Partial<UsuarioCoach> = {}): UsuarioCoach
{
    return { nombre: 'Coach', correo: correo_coach, hash: null, foto: null, creado: '2026-01-01', rol: 'coach', especialidad: 'Fuerza', ...cambios_val };
}

// Atleta guardado en el store del coach
function atleta_guardado(): UsuarioAtleta
{
    return useCuenta.getState().usuarios[uuid_atleta] as UsuarioAtleta;
}

// COMPONENTE PRINCIPAL
describe('servicios/coach_sincronizacion', () =>
{
    beforeEach(() =>
    {
        useCuenta.setState({ usuarios: { [correo_coach]: coach_prueba() }, correo_activo: correo_coach, hidratado: true });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
        vi.mocked(usuario_id_actual).mockResolvedValue(uuid_coach);
        vi.mocked(cargar_vinculos_bd).mockResolvedValue([{ id: 'v1', atleta_id: uuid_atleta }]);
        vi.mocked(cargar_atletas_bd).mockResolvedValue([atleta_prueba()]);
        vi.mocked(cargar_sesiones_bd).mockResolvedValue(new Map());
        vi.mocked(cargar_carreras_bd).mockResolvedValue(new Map());
        vi.mocked(cargar_rutinas_bd).mockResolvedValue(new Map());
        vi.mocked(cargar_preferencias_bd).mockResolvedValue({ videos: true, entrenos: true, alertas: true, fotos: true, inactividad: 5 });
        vi.mocked(cargar_avisos_bd).mockResolvedValue([]);
        vi.mocked(cargar_solicitudes_vinculo_bd).mockResolvedValue([]);
        vi.mocked(cargar_codigo_vinculo_bd).mockResolvedValue('ABC123');
        vi.mocked(cargar_revisiones_bd).mockResolvedValue(new Map());
        vi.mocked(cargar_simulacros_atletas_bd).mockResolvedValue(new Map());
        vi.mocked(cargar_fotos_bd).mockResolvedValue(new Map());
        vi.mocked(cargar_comunicacion_bd).mockResolvedValue(null); // Sin lectura: se conserva lo local
        vi.mocked(cargar_bloques_atletas_bd).mockResolvedValue(new Map());
    });

    afterEach(() =>
    {
        useCuenta.setState({ usuarios: {}, correo_activo: null });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
        vi.clearAllMocks();
    });

    it('carga los atletas vinculados con su fuerza, running, rutinas y plan', async () =>
    {
        const sesion_val = { fecha: '2026-10-01', tipo: 'Fuerza' as const, titulo: 'Fuerza A', duracion_min: 50, sensaciones: 8, series: 3, ejercicios: [{ nombre: 'Sentadilla', series_hechas: 3, reps: 5, peso: 100, peso_asignado: 100, reps_objetivo: '5', series: [{ peso_asignado: 100, peso: 100, reps: 5 }] }] }; // Sesión de la nube
        const carrera_val = { id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', fecha: '2026-10-10', km: 8, tiempo_seg: 2400, pulso: 150, titulo: 'Rodaje', tipo: 'Rodaje' as const, calorias: 576, calorias_auto: true, notas: '', sensaciones: 8 }; // Carrera de la nube
        const video_val = { id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', fecha: '2026-10-11', ejercicio: 'Rodaje', peso: 0, reps: 0, estado: 'Pendiente' as const, calificacion: 0, comentarios: [], imagen: null, visto: false, ruta: `${uuid_atleta}/video.mp4`, escenario: 'Running' as const, carrera_id: carrera_val.id }; // Revisión de la nube
        const rutina_val = { id: 'rrrrrrrr-rrrr-4rrr-8rrr-rrrrrrrrrrrr', nombre: 'Upper A', tipo: 'Upper Body' as const, ejercicios: [] }; // Split de la nube
        const plan_val = [rutina_val.id, null, null, null, null, null, null]; // Plan semanal
        vi.mocked(cargar_sesiones_bd).mockResolvedValue(new Map([[uuid_atleta, [sesion_val]]]));
        vi.mocked(cargar_carreras_bd).mockResolvedValue(new Map([[uuid_atleta, [carrera_val]]]));
        vi.mocked(cargar_rutinas_bd).mockResolvedValue(new Map([[uuid_atleta, { rutinas: [rutina_val], plan: plan_val }]]));
        vi.mocked(cargar_revisiones_bd).mockResolvedValue(new Map([[uuid_atleta, [video_val]]]));
        vi.mocked(cargar_preferencias_bd).mockResolvedValue({ videos: false, entrenos: true, alertas: false, fotos: false, inactividad: 9 });
        vi.mocked(cargar_avisos_bd).mockResolvedValue(['v:ana:1']);

        expect(await sincronizar_coach()).toBe(true);
        const atleta_val = atleta_guardado(); // Atleta nuevo
        const coach_val = useCuenta.getState().usuarios[correo_coach] as UsuarioCoach; // Coach actualizado

        expect(atleta_val.cargado_coach).toBe(true);
        expect(atleta_val.datos.carreras).toEqual([carrera_val]);
        expect(atleta_val.datos.videos).toEqual([video_val]);
        expect(atleta_val.datos.rutinas).toEqual([rutina_val]);
        expect(atleta_val.datos.plan_semanal).toEqual(plan_val);
        expect(atleta_val.datos.historial.map((item_val) => item_val.tipo)).toEqual(['Fuerza', 'Running']);
        expect(atleta_val.datos.records).toEqual([expect.objectContaining({ nombre: 'Sentadilla', valor: 100, reps: 5 })]);
        expect(atleta_val.datos.ultima_vez['Sentadilla']).toEqual({ series: 3, reps: 5, peso: 100, fecha: '2026-10-01' });
        expect(coach_val.id).toBe(uuid_coach);
        expect(coach_val.preferencias).toEqual({ videos: false, entrenos: true, alertas: false, fotos: false, inactividad: 9 });
        expect(coach_val.notificaciones_vistas).toEqual(['v:ana:1']);
        expect(coach_val.codigo_vinculo).toBe('ABC123');
        expect(coach_val.solicitudes_vinculo).toEqual([]);
    });

    it('quita los atletas de ejemplo y los que ya no están vinculados', async () =>
    {
        const sobrante_val = atleta_prueba({ id: uuid_ajeno, correo: uuid_ajeno, cargado_coach: true, nombre: 'Viejo' }); // Cargado antes y ya sin vínculo
        const demo_val = atleta_prueba({ id: undefined, correo: 'demo@virtus.app', demo: true, nombre: 'Demo' }); // Atleta de ejemplo
        useCuenta.setState({ usuarios: { [correo_coach]: coach_prueba(), [uuid_ajeno]: sobrante_val, 'demo@virtus.app': demo_val, [uuid_atleta]: atleta_prueba({ id: uuid_atleta, cargado_coach: true }) } });

        expect(await sincronizar_coach()).toBe(true);
        const usuarios_val = useCuenta.getState().usuarios; // Store final

        expect(usuarios_val['demo@virtus.app']).toBeUndefined();
        expect(usuarios_val[uuid_ajeno]).toBeUndefined();
        expect(usuarios_val[correo_coach]).toBeDefined();
        expect(usuarios_val[uuid_atleta]).toBeDefined();
    });

    it('conserva lo que solo vive en este navegador y quita el plan que ya no existe', async () =>
    {
        const nota_val = { id: 'n1', fecha: '2026-10-02', coach: 'Coach', ejercicio: null, texto: 'Baja el peso' }; // Nota local
        const video_val = { id: 'v1', fecha: '2026-10-03', ejercicio: 'Sentadilla', peso: 100, reps: 5, estado: 'Pendiente' as const, calificacion: 0, comentarios: [], imagen: null, visto: false }; // Video local
        const local_val = atleta_prueba({ id: uuid_atleta, cargado_coach: true }, { videos: [video_val], notas_coach: [nota_val], mensajes: [{ id: 'm1', fecha: '2026-10-03', de: 'Coach', texto: 'Bien', visto: false }], plan_semanal: ['rrrrrrrr-rrrr-4rrr-8rrr-rrrrrrrrrrrr'] }); // Copia anterior
        useCuenta.setState({ usuarios: { [correo_coach]: coach_prueba(), [uuid_atleta]: local_val } });
        vi.mocked(cargar_revisiones_bd).mockResolvedValue(null); // Sin lectura de la nube: se conserva lo local

        expect(await sincronizar_coach()).toBe(true);
        const datos_val = atleta_guardado().datos; // Datos nuevos

        expect(datos_val.videos).toEqual([video_val]);
        expect(datos_val.notas_coach).toEqual([nota_val]);
        expect(datos_val.mensajes).toHaveLength(1);
        expect(datos_val.plan_semanal).toBeUndefined();
    });

    // Lo que escribe el coach vive en Supabase: así lo ve el atleta en cualquier dispositivo
    it('trae de la nube los mensajes y notas del coach y reemplaza las copias locales', async () =>
    {
        const nota_nube = { id: 'nnnnnnnn-nnnn-4nnn-8nnn-nnnnnnnnnnnn', fecha: '2026-10-05', coach: 'Coach', ejercicio: 'Sentadilla', texto: 'Rodillas fuera' }; // Nota guardada en Supabase
        const mensaje_nube = { id: 'mmmmmmmm-mmmm-4mmm-8mmm-mmmmmmmmmmmm', fecha: '2026-10-05', de: 'Coach', texto: 'Buen trabajo', visto: true }; // Mensaje guardado en Supabase
        const local_val = atleta_prueba({ id: uuid_atleta, cargado_coach: true }, { notas_coach: [{ id: 'n-local', fecha: '2026-10-01', coach: 'Coach', ejercicio: null, texto: 'Solo aquí' }], mensajes: [] }); // Copia anterior
        useCuenta.setState({ usuarios: { [correo_coach]: coach_prueba(), [uuid_atleta]: local_val } });
        vi.mocked(cargar_comunicacion_bd).mockResolvedValue({ mensajes: new Map([[uuid_atleta, [mensaje_nube]]]), notas: new Map([[uuid_atleta, [nota_nube]]]) });

        expect(await sincronizar_coach()).toBe(true);
        const datos_val = atleta_guardado().datos; // Datos nuevos

        expect(datos_val.notas_coach).toEqual([nota_nube]);
        expect(datos_val.mensajes).toEqual([mensaje_nube]);
        expect(cargar_comunicacion_bd).toHaveBeenCalledWith([{ id: 'v1', atleta_id: uuid_atleta }]);
    });

    it('deja el store intacto si Supabase no responde', async () =>
    {
        const local_val = atleta_prueba(); // Atleta ya cargado
        useCuenta.setState({ usuarios: { [correo_coach]: coach_prueba(), [uuid_atleta]: local_val } });
        vi.mocked(cargar_vinculos_bd).mockResolvedValue(null); // Error de lectura

        expect(await sincronizar_coach()).toBe(false);
        expect(useCuenta.getState().usuarios[uuid_atleta]).toEqual(local_val);
        expect(useNotificacion.getState().tipo).toBe('aviso');

        vi.mocked(cargar_vinculos_bd).mockResolvedValue([{ id: 'v1', atleta_id: uuid_atleta }]);
        vi.mocked(cargar_atletas_bd).mockResolvedValue(null); // Error en los perfiles

        expect(await sincronizar_coach()).toBe(false);
        expect(useCuenta.getState().usuarios[uuid_atleta]).toEqual(local_val);
    });

    it('no hace nada sin sesión de coach', async () =>
    {
        useCuenta.setState({ correo_activo: null }); // Sin sesión

        expect(await sincronizar_coach()).toBe(false);
        expect(usuario_id_actual).not.toHaveBeenCalled();

        useCuenta.setState({ usuarios: { 'atleta@test.virtus': atleta_prueba({ correo: 'atleta@test.virtus' }) }, correo_activo: 'atleta@test.virtus' }); // Sesión de atleta

        expect(await sincronizar_coach()).toBe(false);
        expect(cargar_vinculos_bd).not.toHaveBeenCalled();
    });

    it('trae los simulacros HYROX de la nube y conserva los que había si la lectura falla', async () =>
    {
        const simulacro_nube = { id: '55555555-5555-4555-8555-555555555555', fecha: '2026-11-01', categoria: 'Open' as const, tiempos_estaciones: [268, 135, 142, 225, 275, 88, 192, 290], splits_carrera: [248, 252, 255, 260, 256, 254, 258, 262], tiempos_roxzone: [32, 28, 35, 30, 34, 29, 31, 33], notas: '' }; // Simulacro de la nube
        const simulacro_viejo = { ...simulacro_nube, id: 's-viejo', fecha: '2026-09-01' }; // Copia vieja de este navegador
        useCuenta.setState({ usuarios: { [correo_coach]: coach_prueba(), [uuid_atleta]: atleta_prueba({}, { simulacros: [simulacro_viejo] }) } });
        vi.mocked(cargar_simulacros_atletas_bd).mockResolvedValue(new Map([[uuid_atleta, [simulacro_nube]]]));

        expect(await sincronizar_coach()).toBe(true);
        expect(cargar_simulacros_atletas_bd).toHaveBeenCalledWith([uuid_atleta]);
        expect(atleta_guardado().datos.simulacros).toEqual([simulacro_nube]); // La nube reemplaza la copia vieja

        vi.mocked(cargar_simulacros_atletas_bd).mockResolvedValue(null); // Error de lectura

        expect(await sincronizar_coach()).toBe(true); // El resto de la ficha se carga igual
        expect(atleta_guardado().datos.simulacros).toEqual([simulacro_nube]);
    });

    it('trae las fotos de avance de la nube y conserva las que había si la lectura falla', async () =>
    {
        const foto_nube = { id: '66666666-6666-4666-8666-666666666666', fecha: '2026-11-02', angulo: 'Perfil izquierdo' as const, ruta: `${uuid_atleta}/66666666-6666-4666-8666-666666666666.jpg` }; // Foto en Storage
        useCuenta.setState({ usuarios: { [correo_coach]: coach_prueba(), [uuid_atleta]: atleta_prueba({}, { fotos: [{ id: 'p1', fecha: '2026-08-01', angulo: 'Frontal', src: '/vieja.png' }] }) } });
        vi.mocked(cargar_fotos_bd).mockResolvedValue(new Map([[uuid_atleta, [foto_nube]]]));

        expect(await sincronizar_coach()).toBe(true);
        expect(cargar_fotos_bd).toHaveBeenCalledWith([uuid_atleta]);
        expect(atleta_guardado().datos.fotos).toEqual([foto_nube]); // La nube reemplaza la copia vieja

        vi.mocked(cargar_fotos_bd).mockResolvedValue(null); // Error de lectura

        expect(await sincronizar_coach()).toBe(true);
        expect(atleta_guardado().datos.fotos).toEqual([foto_nube]);
    });

    it('trae los bloques HYROX rápidos al historial y conserva los que había si la lectura falla', async () =>
    {
        const bloque_nube = { id: '66666666-6666-4666-8666-666666666666', atleta_id: uuid_atleta, fecha: '2026-11-10', titulo: 'Estaciones', tiempo_seg: 2300, pulso_medio: 162, sensaciones: 8 }; // Bloque de la nube
        vi.mocked(cargar_bloques_atletas_bd).mockResolvedValue(new Map([[uuid_atleta, [bloque_nube]]]));

        expect(await sincronizar_coach()).toBe(true);
        expect(cargar_bloques_atletas_bd).toHaveBeenCalledWith([uuid_atleta]);
        expect(atleta_guardado().datos.historial).toEqual([expect.objectContaining({ tipo: 'HYROX', titulo: 'Estaciones', tiempo_seg: 2300, pulso: 162, duracion_min: 38, id_bloque: bloque_nube.id })]);

        vi.mocked(cargar_bloques_atletas_bd).mockResolvedValue(null); // Error de lectura

        expect(await sincronizar_coach()).toBe(true);
        expect(atleta_guardado().datos.historial).toEqual([expect.objectContaining({ id_bloque: bloque_nube.id })]);
    });
});