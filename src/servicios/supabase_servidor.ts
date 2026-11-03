// IMPORTACIONES
import { cookies } from 'next/headers'; // Cookies de la petición (solo servidor)
import { createServerClient } from '@supabase/ssr'; // Cliente de servidor que lee la sesión de las cookies
import type { Database } from '@/tipos/supabase'; // Esquema generado de la base de datos

// FUNCIONES
// Cliente de Supabase para componentes de servidor, rutas y acciones. Vive aparte de supabase.ts
// porque next/headers no puede llegar al bundle del navegador.
// Autoriza siempre con auth.getClaims() o auth.getUser(), nunca con getSession(): la cookie la controla el usuario.
export async function crear_supabase_servidor()
{
    const almacen_cookies = await cookies(); // Cookies de esta petición

    return createServerClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
        cookies: {
            getAll: () => almacen_cookies.getAll(),
            setAll: (lista_cookies) =>
            {
                // En componentes de servidor no se pueden escribir cookies; proxy ya renovó la sesión
                try
                {
                    for (const { name, value, options } of lista_cookies)
                    {
                        almacen_cookies.set(name, value, options);
                    }
                }
                catch
                {
                    // Llamado desde un componente de servidor: se ignora
                }
            },
        },
    });
}
