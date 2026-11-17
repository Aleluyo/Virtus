// IMPORTACIONES
import { dias_entre, fecha_de_clave } from '@/lib/fechas'; // Fechas
import type { AnguloFoto, FotoProgreso, RegistroPeso } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
// Ángulo tal como lo guarda Supabase (enum angulo_foto)
export type AnguloBd = 'frontal' | 'perfil_izquierdo' | 'perfil_derecho' | 'espalda';

// Un día con fotos: hasta una por ángulo y el pesaje más cercano
export interface RegistroAvance
{
    fecha: string;
    fotos: Partial<Record<AnguloFoto, FotoProgreso>>;
    peso: number | null;
}

// Diferencia entre dos registros del comparador
export interface CambioAvance
{
    dias: number;
    peso_antes: number | null;
    peso_despues: number | null;
    diferencia_kg: number | null; // null si falta alguno de los dos pesajes
}

// VARIABLES
export const angulos_avance: readonly AnguloFoto[] = ['Frontal', 'Perfil izquierdo', 'Perfil derecho', 'Espalda']; // Orden en pantalla
export const dias_recordatorio = 21; // Tras tres semanas sin fotos se sugiere un registro nuevo
const tolerancia_peso = 7; // Un pesaje sirve si está a una semana o menos de la foto

export const angulo_a_bd: Record<AnguloFoto, AnguloBd> = {
    Frontal: 'frontal',
    'Perfil izquierdo': 'perfil_izquierdo',
    'Perfil derecho': 'perfil_derecho',
    Espalda: 'espalda',
};

// FUNCIONES
// Ángulo de la interfaz a partir del valor de Supabase o de una foto vieja de este navegador ("Lateral")
export function normalizar_angulo(valor_val: string): AnguloFoto
{
    const directo_val = angulos_avance.find((angulo_val) => angulo_val === valor_val); // Ya viene en formato de interfaz

    if (directo_val)
    {
        return directo_val;
    }

    const desde_bd = (Object.keys(angulo_a_bd) as AnguloFoto[]).find((angulo_val) => angulo_a_bd[angulo_val] === valor_val); // Valor del enum

    return desde_bd ?? (valor_val.toLowerCase() === 'espalda' ? 'Espalda' : valor_val.toLowerCase() === 'frontal' ? 'Frontal' : 'Perfil derecho'); // "Lateral" pasó a perfil derecho
}

// Pesaje más cercano a la fecha (a 7 días o menos); en empate gana el anterior a la foto
export function peso_cercano(pesos_val: readonly RegistroPeso[], fecha_val: string): number | null
{
    const dia_val = fecha_de_clave(fecha_val); // Día de la foto
    let mejor_val: { distancia: number; anterior: boolean; kg: number } | null = null; // Pesaje elegido

    for (const pesaje_val of pesos_val)
    {
        const diferencia_val = dias_entre(dia_val, fecha_de_clave(pesaje_val.fecha)); // Negativo = antes de la foto
        const distancia_val = Math.abs(diferencia_val); // Días de separación
        const anterior_val = diferencia_val <= 0; // El pesaje es del mismo día o anterior

        if (distancia_val > tolerancia_peso)
        {
            continue;
        }

        if (!mejor_val || distancia_val < mejor_val.distancia || (distancia_val === mejor_val.distancia && anterior_val && !mejor_val.anterior))
        {
            mejor_val = { distancia: distancia_val, anterior: anterior_val, kg: pesaje_val.kg };
        }
    }

    return mejor_val ? mejor_val.kg : null;
}

// Fotos agrupadas por día, del más reciente al más antiguo; si hay dos del mismo ángulo y día queda la última
export function registros_avance(fotos_val: readonly FotoProgreso[], pesos_val: readonly RegistroPeso[]): RegistroAvance[]
{
    const por_fecha = new Map<string, RegistroAvance>(); // Registro de cada día

    for (const foto_val of fotos_val)
    {
        const registro_val = por_fecha.get(foto_val.fecha) ?? { fecha: foto_val.fecha, fotos: {}, peso: null }; // Día de la foto

        registro_val.fotos[foto_val.angulo] = foto_val;
        por_fecha.set(foto_val.fecha, registro_val);
    }

    return [...por_fecha.values()]
        .map((registro_val) => ({ ...registro_val, peso: peso_cercano(pesos_val, registro_val.fecha) }))
        .sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha));
}

// Días que tienen foto de ese ángulo, del más antiguo al más reciente
export function fechas_con_angulo(fotos_val: readonly FotoProgreso[], angulo_val: AnguloFoto): string[]
{
    return [...new Set(fotos_val.filter((foto_val) => foto_val.angulo === angulo_val).map((foto_val) => foto_val.fecha))].sort();
}

// Comparación por defecto: la primera foto del ángulo contra la más reciente; null si hay menos de dos días
export function comparacion_inicial(fotos_val: readonly FotoProgreso[], angulo_val: AnguloFoto): { antes: string; despues: string } | null
{
    const fechas_val = fechas_con_angulo(fotos_val, angulo_val); // Días disponibles

    return fechas_val.length >= 2 ? { antes: fechas_val[0], despues: fechas_val[fechas_val.length - 1] } : null;
}

// Tiempo y peso entre dos días del comparador
export function cambio_entre(antes_val: string, despues_val: string, pesos_val: readonly RegistroPeso[]): CambioAvance
{
    const peso_antes = peso_cercano(pesos_val, antes_val); // Pesaje del primer día
    const peso_despues = peso_cercano(pesos_val, despues_val); // Pesaje del segundo día

    return {
        dias: Math.abs(dias_entre(fecha_de_clave(antes_val), fecha_de_clave(despues_val))),
        peso_antes,
        peso_despues,
        diferencia_kg: peso_antes !== null && peso_despues !== null ? Math.round((peso_despues - peso_antes) * 10) / 10 : null,
    };
}

// Días desde el último registro con fotos; null si nunca ha subido
export function dias_sin_registro(fotos_val: readonly FotoProgreso[], hoy_val: Date): number | null
{
    const ultima_val = fotos_val.reduce<string | null>((maxima_val, foto_val) => (!maxima_val || foto_val.fecha > maxima_val ? foto_val.fecha : maxima_val), null); // Último día con fotos

    return ultima_val ? dias_entre(fecha_de_clave(ultima_val), hoy_val) : null;
}
