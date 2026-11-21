// FUNCIONES
// Ventana deslizante: devuelve las marcas vigentes más la nueva, o null si ya se alcanzó el límite
export function registrar_peticion(marcas_previas: number[], ahora_ms: number, limite_val: number, ventana_ms: number): number[] | null
{
    const vigentes_val = marcas_previas.filter((marca_val) => ahora_ms - marca_val < ventana_ms); // Peticiones dentro de la ventana

    if (vigentes_val.length >= limite_val)
    {
        return null;
    }

    return [...vigentes_val, ahora_ms];
}
