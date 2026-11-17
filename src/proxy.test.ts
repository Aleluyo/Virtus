// IMPORTACIONES
import { beforeEach, describe, expect, it, vi } from 'vitest'; // Pruebas unitarias y simulaciones
import { NextRequest } from 'next/server'; // Petición que recibe proxy
import { proxy } from './proxy'; // Función a probar

// TIPOS
// Lo que devuelve getClaims en cada prueba
interface RespuestaClaims
{
    data: { claims: Record<string, unknown> } | null;
    error: { message: string } | null;
}

// VARIABLES
// vi.hoisted: el mock de @supabase/ssr se evalúa antes que el resto del módulo
const { estado_mock } = vi.hoisted(() => ({
    estado_mock: {
        claims: { data: null, error: null } as RespuestaClaims, // Respuesta de getClaims
        renovar: false, // ¿getClaims renueva la sesión (llama a setAll)?
    },
}));

// Cookie y encabezados que manda @supabase/ssr al renovar la sesión
const cookie_renovada = { name: 'sb-token', value: 'nuevo', options: { path: '/' } };
const encabezados_cache = { 'Cache-Control': 'private, no-cache, no-store, must-revalidate, max-age=0', Expires: '0', Pragma: 'no-cache' };

vi.mock('@supabase/ssr', () => ({
    createServerClient: (_url: string, _llave: string, opciones_val: { cookies: { setAll: (lista_val: unknown[], encabezados_val: Record<string, string>) => void } }) => ({
        auth: {
            getClaims: async () =>
            {
                // Simula la renovación del token antes de devolver los claims
                if (estado_mock.renovar)
                {
                    opciones_val.cookies.setAll([cookie_renovada], encabezados_cache);
                }

                return estado_mock.claims;
            },
        },
    }),
}));

// FUNCIONES
// Claims con el rol en app_metadata (lo que fija la BD) y, opcional, en user_metadata (lo que edita el usuario)
function sesion_con(rol_app: string | undefined, rol_usuario?: string): RespuestaClaims
{
    return { data: { claims: { sub: 'u1', app_metadata: { rol: rol_app }, user_metadata: { rol: rol_usuario } } }, error: null };
}

// Corre proxy sobre una ruta
function pedir(ruta_val: string)
{
    return proxy(new NextRequest(new URL(ruta_val, 'http://localhost:3000')));
}

// Ruta a la que redirige la respuesta, o null si la petición sigue
function destino(respuesta_val: Response)
{
    const ubicacion_val = respuesta_val.headers.get('location'); // Encabezado de la redirección

    return ubicacion_val ? new URL(ubicacion_val).pathname + new URL(ubicacion_val).search : null;
}

// COMPONENTE PRINCIPAL
describe('proxy', () =>
{
    beforeEach(() =>
    {
        estado_mock.claims = { data: null, error: null };
        estado_mock.renovar = false;
    });

    it('sin sesión manda las áreas privadas al login', async () =>
    {
        expect(destino(await pedir('/atleta/hoy'))).toBe('/acceso?siguiente=%2Fatleta%2Fhoy');
        expect(destino(await pedir('/coach/bandeja'))).toBe('/acceso?siguiente=%2Fcoach%2Fbandeja');
    });

    // Token vencido o firma inválida: getClaims devuelve error y no hay claims
    it('si getClaims falla trata la petición como sin sesión', async () =>
    {
        estado_mock.claims = { data: null, error: { message: 'JWT expired' } };

        expect(destino(await pedir('/atleta/hoy'))).toBe('/acceso?siguiente=%2Fatleta%2Fhoy');
    });

    it('no deja que un coach entre al área del atleta ni al revés', async () =>
    {
        estado_mock.claims = sesion_con('coach');
        expect(destino(await pedir('/atleta/hoy'))).toBe('/coach/bandeja');

        estado_mock.claims = sesion_con('atleta');
        expect(destino(await pedir('/coach/atletas'))).toBe('/atleta/hoy');
    });

    it('deja pasar a cada rol en su propia área', async () =>
    {
        estado_mock.claims = sesion_con('atleta');

        expect(destino(await pedir('/atleta/hoy'))).toBeNull();
    });

    // user_metadata lo puede cambiar el propio usuario con updateUser
    it('toma el rol solo de app_metadata e ignora user_metadata', async () =>
    {
        estado_mock.claims = sesion_con('atleta', 'coach');
        expect(destino(await pedir('/coach/bandeja'))).toBe('/atleta/hoy');

        estado_mock.claims = sesion_con(undefined, 'coach');
        expect(destino(await pedir('/atleta/hoy'))).toBeNull();
    });

    it('la redirección conserva las cookies renovadas y los encabezados que evitan la caché', async () =>
    {
        estado_mock.claims = sesion_con('coach');
        estado_mock.renovar = true;

        const respuesta_val = await pedir('/atleta/hoy'); // Redirige y renueva

        expect(destino(respuesta_val)).toBe('/coach/bandeja');
        expect(respuesta_val.cookies.get('sb-token')?.value).toBe('nuevo');
        expect(respuesta_val.headers.get('cache-control')).toBe(encabezados_cache['Cache-Control']);
    });

    it('sin redirección la respuesta también lleva las cookies y los encabezados', async () =>
    {
        estado_mock.claims = sesion_con('atleta');
        estado_mock.renovar = true;

        const respuesta_val = await pedir('/atleta/hoy'); // Sigue y renueva

        expect(respuesta_val.cookies.get('sb-token')?.value).toBe('nuevo');
        expect(respuesta_val.headers.get('cache-control')).toBe(encabezados_cache['Cache-Control']);
    });
});
