// IMPORTACIONES
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'; // Pruebas unitarias
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { useNotificacion } from '@/estado/useNotificacion'; // Avisos
import { guardar_preferencias_bd, marcar_avisos_bd, usuario_id_actual } from '@/servicios/coach_repositorio'; // Persistencia simulada
import { guardar_preferencias, lista_clientes, marcar_evento_visto, marcar_todo_visto } from './coach'; // Servicio a probar
import type { DatosAtleta, PreferenciasCoach, UsuarioAtleta, UsuarioCoach } from '@/tipos/dominio'; // Tipos de dominio

// SIMULACIÓN
// El servicio solo habla con el repositorio; Supabase no se toca en las pruebas
vi.mock('@/servicios/coach_repositorio', () => ({
    usuario_id_actual: vi.fn(),
    marcar_avisos_bd: vi.fn(),
    guardar_preferencias_bd: vi.fn(),
}));

// VARIABLES
const correo_coach = 'coach@test.virtus'; // Cuenta del coach
const uuid_coach = '99999999-9999-4999-8999-999999999999'; // Coach de Supabase
const uuid_atleta = '22222222-2222-4222-8222-222222222222'; // Atleta vinculado

// FUNCIONES
// Datos vacíos de un atleta
function datos_vacios(): DatosAtleta
{
    return { historial: [], carreras: [], simulacros: [], records: [], videos: [], pesos: [], fotos: [], mensajes: [], ultima_vez: {}, rutinas: [], plan_carreras: [], metas_carrera: [] };
}

// Atleta de prueba con los datos indicados
function atleta_prueba(cambios_val: Partial<UsuarioAtleta> = {}): UsuarioAtleta
{
    return { nombre: 'Ana Torres', correo: uuid_atleta, hash: null, foto: null, creado: '2026-01-01', rol: 'atleta', disciplina: 'Hipertrofia', nivel: 'Intermedio', objetivo: 'Volumen', rutina: 'plantilla', peso: 70, estatura: 170, datos: datos_vacios(), ...cambios_val };
}

// Coach de prueba
function coach_prueba(cambios_val: Partial<UsuarioCoach> = {}): UsuarioCoach
{
    return { nombre: 'Coach', correo: correo_coach, hash: null, foto: null, creado: '2026-01-01', rol: 'coach', especialidad: 'Fuerza', ...cambios_val };
}

// Preferencias de prueba
function preferencias_prueba(cambios_val: Partial<PreferenciasCoach> = {}): PreferenciasCoach
{
    return { videos: true, entrenos: true, alertas: true, fotos: true, inactividad: 5, ...cambios_val };
}

// Coach guardado en el store
function coach_guardado(): UsuarioCoach
{
    return useCuenta.getState().usuarios[correo_coach] as UsuarioCoach;
}

