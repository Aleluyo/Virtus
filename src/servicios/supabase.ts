// IMPORTACIONES
import { createClient } from '@supabase/supabase-js'; // Cliente de Supabase
import type { SupabaseClient } from '@supabase/supabase-js'; // Tipo del cliente

// VARIABLES
let cliente_val: SupabaseClient | null = null; // Cliente único del navegador; se crea al primer uso

// FUNCIONES
// Devuelve el cliente de Supabase. Se crea al primer uso y no al importar, para que el build
// funcione sin variables de entorno (CI) mientras nadie llame a Supabase durante el prerender.
// La sesión se guarda en localStorage y el token se renueva solo.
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

    cliente_val = createClient(url_val, clave_val);

    return cliente_val;
}
