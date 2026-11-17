// IMPORTACIONES
import { describe, expect, it } from 'vitest'; // Pruebas unitarias
import { generar_csv_carreras } from './csv'; // Función a probar
import type { Carrera } from '@/tipos/dominio'; // Tipo de carrera

// FUNCIONES
// Carrera de prueba
function carrera_prueba(datos_val: Partial<Carrera> = {}): Carrera
{
    return { id: 'c1', fecha: '2026-10-15', km: 8, tiempo_seg: 2400, pulso: 150, titulo: 'Rodaje', tipo: 'Rodaje', calorias: 576, calorias_auto: true, notas: '', sensaciones: 8, ...datos_val };
}

// Filas del CSV sin el BOM
function filas(carreras_val: Carrera[])
{
    return generar_csv_carreras(carreras_val).slice(1).split('\r\n');
}

// COMPONENTE PRINCIPAL
describe('csv', () =>
{
    it('empieza con BOM y el encabezado, y usa \\r\\n entre filas', () =>
    {
        const csv_val = generar_csv_carreras([carrera_prueba()]); // CSV de una carrera

        expect(csv_val.startsWith('﻿Fecha,Nombre,Tipo,Distancia (km)')).toBe(true);
        expect(csv_val.split('\r\n')).toHaveLength(2);
    });

    it('escribe una fila por carrera con sus valores', () =>
    {
        const celdas_val = filas([carrera_prueba({ pulso: 0, calorias_auto: false })])[1].split(','); // Celdas de la carrera

        expect(celdas_val[0]).toBe('2026-10-15');
        expect(celdas_val[3]).toBe('8.00');
        expect(celdas_val[5]).toBe('2400');
        expect(celdas_val[8]).toBe('No');
        expect(celdas_val[9]).toBe('');
    });

    it('pone entre comillas los textos con coma, comillas o salto de línea', () =>
    {
        const fila_val = filas([carrera_prueba({ titulo: 'Rodaje, suave', notas: 'dijo "bien"\nluego' })])[1]; // Fila con textos especiales

        expect(fila_val).toContain('"Rodaje, suave"');
        expect(fila_val).toContain('"dijo ""bien""\nluego"');
    });

    // Excel y Sheets ejecutan como fórmula una celda que empieza con = + - @
    it('neutraliza los textos que una hoja de cálculo tomaría como fórmula', () =>
    {
        const fila_val = filas([carrera_prueba({ titulo: '=HYPERLINK("http://evil.com")', notas: '@SUM(1+1)' })])[1]; // Fila con fórmulas

        expect(fila_val).toContain('"\'=HYPERLINK(""http://evil.com"")"');
        expect(fila_val.endsWith(',\'@SUM(1+1)')).toBe(true);

        for (const texto_val of ['+1', '-1', '\tx'])
        {
            expect(filas([carrera_prueba({ notas: texto_val })])[1].endsWith(',\'' + texto_val)).toBe(true);
        }
    });
});