// COMPONENTE PRINCIPAL
describe('servicios/coach', () =>
{
    beforeEach(() =>
    {
        useCuenta.setState({ usuarios: { [correo_coach]: coach_prueba({ id: uuid_coach }) }, correo_activo: correo_coach, hidratado: true });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
        vi.mocked(usuario_id_actual).mockResolvedValue(uuid_coach);
        vi.mocked(marcar_avisos_bd).mockResolvedValue(true);
        vi.mocked(guardar_preferencias_bd).mockResolvedValue(true);
    });

    afterEach(() =>
    {
        useCuenta.setState({ usuarios: {}, correo_activo: null });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
        vi.clearAllMocks();
    });

    it('lista una sola vez al atleta que está en el store como copia local y como copia del coach', () =>
    {
        const local_val = atleta_prueba({ id: uuid_atleta, correo: 'ana@test.virtus', nombre: 'Ana Torres', cargado_coach: false }); // Cuenta de este navegador
        const cargada_val = atleta_prueba({ id: uuid_atleta, nombre: 'Ana Torres', cargado_coach: true }); // Copia del coach
        const otro_val = atleta_prueba({ id: '11111111-1111-4111-8111-111111111111', correo: 'bruno@test.virtus', nombre: 'Bruno Díaz', cargado_coach: true }); // Otro atleta del coach
        const ajeno_val = atleta_prueba({ id: '44444444-4444-4444-8444-444444444444', correo: 'carlos@test.virtus', nombre: 'Carlos Ruiz', cargado_coach: false }); // Cuenta local sin vínculo
        const usuarios_val: Record<string, UsuarioAtleta | UsuarioCoach> = { [correo_coach]: coach_guardado(), 'ana@test.virtus': local_val, [uuid_atleta]: cargada_val, 'bruno@test.virtus': otro_val, 'carlos@test.virtus': ajeno_val }; // Store completo

        const clientes_val = lista_clientes(usuarios_val, correo_coach); // Lista del coach

        expect(clientes_val).toHaveLength(2);
        expect(clientes_val.map((cliente_val) => cliente_val.nombre)).toEqual(['Ana Torres', 'Bruno Díaz']);
        expect(clientes_val[0]).toBe(cargada_val); // Gana la copia con datos de la nube
    });

    it('marca una notificación como leída en Supabase y en el dispositivo', async () =>
    {
        expect(await marcar_evento_visto('v:ana:1')).toBe(true);

        expect(marcar_avisos_bd).toHaveBeenCalledWith(uuid_coach, ['v:ana:1']);
        expect(coach_guardado().notificaciones_vistas).toEqual(['v:ana:1']);
    });

    it('marca todas las notificaciones sin repetir las que ya estaban leídas', async () =>
    {
        useCuenta.setState({ usuarios: { [correo_coach]: coach_prueba({ id: uuid_coach, notificaciones_vistas: ['v:ana:1'] }) } });

        expect(await marcar_todo_visto(['v:ana:1', 'h:ana:2026-10-01:Fuerza A'])).toBe(true);

        expect(marcar_avisos_bd).toHaveBeenCalledWith(uuid_coach, ['v:ana:1', 'h:ana:2026-10-01:Fuerza A']);
        expect(coach_guardado().notificaciones_vistas).toEqual(['v:ana:1', 'h:ana:2026-10-01:Fuerza A']);
    });

    it('busca el id del coach si aún no está en el dispositivo', async () =>
    {
        useCuenta.setState({ usuarios: { [correo_coach]: coach_prueba() } }); // Sin id

        expect(await marcar_evento_visto('i:ana:2026-10-15')).toBe(true);

        expect(usuario_id_actual).toHaveBeenCalled();
        expect(marcar_avisos_bd).toHaveBeenCalledWith(uuid_coach, ['i:ana:2026-10-15']);
        expect(coach_guardado().id).toBeUndefined(); // Solo cambia lo leído
    });

    it('no cambia el dispositivo si Supabase rechaza las notificaciones leídas', async () =>
    {
        vi.mocked(marcar_avisos_bd).mockResolvedValue(false); // Error de escritura

        expect(await marcar_evento_visto('v:ana:1')).toBe(false);
        expect(coach_guardado().notificaciones_vistas).toBeUndefined();
        expect(useNotificacion.getState().tipo).toBe('aviso');
    });

    it('guarda las preferencias en Supabase y luego en el dispositivo', async () =>
    {
        const preferencias_val = preferencias_prueba({ videos: false, inactividad: 12 }); // Cambios

        expect(await guardar_preferencias(preferencias_val)).toBe(true);

        expect(guardar_preferencias_bd).toHaveBeenCalledWith(uuid_coach, preferencias_val);
        expect(coach_guardado().preferencias).toEqual(preferencias_val);
        expect(useNotificacion.getState().mensaje).toBe('Ajustes guardados');
    });

    it('no guarda los ajustes si Supabase falla', async () =>
    {
        vi.mocked(guardar_preferencias_bd).mockResolvedValue(false); // Error de escritura

        expect(await guardar_preferencias(preferencias_prueba({ entrenos: false }))).toBe(false);
        expect(coach_guardado().preferencias).toBeUndefined();
        expect(useNotificacion.getState().tipo).toBe('aviso');
    });

    it('no hace nada sin sesión de coach', async () =>
    {
        useCuenta.setState({ correo_activo: null }); // Sin sesión

        expect(await guardar_preferencias(preferencias_prueba())).toBe(false);
        expect(await marcar_evento_visto('v:ana:1')).toBe(false);
        expect(marcar_avisos_bd).not.toHaveBeenCalled();
        expect(guardar_preferencias_bd).not.toHaveBeenCalled();
    });
});
