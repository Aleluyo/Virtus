// IMPORTACIONES
import { createBrowserClient } from '@supabase/ssr'; // Cliente del navegador con la sesión en cookies
import type { SupabaseClient } from '@supabase/supabase-js'; // Tipo del cliente
import type { Database } from '@/tipos/supabase'; // Esquema generado de la base de datos

// VARIABLES
let cliente_val: SupabaseClient<Database> | null = null; // Cliente único del navegador; se crea al primer uso

// FUNCIONES
// Devuelve el cliente de Supabase del navegador. Se crea al primer uso y no al importar, para que el build
// funcione sin variables de entorno (CI) mientras nadie llame a Supabase durante el prerender.
// La sesión vive en cookies (no en localStorage), así proxy y el servidor la ven; el token se renueva solo.
export function obtener_supabase()
{
    if (cliente_val)
    {
        return cliente_val;
    }

    const url_val = process.env.NEXT_PUBLIC_SUPABASE_URL; // URL del proyecto
    const clave_val = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY; // Clave pública (la protege la RLS)

    if (!url_val || !clave_val)
    {
        throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local');
    }

    cliente_val = createBrowserClient<Database>(url_val, clave_val);

    return cliente_val;
}
