// IMPORTACIONES
import type { EjercicioRegistrado, SesionHistorial } from '@/tipos/dominio'; // Sesión y ejercicios del historial

// COMPONENTE PRINCIPAL
// Constructor (patrón Builder) de una sesión de fuerza: se arma paso a paso (ejercicios → series) y se valida al final en construir().
// Lo usan el guardado de la sesión y las pruebas, para no repetir a mano los totales de cada ejercicio.
export function constructor_sesion(fecha_val: string, titulo_val: string)
{
    const ejercicios_val: EjercicioRegistrado[] = []; // Ejercicios en el orden en que se agregan
    let duracion_min = 0; // Minutos de la sesión
    let rpe_val: number | null = null; // Esfuerzo percibido de la sesión
    let notas_val = ''; // Notas del atleta

    const constructor_val = {
        // Minutos que duró la sesión
        duracion(minutos_val: number)
        {
            duracion_min = minutos_val;

            return constructor_val;
        },

        // Esfuerzo percibido (1 a 10) o null si no se capturó
        rpe(esfuerzo_val: number | null)
        {
            rpe_val = esfuerzo_val;

            return constructor_val;
        },

        // Notas de la sesión
        notas(texto_val: string)
        {
            notas_val = texto_val;

            return constructor_val;
        },

        // Abre un ejercicio; las series siguientes se le agregan a él
        ejercicio(nombre_val: string, peso_asignado: number, reps_objetivo: string, nota_val?: string)
        {
            ejercicios_val.push({ nombre: nombre_val, series_hechas: 0, reps: 0, peso: 0, series: [], peso_asignado, reps_objetivo, ...(nota_val ? { nota: nota_val } : {}) });

            return constructor_val;
        },

        // Agrega una serie al último ejercicio; sin peso asignado propio usa el del ejercicio
        serie(peso_val: number, reps_val: number, peso_asignado?: number)
        {
            const actual_val = ejercicios_val[ejercicios_val.length - 1]; // Ejercicio abierto

            if (!actual_val)
            {
                throw new Error('Agrega un ejercicio antes de sus series.');
            }

            actual_val.series.push({ peso: peso_val, reps: reps_val, peso_asignado: peso_asignado ?? actual_val.peso_asignado });

            return constructor_val;
        },

        // Valida lo capturado, calcula los totales y entrega la sesión lista para el historial
        construir(): SesionHistorial
        {
            if (!fecha_val)
            {
                throw new Error('La sesión necesita una fecha.');
            }

            if (!ejercicios_val.length)
            {
                throw new Error('La sesión necesita al menos un ejercicio.');
            }

            // Totales de cada ejercicio a partir de sus series
            for (const ejercicio_val of ejercicios_val)
            {
                if (!ejercicio_val.series.length || ejercicio_val.series.some((serie_val) => !(serie_val.reps > 0) || !(serie_val.peso >= 0)))
                {
                    throw new Error(`Revisa las series de ${ejercicio_val.nombre}: repeticiones mayores a 0 y peso de 0 o más.`);
                }

                ejercicio_val.series_hechas = ejercicio_val.series.length;
                ejercicio_val.reps = Math.round(ejercicio_val.series.reduce((suma_val, serie_val) => suma_val + serie_val.reps, 0) / ejercicio_val.series.length);
                ejercicio_val.peso = Math.max(...ejercicio_val.series.map((serie_val) => serie_val.peso));
            }

            return {
                fecha: fecha_val,
                tipo: 'Fuerza',
                titulo: titulo_val,
                duracion_min,
                volumen: Math.round(ejercicios_val.reduce((suma_val, ejercicio_val) => suma_val + ejercicio_val.series.reduce((parcial_val, serie_val) => parcial_val + serie_val.peso * serie_val.reps, 0), 0)),
                series: ejercicios_val.reduce((suma_val, ejercicio_val) => suma_val + ejercicio_val.series.length, 0),
                rpe: rpe_val,
                sensaciones: rpe_val ? 11 - rpe_val : 8,
                molestia: 0,
                pump: 0,
                notas: notas_val,
                ejercicios: ejercicios_val,
            };
        },
    };

    return constructor_val;
}
