// IMPORTACIONES
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'; // Pruebas unitarias
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { useNotificacion } from '@/estado/useNotificacion'; // Avisos
import { guardar_preferencias_bd, marcar_avisos_bd, usuario_id_actual } from '@/servicios/coach_repositorio'; // Persistencia simulada
import { borrar_nota_bd, enviar_mensaje_bd, guardar_nota_bd, vinculo_activo_bd } from '@/servicios/mensajes_repositorio'; // Mensajes y notas simulados
import { cumplimiento_atleta, eliminar_nota_coach, enviar_mensaje, eventos_coach, guardar_nota_coach, guardar_preferencias, lista_clientes, marcar_evento_visto, marcar_todo_visto, resumen_cartera } from './coach'; // Servicio a probar
import type { DatosAtleta, PreferenciasCoach, SesionHistorial, Simulacro, UsuarioAtleta, UsuarioCoach } from '@/tipos/dominio'; // Tipos de dominio

// SIMULACIÓN
// El servicio solo habla con el repositorio; Supabase no se toca en las pruebas
vi.mock('@/servicios/coach_repositorio', () => ({
    usuario_id_actual: vi.fn(),
    marcar_avisos_bd: vi.fn(),
    guardar_preferencias_bd: vi.fn(),
}));

vi.mock('@/servicios/mensajes_repositorio', () => ({
    vinculo_activo_bd: vi.fn(),
    enviar_mensaje_bd: vi.fn(),
    guardar_nota_bd: vi.fn(),
    borrar_nota_bd: vi.fn(),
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

// Atleta guardado en el store
function atleta_guardado()
{
    return useCuenta.getState().usuarios[uuid_atleta] as UsuarioAtleta;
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

    describe('mensajes y notas al atleta', () =>
    {
        const id_mensaje = 'mmmmmmmm-mmmm-4mmm-8mmm-mmmmmmmmmmmm'; // Mensaje creado en Supabase
        const id_nota = '12345678-1234-4123-8123-123456789abc'; // Nota creada en Supabase

        beforeEach(() =>
        {
            useCuenta.setState({ usuarios: { [correo_coach]: coach_prueba(), [uuid_atleta]: atleta_prueba({ id: uuid_atleta, correo: uuid_atleta }) }, correo_activo: correo_coach });
            vi.mocked(vinculo_activo_bd).mockResolvedValue({ id: 'v1', coach_id: uuid_coach });
            vi.mocked(enviar_mensaje_bd).mockResolvedValue({ id: id_mensaje, creado_en: '2026-10-05T12:00:00Z' });
            vi.mocked(guardar_nota_bd).mockResolvedValue({ id: id_nota, creado_en: '2026-10-05T12:00:00Z' });
            vi.mocked(borrar_nota_bd).mockResolvedValue(true);
        });

        // Lo guardado en Supabase es lo que ve el atleta en su propio dispositivo
        it('guarda el mensaje en Supabase con el vínculo activo y lo muestra con el id de la nube', async () =>
        {
            expect(await enviar_mensaje(atleta_guardado(), 'Coach', 'Buen trabajo')).toBe(true);
            expect(enviar_mensaje_bd).toHaveBeenCalledWith('v1', uuid_coach, 'Buen trabajo');
            expect(atleta_guardado().datos.mensajes).toEqual([{ id: id_mensaje, fecha: '2026-10-05', de: 'Coach', texto: 'Buen trabajo', visto: false }]);
        });

        it('sin vínculo activo no envía y avisa', async () =>
        {
            vi.mocked(vinculo_activo_bd).mockResolvedValue(null);

            expect(await enviar_mensaje(atleta_guardado(), 'Coach', 'Hola')).toBe(false);
            expect(enviar_mensaje_bd).not.toHaveBeenCalled();
            expect(useNotificacion.getState().tipo).toBe('aviso');
        });

        it('si Supabase no guarda el mensaje, no lo muestra como enviado', async () =>
        {
            vi.mocked(enviar_mensaje_bd).mockResolvedValue(null);

            expect(await enviar_mensaje(atleta_guardado(), 'Coach', 'Hola')).toBe(false);
            expect(atleta_guardado().datos.mensajes).toEqual([]);
        });

        it('guarda y borra notas en Supabase', async () =>
        {
            expect(await guardar_nota_coach(atleta_guardado(), 'Coach', 'Sentadilla', 'Rodillas fuera')).toBe(true);
            expect(guardar_nota_bd).toHaveBeenCalledWith({ vinculo_id: 'v1', atleta_id: uuid_atleta, coach_id: uuid_coach, ejercicio: 'Sentadilla', texto: 'Rodillas fuera' });
            expect(atleta_guardado().datos.notas_coach).toHaveLength(1);

            expect(await eliminar_nota_coach(uuid_atleta, id_nota)).toBe(true);
            expect(borrar_nota_bd).toHaveBeenCalledWith(id_nota);
            expect(atleta_guardado().datos.notas_coach).toEqual([]);
        });

        // Notas de antes de la nube: su id no es UUID y no existen en Supabase
        it('borra solo en el navegador las notas viejas que nunca subieron', async () =>
        {
            useCuenta.setState({ usuarios: { ...useCuenta.getState().usuarios, [uuid_atleta]: atleta_prueba({ id: uuid_atleta, correo: uuid_atleta, datos: { ...datos_vacios(), notas_coach: [{ id: 'n123', fecha: '2026-10-01', coach: 'Coach', ejercicio: null, texto: 'Vieja' }] } }) } });

            expect(await eliminar_nota_coach(uuid_atleta, 'n123')).toBe(true);
            expect(borrar_nota_bd).not.toHaveBeenCalled();
            expect(atleta_guardado().datos.notas_coach).toEqual([]);
        });

        it('si Supabase no borra la nota, se queda en pantalla', async () =>
        {
            await guardar_nota_coach(atleta_guardado(), 'Coach', null, 'General');
            vi.mocked(borrar_nota_bd).mockResolvedValue(false);

            expect(await eliminar_nota_coach(uuid_atleta, id_nota)).toBe(false);
            expect(atleta_guardado().datos.notas_coach).toHaveLength(1);
        });
    });

    it('la inactividad de un atleta de Running abre su pestaña de Running', () =>
    {
        const hoy_val = new Date(2026, 10, 16); // Lunes 16 de noviembre
        const atleta_val = atleta_prueba({ disciplina: 'Running' }); // Sin actividad registrada
        const evento_val = eventos_coach([atleta_val], preferencias_prueba({ videos: false, entrenos: false, fotos: false }), hoy_val).find((item_val) => item_val.id === `i:${uuid_atleta}:2026-11-16`); // Aviso de inactividad

        expect(evento_val?.href).toBe(`/coach/atletas/${uuid_atleta}?pestana=running`); // Su ficha no tiene "Rutina y Pesos"
    });

    it('avisa al coach del simulacro de la semana, sus estaciones lentas y su Roxzone lenta', () =>
    {
        const hoy_val = new Date(2026, 10, 16); // Lunes 16 de noviembre
        const base_val: Simulacro = { id: 's1', fecha: '2026-10-20', categoria: 'Open', tiempos_estaciones: [268, 135, 142, 225, 275, 88, 192, 290], splits_carrera: [248, 252, 255, 260, 256, 254, 258, 262], tiempos_roxzone: [30, 28, 30, 30, 30, 29, 31, 30], notas: '' }; // Mejor marca previa
        const nuevo_val: Simulacro = { ...base_val, id: 's2', fecha: '2026-11-14', tiempos_estaciones: [300, 135, 142, 225, 280, 88, 192, 290], tiempos_roxzone: [40, 38, 36, 40, 39, 37, 41, 40] }; // SkiErg +32 s; Remo +5 s no alcanza
        const atleta_val = atleta_prueba({ disciplina: 'HYROX', datos: { ...datos_vacios(), simulacros: [base_val, nuevo_val] } }); // Atleta HYROX
        const eventos_val = eventos_coach([atleta_val], preferencias_prueba(), hoy_val); // Avisos

        expect(eventos_val.map((evento_val) => evento_val.id)).toEqual(expect.arrayContaining([`s:${uuid_atleta}:s2`, `a:${uuid_atleta}:s2:1`, `a:${uuid_atleta}:s2:roxzone`]));
        expect(eventos_val.find((evento_val) => evento_val.id === `s:${uuid_atleta}:s2`)).toMatchObject({ tipo: 'entreno', texto: 'Ana registró un simulacro Open', href: `/coach/atletas/${uuid_atleta}?pestana=hyrox` });
        expect(eventos_val.find((evento_val) => evento_val.id === `a:${uuid_atleta}:s2:1`)?.detalle).toBe('5:00 vs. 4:28 (+0:32)');
        expect(eventos_val.some((evento_val) => evento_val.id === `a:${uuid_atleta}:s2:5`)).toBe(false); // Remo solo 5 s más lento
        expect(eventos_val.some((evento_val) => evento_val.texto.includes('días sin registrar'))).toBe(false); // Los simulacros cuentan como actividad
    });

    it('avisa del bloque rápido y del bloque parcial, y respeta las preferencias', () =>
    {
        const hoy_val = new Date(2026, 10, 16); // Lunes 16 de noviembre
        const parcial_val: Simulacro = { id: 'p1', fecha: '2026-11-15', categoria: 'Pro', tiempos_estaciones: [268, 0, 142, 0, 0, 0, 0, 0], splits_carrera: [0, 0, 0, 0, 0, 0, 0, 0], tiempos_roxzone: [0, 0, 0, 0, 0, 0, 0, 0], notas: '' }; // Bloque parcial
        const bloque_val: SesionHistorial = { fecha: '2026-11-13', tipo: 'HYROX', titulo: 'WOD parcial', duracion_min: 38, tiempo_seg: 2300, pulso: 162, sensaciones: 8, id_bloque: 'b1' }; // Bloque rápido de Hoy
        const atleta_val = atleta_prueba({ disciplina: 'HYROX', datos: { ...datos_vacios(), simulacros: [parcial_val], historial: [bloque_val] } }); // Atleta HYROX

        const eventos_val = eventos_coach([atleta_val], preferencias_prueba(), hoy_val); // Avisos

        expect(eventos_val.find((evento_val) => evento_val.id === `s:${uuid_atleta}:p1`)).toMatchObject({ texto: 'Ana registró un bloque parcial Pro', detalle: '2/8 estaciones · 6:50' });
        expect(eventos_val.find((evento_val) => evento_val.id === `b:${uuid_atleta}:b1`)).toMatchObject({ texto: 'Ana registró WOD parcial', detalle: '38:20 · 162 lpm' });
        expect(eventos_coach([atleta_val], preferencias_prueba({ entrenos: false, alertas: false }), hoy_val)).toEqual([]);
    });

    it('mide el cumplimiento HYROX contra el objetivo y la última actividad con los simulacros', () =>
    {
        const hoy_val = new Date(2026, 10, 16); // Lunes 16 de noviembre
        const simulacro_val: Simulacro = { id: 's1', fecha: '2026-11-10', categoria: 'Open', tiempos_estaciones: [270, 270, 270, 270, 270, 270, 270, 270], splits_carrera: [270, 270, 270, 270, 270, 270, 270, 270], tiempos_roxzone: [60, 60, 60, 60, 60, 60, 60, 60], notas: '' }; // 1:20:00 en total
        const atleta_val = atleta_prueba({ disciplina: 'HYROX', datos: { ...datos_vacios(), simulacros: [simulacro_val], metas_hyrox: { Open: 4320 } } }); // Objetivo 1:12:00

        expect(cumplimiento_atleta(atleta_val, hoy_val)).toBe(90); // 4320 / 4800
        expect(cumplimiento_atleta({ ...atleta_val, datos: { ...atleta_val.datos, metas_hyrox: undefined } }, hoy_val)).toBe(94); // Objetivo por defecto 1:15:00
        expect(cumplimiento_atleta(atleta_val, new Date(2026, 11, 20))).toBeNull(); // Ya pasaron más de 28 días
        expect(resumen_cartera([atleta_val], hoy_val)[0].ultima).toBe('2026-11-10');
    });
});
