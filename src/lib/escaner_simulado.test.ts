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

    it('reconoce unas fotos y otras no; si reconoce, la máquina existe y la confianza va de 88 a 97 %', () =>
    {
        const resultados_val = Array.from({ length: 40 }, (_, indice_val) => analizar_foto(`foto_${indice_val}.jpg`, 5000 + indice_val, 10)); // Varias fotos distintas
        const reconocidas_val = resultados_val.flatMap((resultado_val) => (resultado_val.reconocida ? [resultado_val] : [])); // Las que encontró (flatMap conserva el tipo reconocido)

        // Las dos ramas ocurren: sin esto la prueba podría pasar sin comprobar nada
        expect(reconocidas_val.length).toBeGreaterThan(0);
        expect(reconocidas_val.length).toBeLessThan(resultados_val.length);

        // Cada foto reconocida trae una máquina válida y su confianza
        for (const resultado_val of reconocidas_val)
        {
            expect(resultado_val.indice_maquina).toBeGreaterThanOrEqual(0);
            expect(resultado_val.indice_maquina).toBeLessThan(10);
            expect(resultado_val.confianza).toBeGreaterThanOrEqual(88);
            expect(resultado_val.confianza).toBeLessThanOrEqual(97);
        }
    });
});
