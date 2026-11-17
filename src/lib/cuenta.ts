// IMPORTACIONES
import type { Rol } from '@/tipos/dominio'; // Roles de la cuenta

// VARIABLES
// Correo con usuario, @, dominio y extensión de al menos 2 letras (acepta subdominios: alumno@itt.edu.mx)
const patron_correo = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i;

// Área de inicio de cada rol
export const inicio_rol: Record<Rol, string> = {
    atleta: '/atleta/hoy',
    coach: '/coach/bandeja',
};

// FUNCIONES
// ¿La ruta está dentro de la sección? (/atleta y /atleta/hoy sí; /atletas-falsos no)
function en_seccion(ruta_val: string, seccion_val: string)
{
    return ruta_val === seccion_val || ruta_val.startsWith(seccion_val + '/');
}

// Rol válido o null: solo 'atleta' o 'coach' escritos tal cual
export function leer_rol(valor_val: unknown): Rol | null
{
    return valor_val === 'atleta' || valor_val === 'coach' ? valor_val : null;
}

// Ruta interna del propio rol, ya normalizada, o null. Evita redirecciones abiertas (//evil.com, /\evil.com, https://…)
// y saltos de sección (/atleta/../coach), porque compara la ruta tal como la resolverá el navegador.
export function validar_siguiente(ruta_val: string | null, rol_val: Rol)
{
    if (!ruta_val?.startsWith('/'))
    {
        return null;
    }

    const url_val = new URL(ruta_val, 'http://virtus.local'); // Resuelve .., %2e%2e y \ como el navegador

    if (url_val.origin !== 'http://virtus.local' || !en_seccion(url_val.pathname, '/' + rol_val))
    {
        return null;
    }

    return url_val.pathname + url_val.search + url_val.hash;
}

// Redirección que aplica proxy según la ruta y la sesión, o null si la petición sigue.
// Solo redirige: la autorización real la hacen el servidor y la RLS.
export function decidir_redireccion(ruta_val: string, busqueda_val: string, sesion_val: { rol: Rol | null } | null)
{
    // Sin sesión: las rutas privadas van al login recordando a dónde iba
    if (!sesion_val)
    {
        const privada_val = ['/atleta', '/coach', '/onboarding'].some((seccion_val) => en_seccion(ruta_val, seccion_val)); // Exige sesión

        // /acceso es el login y el registro en una sola pantalla con pestañas (?modo=registro): decisión de diseño del 2026-11-16 (SPEC.md)
        return privada_val ? '/acceso?siguiente=' + encodeURIComponent(ruta_val + busqueda_val) : null;
    }

    const rol_val = sesion_val.rol; // Rol del JWT (app_metadata)

    // Sin rol en el JWT no se decide aquí; el servidor lo resuelve con el perfil
    if (!rol_val)
    {
        return null;
    }

    // Área del otro rol
    if (en_seccion(ruta_val, rol_val === 'atleta' ? '/coach' : '/atleta'))
    {
        return inicio_rol[rol_val];
    }

    // Login y registro (/acceso con o sin ?modo=registro) con la sesión ya abierta; el callback y la recuperación pasan
    if (ruta_val === '/acceso')
    {
        return inicio_rol[rol_val];
    }

    return null;
}

// Correo con forma válida
export function validar_correo(correo_val: string)
{
    return patron_correo.test(correo_val);
}

// Revisa las reglas de la contraseña; devuelve el mensaje de la primera que falla o null si cumple todas
export function validar_contrasena(contrasena_val: string)
{
    if (contrasena_val.length < 8)
    {
        return 'La contraseña necesita al menos 8 caracteres.';
    }

    if (!/[a-z]/.test(contrasena_val))
    {
        return 'La contraseña necesita al menos una letra minúscula.';
    }

    if (!/[A-Z]/.test(contrasena_val))
    {
        return 'La contraseña necesita al menos una letra mayúscula.';
    }

    if (!/[0-9]/.test(contrasena_val))
    {
        return 'La contraseña necesita al menos un número.';
    }

    return null;
}

// Texto visible a valor de enum de la base de datos: minúsculas y sin acentos ('Definición' → 'definicion')
export function a_valor_bd(texto_val: string)
{
    return texto_val.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// Valor de enum de la base de datos solo si corresponde a una opción de la app; null si no (texto libre de user_metadata)
export function valor_de_opcion<T extends string>(opciones_val: readonly string[], valor_val: unknown): T | null
{
    return typeof valor_val === 'string' && opciones_val.some((opcion_val) => a_valor_bd(opcion_val) === valor_val) ? valor_val as T : null;
}

// Valor de enum de la base de datos a su texto visible, buscándolo en la lista de opciones
export function desde_valor_bd<T extends string>(opciones_val: readonly T[], valor_val: string | null | undefined, respaldo_val: T)
{
    return opciones_val.find((opcion_val) => a_valor_bd(opcion_val) === valor_val) ?? respaldo_val;
}

// ID de cliente "VT-xxxx" derivado del correo (cid de legacy)
export function id_cliente(correo_val: string)
{
    let hash_val = 0; // Hash sin signo

    for (const caracter_val of correo_val)
    {
        hash_val = (hash_val * 31 + caracter_val.charCodeAt(0)) >>> 0;
    }

    return 'VT-' + (1000 + hash_val % 9000);
}
