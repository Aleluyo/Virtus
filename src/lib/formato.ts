// FUNCIONES
// Número con separadores de es-MX y decimales fijos
export function formatear_numero(numero_val: number, decimales_val = 0)
{
    return Number(numero_val).toLocaleString('es-MX', { minimumFractionDigits: decimales_val, maximumFractionDigits: decimales_val });
}

// Peso con un decimal solo si lo tiene ("80 kg", "82.5 kg")
export function formatear_kg(kilos_val: number)
{
    return `${formatear_numero(kilos_val, kilos_val % 1 ? 1 : 0)} kg`;
}

// Hasta dos iniciales en mayúsculas
export function iniciales(nombre_val: string)
{
    return nombre_val.trim().split(/\s+/).slice(0, 2).map((palabra_val) => palabra_val[0] || '').join('').toUpperCase();
}

// Primera letra en mayúscula
export function capitalizar(texto_val: string)
{
    return texto_val ? texto_val[0].toUpperCase() + texto_val.slice(1) : texto_val;
}

// Minúsculas sin acentos, para buscar
export function normalizar(texto_val: string)
{
    return String(texto_val).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// "1 video", "3 videos"
export function plural(cantidad_val: number, singular_val: string, plural_val: string)
{
    return `${cantidad_val} ${cantidad_val === 1 ? singular_val : plural_val}`;
}

// Primer entero de un texto ("10–12" → 10); 0 si no hay
export function primer_entero(texto_val: string | number)
{
    return parseInt(String(texto_val), 10) || 0;
}
