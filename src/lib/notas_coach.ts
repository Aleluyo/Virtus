// IMPORTACIONES
import type { NotaCoach } from '@/tipos/dominio'; // Nota del coach

// FUNCIONES
// Indicación más reciente para un ejercicio o estación (null = la general); undefined si no hay
export function ultima_nota(notas_val: NotaCoach[] | undefined, ejercicio_val: string | null)
{
    return (notas_val ?? []).filter((nota_val) => nota_val.ejercicio === ejercicio_val).reverse().sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha))[0];
}
