// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { registrar_peticion } from '@/lib/limite_peticiones'; // Límite por ventana deslizante

// FUNCIONES
describe('registrar_peticion', () =>
{
    it('agrega la petición mientras no se alcance el límite', () =>
    {
        expect(registrar_peticion([1000], 2000, 2, 60000)).toEqual([1000, 2000]);
    });

    it('rechaza cuando ya hay tantas peticiones como el límite dentro de la ventana', () =>
    {
        expect(registrar_peticion([1000, 2000], 3000, 2, 60000)).toBeNull();
    });

    it('descarta las marcas que ya salieron de la ventana', () =>
    {
        expect(registrar_peticion([1000, 2000], 61500, 2, 60000)).toEqual([2000, 61500]);
    });
});
