// IMPORTACIONES
import { horas_maximas } from '@/datos/running'; // Límite de horas de captura

// FUNCIONES
// Número entero con dos dígitos (5 → "05"); usa el valor absoluto, como legacy
export function rellenar_2(numero_val: number)
{
    return String(Math.abs(Math.round(numero_val))).padStart(2, '0');
}

// Segundos a los tres campos de texto del tiempo; negativos, NaN e infinito dan cero, y las horas no se cortan en 24
export function segundos_a_hms(segundos_val: number)
{
    const total_seg = Number.isFinite(segundos_val) && segundos_val > 0 ? Math.round(segundos_val) : 0; // Segundos enteros válidos

    return { h: String(Math.floor(total_seg / 3600)), m: String(Math.floor(total_seg % 3600 / 60)), s: String(total_seg % 60) };
}

// Horas, minutos y segundos del formulario a segundos; NaN si no son válidos (readTime de legacy)
export function hms_a_segundos(horas_txt: string, minutos_txt: string, segundos_txt: string)
{
    const partes_val = [horas_txt, minutos_txt, segundos_txt].map((texto_val) => (texto_val === '' ? 0 : Number(texto_val))); // Horas, minutos, segundos
    const [horas_val, minutos_val, segundos_val] = partes_val; // Partes del tiempo

    if (partes_val.some((parte_val) => !Number.isInteger(parte_val) || parte_val < 0) || minutos_val > 59 || segundos_val > 59 || horas_val > horas_maximas)
    {
        return NaN;
    }

    return horas_val * 3600 + minutos_val * 60 + segundos_val;
}

// Segundos a h:mm:ss, o a m:ss si es menos de una hora
export function formatear_tiempo(segundos_val: number)
{
    const total_seg = Math.round(Math.abs(segundos_val)); // Segundos enteros sin signo
    const horas_val = Math.floor(total_seg / 3600); // Horas completas
    const minutos_val = Math.floor(total_seg % 3600 / 60); // Minutos restantes
    const resto_val = total_seg % 60; // Segundos restantes

    if (horas_val)
    {
        return `${horas_val}:${rellenar_2(minutos_val)}:${rellenar_2(resto_val)}`;
    }

    return `${minutos_val}:${rellenar_2(resto_val)}`;
}

// Segundos a m:ss sin horas (ritmo por km y tiempos de estación)
export function formatear_ritmo(segundos_val: number)
{
    const total_seg = Math.round(Math.abs(segundos_val)); // Segundos enteros sin signo

    return `${Math.floor(total_seg / 60)}:${rellenar_2(total_seg % 60)}`;
}

// Texto "mm:ss" o "h:mm:ss" a segundos; NaN si alguna parte no es número
export function parsear_tiempo(texto_val: string)
{
    const partes_tiempo = String(texto_val).trim().split(':').map(Number); // Horas, minutos y segundos

    if (partes_tiempo.some(Number.isNaN))
    {
        return NaN;
    }

    return partes_tiempo.reduce((acumulado_val, parte_val) => acumulado_val * 60 + parte_val, 0);
}

// Segundos a "1 h 05 min" o "42 min"
export function formatear_duracion(segundos_val: number)
{
    const total_seg = Math.round(segundos_val); // Segundos enteros
    const horas_val = Math.floor(total_seg / 3600); // Horas completas
    const minutos_val = Math.floor(total_seg % 3600 / 60); // Minutos restantes

    return horas_val ? `${horas_val} h ${rellenar_2(minutos_val)} min` : `${minutos_val} min`;
}

// Minutos a "hh:mm" (duración de la sesión de fuerza)
export function formatear_hh_mm(minutos_val: number)
{
    return `${rellenar_2(Math.floor(minutos_val / 60))}:${rellenar_2(minutos_val % 60)}`;
}

// "hh:mm" o minutos sueltos a minutos; NaN si no se entiende
export function parsear_hh_mm(texto_val: string)
{
    const limpio_val = String(texto_val).trim(); // Texto sin espacios

    if (!limpio_val)
    {
        return NaN;
    }

    // Formato con dos puntos
    if (limpio_val.includes(':'))
    {
        const [horas_val, minutos_val] = limpio_val.split(':').map(Number); // Partes del texto

        return Number.isNaN(horas_val) || Number.isNaN(minutos_val) ? NaN : horas_val * 60 + minutos_val;
    }

    return Number(limpio_val);
}
