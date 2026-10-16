// VARIABLES
const patron_correo = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/; // Correo con usuario, dominio y extensión

// FUNCIONES
// Correo con forma válida
export function validar_correo(correo_val: string)
{
    return patron_correo.test(correo_val);
}

// SHA-256 en hexadecimal de "correo:contraseña"; si el navegador no tiene crypto.subtle usa un hash simple (hash() de legacy)
export async function hashear_contrasena(correo_val: string, contrasena_val: string)
{
    const texto_val = correo_val + ':' + contrasena_val; // Texto a resumir

    try
    {
        const resumen_val = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto_val)); // Bytes del hash

        return [...new Uint8Array(resumen_val)].map((byte_val) => byte_val.toString(16).padStart(2, '0')).join('');
    }
    catch
    {
        let hash_val = 0; // Hash de respaldo

        for (const caracter_val of texto_val)
        {
            hash_val = (hash_val * 31 + caracter_val.charCodeAt(0)) | 0;
        }

        return 'h' + hash_val;
    }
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
