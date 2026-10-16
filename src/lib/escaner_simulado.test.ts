// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { analizar_foto } from './escaner_simulado'; // Función a probar

// COMPONENTE PRINCIPAL
describe('escaner_simulado', () =>
{
    it('da el mismo resultado para la misma foto', () =>
    {
        expect(analizar_foto('prensa.jpg', 120000, 10)).toEqual(analizar_foto('prensa.jpg', 120000, 10));
    });

    it('si reconoce, la máquina existe y la confianza va de 88 a 97 %', () =>
    {
        // Prueba con varias fotos distintas
        for (let indice_val = 0; indice_val < 40; indice_val++)
        {
            const resultado_val = analizar_foto(`foto_${indice_val}.jpg`, 5000 + indice_val, 10); // Resultado

            if (resultado_val.reconocida)
            {
                expect(resultado_val.indice_maquina).toBeGreaterThanOrEqual(0);
                expect(resultado_val.indice_maquina).toBeLessThan(10);
                expect(resultado_val.confianza).toBeGreaterThanOrEqual(88);
                expect(resultado_val.confianza).toBeLessThanOrEqual(97);
            }
        }
    });
});
