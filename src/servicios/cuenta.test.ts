// IMPORTACIONES
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'; // Pruebas unitarias y simulaciones
import { cerrar_sesion, completar_perfil, eliminar_cuenta, guardar_ajustes_cuenta, iniciar_sesion, registrar_coach, verificar_sesion } from './cuenta'; // Funciones a probar
import { crear_datos_vacios } from './datos_demo'; // Datos vacíos de un atleta
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión del navegador
import { useSesionEntrenamiento } from '@/estado/useSesionEntrenamiento'; // Borradores de fuerza
import { useNotificacion } from '@/estado/useNotificacion'; // Avisos
import type { User } from '@supabase/supabase-js'; // Usuario de Supabase Auth
import type { Borrador, Carrera, DatosAtleta, SesionHistorial, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
// Escritura que registra el cliente falso, con el filtro .eq() que la acota
interface Escritura
{
    tabla: string;
    operacion: 'update' | 'insert' | 'upsert';
    datos: Record<string, unknown>;
    filtro?: Record<string, unknown>;
}

// VARIABLES
// vi.hoisted: el mock de supabase se evalúa antes que el resto del módulo
const { estado_mock } = vi.hoisted(() => ({
    estado_mock: {
        escrituras: [] as Escritura[], // Escrituras hechas en cada prueba
        perfil_bd: { rol: 'atleta', onboarding_completado: false }, // Fila que lee completar_perfil
        lectura_perfil: { data: null, error: null } as { data: unknown; error: unknown }, // Fila que lee cargar_usuario
        principal_bd: null as { id: string } | null, // Disciplina principal que ya tiene el atleta
        error_escritura: null as { message: string } | null, // Error que devuelven las escrituras
        auth: {
            signInWithPassword: vi.fn(),
            signUp: vi.fn(),
            getSession: vi.fn(),
            getUser: vi.fn(),
            updateUser: vi.fn(),
            signOut: vi.fn(),
        }, // Supabase Auth simulado
        rpc: vi.fn(), // Funciones de la BD
    },
}));

// Cuenta de prueba
const correo_val = 'ana@correo.com';

// Datos del registro tal como llegan en user_metadata
const meta_atleta = { nombre: 'Ana', rol: 'atleta', disciplina: 'hyrox', nivel: 'intermedio', objetivo: 'volumen', rutina: 'plantilla', peso: 70, estatura: 170 };
const meta_coach = { nombre: 'Carlos', rol: 'coach', especialidad: 'fuerza' };

// Alta de un coach desde el formulario
const registro_coach = { nombre: 'Carlos', correo: 'carlos@correo.com', contrasena: 'Virtus2026', especialidad: 'Fuerza' as const };

// Marcas de "datos locales ya subidos" guardadas en el navegador
const almacen_val = new Map<string, string>();

// FUNCIONES
// Consulta encadenable de supabase-js: registra las escrituras con su filtro y responde con el error configurado
function crear_consulta(tabla_val: string)
{
    let escritura_val: Escritura | null = null; // Escritura en curso, para anotarle su filtro
    let columnas_val = ''; // Columnas pedidas en el select

    const consulta_val = {
        select: (columnas_select: string) =>
        {
            columnas_val = columnas_select;

            return consulta_val;
        },
        eq: (columna_val: string, valor_val: unknown) =>
        {
            if (escritura_val)
            {
                escritura_val.filtro = { [columna_val]: valor_val };
            }

            return consulta_val;
        },
        update: (datos_val: Record<string, unknown>) =>
        {
            escritura_val = { tabla: tabla_val, operacion: 'update', datos: datos_val };
            estado_mock.escrituras.push(escritura_val);

            return consulta_val;
        },
        insert: (datos_val: Record<string, unknown>) =>
        {
            escritura_val = { tabla: tabla_val, operacion: 'insert', datos: datos_val };
            estado_mock.escrituras.push(escritura_val);

            return consulta_val;
        },
        upsert: (datos_val: Record<string, unknown>) =>
        {
            escritura_val = { tabla: tabla_val, operacion: 'upsert', datos: datos_val };
            estado_mock.escrituras.push(escritura_val);

            return consulta_val;
        },
        single: () => Promise.resolve(columnas_val.includes('creado_en') ? estado_mock.lectura_perfil : { data: { ...estado_mock.perfil_bd }, error: null }),
        maybeSingle: () => Promise.resolve({ data: estado_mock.principal_bd, error: null }),
        then: (resolver_val: (resultado_val: { error: { message: string } | null }) => void) => resolver_val({ error: estado_mock.error_escritura }),
    }; // Misma forma que el query builder

    return consulta_val;
}

// Usuario de Auth con su user_metadata
function crear_usuario(meta_val: Record<string, unknown>)
{
    return { id: 'u1', email: correo_val, user_metadata: meta_val } as unknown as User;
}

// Atleta guardado en este navegador
function atleta_local(): UsuarioAtleta
{
    return { id: 'u1', nombre: 'Ana', correo: correo_val, hash: null, foto: null, creado: '2026-01-01', rol: 'atleta', disciplina: 'Hipertrofia', nivel: 'Intermedio', objetivo: 'Volumen', rutina: 'plantilla', peso: 70, estatura: 170, datos: {} as DatosAtleta };
}

// Atleta con datos completos (vacíos), como queda tras sincronizar
function atleta_con_datos(correo_atleta: string, cambios_val: Partial<DatosAtleta> = {}, extra_val: Partial<UsuarioAtleta> = {}): UsuarioAtleta
{
    const perfil_val = { ...atleta_local(), correo: correo_atleta, ...extra_val }; // Perfil base

    return { ...perfil_val, datos: { ...crear_datos_vacios(perfil_val, []), ...cambios_val } };
}

// localStorage simulado
function almacenamiento_simulado()
{
    return {
        getItem: (clave_val: string) => almacen_val.get(clave_val) ?? null,
        setItem: (clave_val: string, valor_val: string) => almacen_val.set(clave_val, valor_val),
        removeItem: (clave_val: string) => almacen_val.delete(clave_val),
    };
}

// ¿Alguna escritura toca perfiles.rol?
function escribe_rol()
{
    return estado_mock.escrituras.some((escritura_val) => escritura_val.tabla === 'perfiles' && 'rol' in escritura_val.datos);
}

// Nombre del usuario guardado en el navegador
function nombre_local()
{
    return useCuenta.getState().usuarios[correo_val]?.nombre;
}

vi.mock('@/servicios/supabase', () => ({ obtener_supabase: () => ({ from: crear_consulta, auth: estado_mock.auth, rpc: estado_mock.rpc }) }));

// COMPONENTE PRINCIPAL
describe('servicios/cuenta', () =>
{
    beforeEach(() =>
    {
        estado_mock.escrituras.length = 0;
        estado_mock.perfil_bd.onboarding_completado = false;
        estado_mock.lectura_perfil = { data: null, error: null };
        estado_mock.principal_bd = null;
        estado_mock.error_escritura = null;
        vi.resetAllMocks();
        estado_mock.auth.signInWithPassword.mockResolvedValue({ data: { user: null }, error: null });
        estado_mock.auth.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
        estado_mock.auth.updateUser.mockResolvedValue({ error: null });
        estado_mock.auth.signOut.mockResolvedValue({ error: null });
        estado_mock.rpc.mockResolvedValue({ error: null });
        almacen_val.clear();
        vi.stubGlobal('window', { localStorage: almacenamiento_simulado() });
        useCuenta.setState({ usuarios: { [correo_val]: atleta_local() }, correo_activo: correo_val, hidratado: true });
        useSesionEntrenamiento.setState({ borradores: { [correo_val]: {} as Borrador }, temporal: null, abiertos: null, enfocado: 0 });
        useNotificacion.setState({ mensaje: null, tipo: 'ok', contador_val: 0 });
    });

    afterEach(() =>
    {
        vi.unstubAllGlobals();
    });

    describe('completar_perfil', () =>
    {
        // La BD ya fijó el rol (migración 6): falta guardar el onboarding
        it('atleta con rol y onboarding pendiente: guarda el registro, marca el onboarding y no escribe el rol', async () =>
        {
            estado_mock.perfil_bd.rol = 'atleta';

            await completar_perfil(crear_usuario(meta_atleta));

            expect(estado_mock.escrituras).toContainEqual({ tabla: 'perfiles_atleta', operacion: 'update', datos: { nivel: 'intermedio', objetivo: 'volumen', estatura_cm: 170 }, filtro: { id: 'u1' } });
            expect(estado_mock.escrituras).toContainEqual({ tabla: 'perfiles_disciplinas', operacion: 'upsert', datos: { atleta_id: 'u1', disciplina: 'hyrox', es_principal: true } });
            expect(estado_mock.escrituras).toContainEqual({ tabla: 'registros_peso', operacion: 'upsert', datos: { atleta_id: 'u1', peso_kg: 70 } });
            expect(estado_mock.escrituras).toContainEqual({ tabla: 'perfiles', operacion: 'update', datos: { onboarding_completado: true }, filtro: { id: 'u1' } });
            expect(escribe_rol()).toBe(false);
        });

        it('coach con rol y onboarding pendiente: guarda la especialidad, marca el onboarding y no escribe el rol', async () =>
        {
            estado_mock.perfil_bd.rol = 'coach';

            await completar_perfil(crear_usuario(meta_coach));

            expect(estado_mock.escrituras).toContainEqual({ tabla: 'perfiles_coach', operacion: 'update', datos: { especialidad: 'fuerza' }, filtro: { id: 'u1' } });
            expect(estado_mock.escrituras).toContainEqual({ tabla: 'perfiles', operacion: 'update', datos: { onboarding_completado: true }, filtro: { id: 'u1' } });
            expect(escribe_rol()).toBe(false);
        });

        // Segundo login y siguientes
        it('onboarding completo: no vuelve a escribir nada', async () =>
        {
            estado_mock.perfil_bd.rol = 'atleta';
            estado_mock.perfil_bd.onboarding_completado = true;

            await completar_perfil(crear_usuario(meta_atleta));

            expect(estado_mock.escrituras).toEqual([]);
        });

        // Si se marcara antes, un fallo dejaría el perfil con datos por defecto para siempre
        it('si una escritura falla, propaga el error y no marca el onboarding (se reintenta al volver a entrar)', async () =>
        {
            estado_mock.perfil_bd.rol = 'atleta';
            estado_mock.error_escritura = { message: 'sin permiso' };

            await expect(completar_perfil(crear_usuario(meta_atleta))).rejects.toEqual({ message: 'sin permiso' });
            expect(estado_mock.escrituras.some((escritura_val) => 'onboarding_completado' in escritura_val.datos)).toBe(false);
        });

        // Reintento después de que el atleta eligió otra disciplina en Perfil: no debe chocar ni pisarla
        it('en un reintento no toca la disciplina si el atleta ya tiene una principal', async () =>
        {
            estado_mock.perfil_bd.rol = 'atleta';
            estado_mock.principal_bd = { id: 'd1' };

            await completar_perfil(crear_usuario(meta_atleta));

            expect(estado_mock.escrituras.some((escritura_val) => escritura_val.tabla === 'perfiles_disciplinas')).toBe(false);
            expect(estado_mock.escrituras).toContainEqual({ tabla: 'perfiles', operacion: 'update', datos: { onboarding_completado: true }, filtro: { id: 'u1' } });
        });

        it('descarta estatura y peso fuera de los rangos de la base', async () =>
        {
            estado_mock.perfil_bd.rol = 'atleta';

            await completar_perfil(crear_usuario({ ...meta_atleta, estatura: 900, peso: 700 }));

            expect(estado_mock.escrituras).toContainEqual({ tabla: 'perfiles_atleta', operacion: 'update', datos: { nivel: 'intermedio', objetivo: 'volumen' }, filtro: { id: 'u1' } });
            expect(estado_mock.escrituras.some((escritura_val) => escritura_val.tabla === 'registros_peso')).toBe(false);
        });

        // user_metadata lo escribe el cliente: un valor fuera de las opciones no llega a la BD
        it('descarta los valores del registro que no son opciones de la app', async () =>
        {
            estado_mock.perfil_bd.rol = 'atleta';

            await completar_perfil(crear_usuario({ ...meta_atleta, nivel: 'experto', disciplina: 'ajedrez', peso: 'mucho' }));

            expect(estado_mock.escrituras).toContainEqual({ tabla: 'perfiles_atleta', operacion: 'update', datos: { objetivo: 'volumen', estatura_cm: 170 }, filtro: { id: 'u1' } });
            expect(estado_mock.escrituras.some((escritura_val) => escritura_val.tabla === 'perfiles_disciplinas' || escritura_val.tabla === 'registros_peso')).toBe(false);
            expect(estado_mock.escrituras).toContainEqual({ tabla: 'perfiles', operacion: 'update', datos: { onboarding_completado: true }, filtro: { id: 'u1' } });
        });
    });

    describe('eliminar_cuenta', () =>
    {
        it('sin sesión no llama a Supabase', async () =>
        {
            useCuenta.setState({ correo_activo: null });

            expect(await eliminar_cuenta('Virtus2026')).toEqual({ campo: '', mensaje: 'No hay una sesión abierta.' });
            expect(estado_mock.auth.signInWithPassword).not.toHaveBeenCalled();
        });

        it('sin contraseña pide escribirla', async () =>
        {
            expect(await eliminar_cuenta('')).toEqual({ campo: 'confirmar', mensaje: 'Escribe tu contraseña para confirmar.' });
            expect(estado_mock.auth.signInWithPassword).not.toHaveBeenCalled();
        });

        it('con contraseña incorrecta no borra nada', async () =>
        {
            estado_mock.auth.signInWithPassword.mockResolvedValue({ data: { user: null }, error: { code: 'invalid_credentials' } });

            expect(await eliminar_cuenta('Equivocada1')).toEqual({ campo: 'confirmar', mensaje: 'La contraseña no es correcta.' });
            expect(estado_mock.rpc).not.toHaveBeenCalled();
            expect(useCuenta.getState().usuarios[correo_val]).toBeDefined();
            expect(useCuenta.getState().correo_activo).toBe(correo_val);
        });

        it('si la BD no elimina la cuenta, conserva los datos del navegador', async () =>
        {
            estado_mock.rpc.mockResolvedValue({ error: { message: 'fallo' } });

            expect(await eliminar_cuenta('Virtus2026')).toEqual({ campo: '', mensaje: 'No se pudo eliminar la cuenta. Inténtalo de nuevo más tarde.' });
            expect(useCuenta.getState().usuarios[correo_val]).toBeDefined();
            expect(useSesionEntrenamiento.getState().borradores[correo_val]).toBeDefined();
        });

        it('al eliminar borra la cuenta, su borrador y sus marcas, sin tocar las de otros', async () =>
        {
            almacen_val.set('virtus.running.importado', JSON.stringify({ [correo_val]: true, 'otro@correo.com': true }));

            expect(await eliminar_cuenta('Virtus2026')).toBeNull();
            expect(estado_mock.rpc).toHaveBeenCalledWith('eliminar_mi_cuenta');
            expect(useCuenta.getState().usuarios[correo_val]).toBeUndefined();
            expect(useCuenta.getState().correo_activo).toBeNull();
            expect(useSesionEntrenamiento.getState().borradores[correo_val]).toBeUndefined();
            expect(JSON.parse(almacen_val.get('virtus.running.importado') ?? '{}')).toEqual({ 'otro@correo.com': true });
        });
    });

    describe('registro', () =>
    {
        it('traduce el error de correo repetido', async () =>
        {
            estado_mock.auth.signUp.mockResolvedValue({ data: { user: null, session: null }, error: { code: 'user_already_exists' } });

            expect(await registrar_coach(registro_coach)).toEqual({ estado: 'error', error: { campo: 'correo', mensaje: 'Ya existe una cuenta con ese correo.' } });
        });

        // Con confirmación de correo activa, Supabase no da error: devuelve un usuario sin identidades
        it('detecta el correo repetido cuando el usuario llega sin identidades', async () =>
        {
            estado_mock.auth.signUp.mockResolvedValue({ data: { user: { id: 'u2', identities: [] }, session: null }, error: null });

            expect(await registrar_coach(registro_coach)).toEqual({ estado: 'error', error: { campo: 'correo', mensaje: 'Ya existe una cuenta con ese correo.' } });
        });

        it('sin sesión inmediata pide confirmar el correo', async () =>
        {
            estado_mock.auth.signUp.mockResolvedValue({ data: { user: { id: 'u2', identities: [{}] }, session: null }, error: null });

            expect(await registrar_coach(registro_coach)).toEqual({ estado: 'confirmar_correo' });
        });

        it('si Supabase no responde avisa de la conexión', async () =>
        {
            estado_mock.auth.signUp.mockRejectedValue(new Error('red'));

            expect(await registrar_coach(registro_coach)).toEqual({ estado: 'error', error: { campo: '', mensaje: 'No se pudo conectar. Revisa tu conexión e intenta de nuevo.' } });
        });
    });

    describe('iniciar_sesion', () =>
    {
        it.each([
            ['invalid_credentials', 'credenciales', 'El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo.'],
            ['email_not_confirmed', '', 'Confirma tu correo con el enlace que te enviamos y vuelve a intentar.'],
            ['weak_password', 'contrasena', 'La contraseña no cumple los requisitos de seguridad.'],
            ['over_request_rate_limit', '', 'Demasiados intentos. Espera unos minutos y vuelve a intentar.'],
            ['codigo_desconocido', '', 'No se pudo completar. Intenta de nuevo.'],
        ])('traduce el error %s de Supabase Auth', async (codigo_val, campo_val, mensaje_val) =>
        {
            estado_mock.auth.signInWithPassword.mockResolvedValue({ data: { user: null }, error: { code: codigo_val } });

            expect(await iniciar_sesion(correo_val, 'Virtus2026')).toEqual({ estado: 'error', error: { campo: campo_val, mensaje: mensaje_val } });
        });

        it('entra aunque no se pueda guardar el registro, y avisa que se reintentará', async () =>
        {
            estado_mock.auth.signInWithPassword.mockResolvedValue({ data: { user: crear_usuario(meta_atleta) }, error: null });
            estado_mock.error_escritura = { message: 'sin conexión' };
            estado_mock.lectura_perfil = { data: { nombre: 'Ana', rol: 'atleta', creado_en: '2026-01-01T12:00:00Z', perfiles_atleta: null, perfiles_coach: null }, error: null };

            expect(await iniciar_sesion(correo_val, 'Virtus2026')).toMatchObject({ estado: 'ok' });
            expect(useNotificacion.getState().tipo).toBe('aviso');
            expect(useCuenta.getState().correo_activo).toBe(correo_val);
        });

        it('si Supabase no responde avisa de la conexión', async () =>
        {
            estado_mock.auth.signInWithPassword.mockRejectedValue(new Error('red'));

            expect(await iniciar_sesion(correo_val, 'Virtus2026')).toEqual({ estado: 'error', error: { campo: '', mensaje: 'No se pudo conectar. Revisa tu conexión e intenta de nuevo.' } });
        });
    });

    describe('cerrar_sesion', () =>
    {
        it('borra la copia del navegador de las cuentas que ya están en la nube', async () =>
        {
            useCuenta.setState({ usuarios: { [correo_val]: atleta_con_datos(correo_val), 'beto@correo.com': atleta_con_datos('beto@correo.com', { carreras: [{} as Carrera] }, { cargado_coach: true }) } });

            await cerrar_sesion();

            expect(useCuenta.getState().usuarios).toEqual({});
            expect(useCuenta.getState().correo_activo).toBeNull();
            expect(estado_mock.auth.signOut).toHaveBeenCalled();
        });

        it('conserva la cuenta con una sesión sin subir, datos sin importar o una foto de perfil local', async () =>
        {
            const pendiente_val = atleta_con_datos(correo_val, { historial: [{ pendiente_nube: true } as SesionHistorial] }); // Sesión que falló al subir
            const sin_importar = atleta_con_datos('carla@correo.com', { carreras: [{} as Carrera] }); // Carreras de antes de Supabase
            const importado_val = atleta_con_datos('dani@correo.com', { carreras: [{} as Carrera] }); // Ya subió sus carreras
            const con_foto = atleta_con_datos('eva@correo.com', {}, { foto: 'data:image/jpeg;base64,AAA' }); // Foto que no se pudo subir

            almacen_val.set('virtus.running.importado', JSON.stringify({ 'dani@correo.com': true }));
            useCuenta.setState({ usuarios: { [correo_val]: pendiente_val, 'carla@correo.com': sin_importar, 'dani@correo.com': importado_val, 'eva@correo.com': con_foto } });

            await cerrar_sesion();

            expect(Object.keys(useCuenta.getState().usuarios).sort()).toEqual([correo_val, 'carla@correo.com', 'eva@correo.com']);
        });
    });

    describe('verificar_sesion', () =>
    {
        it('sin sesión de Supabase la da por cerrada', async () =>
        {
            estado_mock.auth.getSession.mockResolvedValue({ data: { session: null } });

            expect(await verificar_sesion()).toBe(false);
        });

        it('con la sesión de otro correo la da por cerrada', async () =>
        {
            estado_mock.auth.getSession.mockResolvedValue({ data: { session: { user: crear_usuario({}) } } });
            useCuenta.setState({ correo_activo: 'otra@correo.com' });

            expect(await verificar_sesion()).toBe(false);
        });

        it('si Supabase no responde la da por cerrada', async () =>
        {
            estado_mock.auth.getSession.mockRejectedValue(new Error('red'));

            expect(await verificar_sesion()).toBe(false);
        });

        it('si no puede leer el perfil sigue con la copia del navegador', async () =>
        {
            estado_mock.auth.getSession.mockResolvedValue({ data: { session: { user: crear_usuario({}) } } });
            estado_mock.lectura_perfil = { data: null, error: { message: 'sin conexión' } };

            expect(await verificar_sesion()).toBe(true);
            expect(useCuenta.getState().usuarios[correo_val]).toEqual(atleta_local());
        });

        // Una copia vieja del navegador no puede imponer otro rol
        it('si el rol de Supabase es otro, manda el de Supabase', async () =>
        {
            estado_mock.auth.getSession.mockResolvedValue({ data: { session: { user: crear_usuario({}) } } });
            estado_mock.lectura_perfil = { data: { nombre: 'Ana', rol: 'coach', creado_en: '2026-01-01T12:00:00Z', perfiles_atleta: null, perfiles_coach: { especialidad: 'fuerza' } }, error: null };

            expect(await verificar_sesion()).toBe(true);
            expect(useCuenta.getState().usuarios[correo_val]).toMatchObject({ rol: 'coach', especialidad: 'Fuerza' });
        });
    });

    describe('guardar_ajustes_cuenta', () =>
    {
        it('guarda el nombre en el perfil del usuario de Supabase y en el navegador', async () =>
        {
            expect(await guardar_ajustes_cuenta('Ana María', '', '')).toBeNull();
            expect(estado_mock.escrituras).toContainEqual({ tabla: 'perfiles', operacion: 'update', datos: { nombre: 'Ana María' }, filtro: { id: 'u1' } });
            expect(nombre_local()).toBe('Ana María');
        });

        it('con la contraseña actual incorrecta no cambia la contraseña ni el nombre', async () =>
        {
            estado_mock.auth.signInWithPassword.mockResolvedValue({ data: { user: null }, error: { code: 'invalid_credentials' } });

            expect(await guardar_ajustes_cuenta('Ana María', 'Equivocada1', 'Virtus2027')).toEqual({ campo: 'actual', mensaje: 'La contraseña actual no coincide.' });
            expect(estado_mock.auth.updateUser).not.toHaveBeenCalled();
            expect(nombre_local()).toBe('Ana');
        });

        it('con una contraseña nueva débil no llama a Supabase', async () =>
        {
            expect(await guardar_ajustes_cuenta('Ana', 'Virtus2026', 'corta')).toEqual({ campo: 'nueva', mensaje: 'La nueva contraseña necesita al menos 8 caracteres.' });
            expect(estado_mock.auth.signInWithPassword).not.toHaveBeenCalled();
        });

        // Sin usuario el update no encuentra filas y no devuelve error: no se puede dar por guardado
        it('si Supabase no devuelve el usuario no da el nombre por guardado', async () =>
        {
            estado_mock.auth.getUser.mockResolvedValue({ data: { user: null } });

            expect(await guardar_ajustes_cuenta('Ana María', '', '')).not.toBeNull();
            expect(estado_mock.escrituras).toEqual([]);
            expect(nombre_local()).toBe('Ana');
        });
    });
});
