// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { ultima_nota } from './notas_coach'; // Función a probar
import type { NotaCoach } from '@/tipos/dominio'; // Nota del coach

// VARIABLES
// Notas en el orden en que llegan de Supabase (de la más antigua a la más reciente)
const notas_val: NotaCoach[] = [
    { id: 'a', fecha: '2026-11-10', coach: 'Coach', ejercicio: 'Sled Push 50m', texto: 'Cadera baja' },
    { id: 'b', fecha: '2026-11-11', coach: 'Coach', ejercicio: null, texto: 'Descansa bien' },
    { id: 'c', fecha: '2026-11-12', coach: 'Coach', ejercicio: 'Sled Push 50m', texto: 'Pasos cortos' },
    { id: 'd', fecha: '2026-11-12', coach: 'Coach', ejercicio: 'Sled Push 50m', texto: 'Brazos extendidos' },
];

// COMPONENTE PRINCIPAL
describe('notas_coach', () =>
{
    it('da la indicación más reciente de una estación o la general', () =>
    {
        expect(ultima_nota(notas_val, 'Sled Push 50m')?.texto).toBe('Brazos extendidos'); // Mismo día: la que llegó al final
        expect(ultima_nota(notas_val, null)?.texto).toBe('Descansa bien');
        expect(ultima_nota(notas_val, 'Wall Balls 100 reps')).toBeUndefined();
        expect(ultima_nota(undefined, null)).toBeUndefined();
        expect(notas_val.map((nota_val) => nota_val.id)).toEqual(['a', 'b', 'c', 'd']); // No altera la lista original
    });
});
