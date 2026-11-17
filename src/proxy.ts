// IMPORTACIONES
import { NextResponse } from 'next/server'; // Respuestas y redirecciones de proxy
import { createServerClient } from '@supabase/ssr'; // Cliente que renueva la sesión en las cookies
import { decidir_redireccion, leer_rol } from '@/lib/cuenta'; // Reglas de redirección por sesión y rol
import type { NextRequest } from 'next/server'; // Tipo de la petición
import type { Database } from '@/tipos/supabase'; // Esquema generado de la base de datos

// VARIABLES
export const config = {
    matcher: ['/atleta/:path*', '/coach/:path*', '/onboarding/:path*', '/acceso/:path*'], // Áreas privadas y pantallas de acceso
};

// FUNCIONES
// Corre antes de cada ruta del matcher: renueva la sesión en las cookies y redirige según sesión y rol.
// Es una revisión optimista para redirigir; la autorización real la hacen el servidor y la RLS.
export async function proxy(peticion_val: NextRequest)
{
    let respuesta_val = NextResponse.next({ request: peticion_val }); // Respuesta que lleva las cookies renovadas
    let encabezados_cache: Record<string, string> = {}; // Encabezados anti-caché de la renovación, para la redirección

    const supabase = createServerClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
        cookies: {
            getAll: () => peticion_val.cookies.getAll(),
            setAll: (lista_cookies, encabezados_val) =>
            {
                // Las cookies nuevas van en la petición (para el render de esta misma petición) y en la respuesta
                for (const { name, value } of lista_cookies)
                {
                    peticion_val.cookies.set(name, value);
                }

                respuesta_val = NextResponse.next({ request: peticion_val });

                for (const { name, value, options } of lista_cookies)
                {
                    respuesta_val.cookies.set(name, value, options);
                }

                // Encabezados de caché que pide @supabase/ssr para no guardar respuestas con sesión
                encabezados_cache = encabezados_val;

                for (const [clave_val, valor_val] of Object.entries(encabezados_val))
                {
                    respuesta_val.headers.set(clave_val, valor_val);
                }
            },
        },
    });

    // getClaims valida el JWT (firma y expiración); getSession no, porque solo lee la cookie
    const { data: datos_val } = await supabase.auth.getClaims();
    const claims_val = datos_val?.claims; // Claims del JWT, o undefined sin sesión
    const sesion_val = claims_val ? { rol: leer_rol(claims_val.app_metadata?.rol) } : null; // Rol solo de app_metadata, que el usuario no edita
    const destino_val = decidir_redireccion(peticion_val.nextUrl.pathname, peticion_val.nextUrl.search, sesion_val); // Redirección, si aplica

    if (!destino_val)
    {
        return respuesta_val;
    }

    // La redirección conserva las cookies renovadas y sus encabezados anti-caché (un CDN no debe guardar un Set-Cookie de sesión)
    const redireccion_val = NextResponse.redirect(new URL(destino_val, peticion_val.url));

    for (const cookie_val of respuesta_val.cookies.getAll())
    {
        redireccion_val.cookies.set(cookie_val);
    }

    for (const [clave_val, valor_val] of Object.entries(encabezados_cache))
    {
        redireccion_val.headers.set(clave_val, valor_val);
    }

    return redireccion_val;
}
