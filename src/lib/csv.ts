// IMPORTACIONES
import { formatear_tiempo } from './formato_tiempo'; // Tiempos
import { texto_ritmo } from './calculos_running'; // Ritmo por km
import type { Carrera } from '@/tipos/dominio'; // Tipo de carrera

// VARIABLES
// Encabezados del CSV de la bitácora, iguales a legacy
const encabezados_csv = ['Fecha', 'Nombre', 'Tipo', 'Distancia (km)', 'Tiempo', 'Tiempo (s)', 'Ritmo (min/km)', 'Calorías (kcal)', 'Calorías estimadas', 'Pulso medio (lpm)', 'Notas'];

// FUNCIONES
// Escapa un valor: comillas dobles si tiene coma, comillas o salto de línea.
// Un texto que empieza con = + - @ tab o retorno lleva ' delante para que la hoja de cálculo no lo ejecute como fórmula.
function escapar_celda(valor_val: string | number)
{
    const texto_val = typeof valor_val === 'string' && /^[=+\-@\t\r]/.test(valor_val) ? '\'' + valor_val : String(valor_val ?? ''); // Valor como texto

    return /[",\n\r]/.test(texto_val) ? `"${texto_val.replace(/"/g, '""')}"` : texto_val;
}

// CSV con BOM (para que Excel lea los acentos) y fin de línea \r\n
export function generar_csv_carreras(carreras_val: Carrera[])
{
    const filas_val = [
        encabezados_csv,
        ...carreras_val.map((carrera_val) => [
            carrera_val.fecha,
            carrera_val.titulo,
            carrera_val.tipo,
            carrera_val.km.toFixed(2),
            formatear_tiempo(carrera_val.tiempo_seg),
            carrera_val.tiempo_seg,
            texto_ritmo(carrera_val.tiempo_seg, carrera_val.km),
            carrera_val.calorias,
            carrera_val.calorias_auto ? 'Sí' : 'No',
            carrera_val.pulso || '',
            carrera_val.notas || '',
        ]),
    ]; // Encabezado y una fila por carrera

    return '﻿' + filas_val.map((fila_val) => fila_val.map(escapar_celda).join(',')).join('\r\n');
}
