// VARIABLES
// Correo con usuario, @, dominio y extensión de al menos 2 letras (acepta subdominios: alumno@itt.edu.mx)
const patron_correo = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i;

// FUNCIONES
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
