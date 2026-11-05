// VARIABLES
let contador_id = 0; // Evita ids repetidos dentro del mismo milisegundo

// FUNCIONES
// Redondea al múltiplo de 2.5 kg más cercano (discos de gimnasio)
export function redondear_2_5(kilos_val: number)
{
    return Math.round(kilos_val / 2.5) * 2.5;
}

// Generador pseudoaleatorio con semilla (mulberry32 sobre un hash del texto), idéntico al rng() de legacy
export function crear_aleatorio(semilla_val: string)
{
    let hash_val = 1779033703; // Valor inicial del hash

    for (const caracter_val of semilla_val)
    {
        hash_val = Math.imul(hash_val ^ caracter_val.charCodeAt(0), 3432918353);
    }

    let estado_val = hash_val >>> 0; // Estado del generador

    return () =>
    {
        estado_val |= 0;
        estado_val = estado_val + 0x6D2B79F5 | 0;
        let mezcla_val = Math.imul(estado_val ^ estado_val >>> 15, 1 | estado_val); // Mezcla de bits
        mezcla_val = mezcla_val + Math.imul(mezcla_val ^ mezcla_val >>> 7, 61 | mezcla_val) ^ mezcla_val;

        return ((mezcla_val ^ mezcla_val >>> 14) >>> 0) / 4294967296;
    };
}

// Id corto con prefijo, único en la sesión ('r' + tiempo + contador + azar)
export function crear_id(prefijo_val: string)
{
    contador_id = contador_id + 1;

    return prefijo_val + Date.now().toString(36) + contador_id.toString(36) + Math.random().toString(36).slice(2, 5);
}

// UUID v4 para las tablas de Supabase; usa crypto cuando está disponible y cae en Math.random si no
export function crear_uuid()
{
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
    {
        return crypto.randomUUID();
    }

    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (caracter_val) =>
    {
        const azar_val = Math.random() * 16 | 0; // Valor de 0 a 15
        const valor_val = caracter_val === 'x' ? azar_val : azar_val & 0x3 | 0x8; // La variante empieza por 8, 9, a o b

        return valor_val.toString(16);
    });
}

// ¿El texto tiene forma de UUID? Los ids antiguos ('r...') no la tienen
export function es_uuid(valor_val: string)
{
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(valor_val);
}
