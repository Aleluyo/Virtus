// IMPORTACIONES
import { rellenar_2 } from './formato_tiempo'; // Dos dígitos para mes y día

// TIPOS
export type Periodo = 'semana' | 'mes' | 'anio';

// VARIABLES
const ms_dia = 864e5; // Milisegundos en un día

// FUNCIONES
// Fecha local a clave "AAAA-MM-DD"
export function clave_fecha(fecha_val: Date)
{
    return `${fecha_val.getFullYear()}-${rellenar_2(fecha_val.getMonth() + 1)}-${rellenar_2(fecha_val.getDate())}`;
}

// Clave "AAAA-MM-DD" a fecha local a medianoche
export function fecha_de_clave(clave_val: string)
{
    const [anio_val, mes_val, dia_val] = clave_val.split('-').map(Number); // Partes de la clave

    return new Date(anio_val, mes_val - 1, dia_val);
}

// Suma (o resta) días a una fecha sin modificarla
export function sumar_dias(fecha_val: Date, dias_val: number)
{
    const copia_fecha = new Date(fecha_val); // Copia para no mutar

    copia_fecha.setDate(copia_fecha.getDate() + dias_val);

    return copia_fecha;
}

// Día de la semana con lunes = 0 y domingo = 6
export function dia_semana(fecha_val: Date)
{
    return (fecha_val.getDay() + 6) % 7;
}

// Lunes de la semana de la fecha
export function lunes_de(fecha_val: Date)
{
    return sumar_dias(fecha_val, -dia_semana(fecha_val));
}

// Hoy a medianoche local
export function obtener_hoy()
{
    const hoy_val = new Date(); // Fecha y hora actuales

    hoy_val.setHours(0, 0, 0, 0);

    return hoy_val;
}

// Días completos entre dos fechas (positivo si la segunda es posterior)
export function dias_entre(desde_val: Date, hasta_val: Date)
{
    return Math.round((hasta_val.getTime() - desde_val.getTime()) / ms_dia);
}

// "mié 14 oct" (formato corto de legacy, sin puntos)
export function formatear_fecha(clave_val: string)
{
    return fecha_de_clave(clave_val).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
}

// "14 oct 2026" (fmtDate del dashboard HYROX de legacy)
export function formatear_fecha_anio(clave_val: string)
{
    return fecha_de_clave(clave_val).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
}

// "miércoles, 14 de octubre"
export function formatear_fecha_larga(fecha_val: Date)
{
    return fecha_val.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
}

// Inicio (incluido) y fin (excluido) de la semana, el mes o el año de la referencia
export function rango_periodo(periodo_val: Periodo, referencia_val: Date): [Date, Date]
{
    // Semana de lunes a lunes
    if (periodo_val === 'semana')
    {
        const inicio_val = lunes_de(referencia_val); // Lunes de la semana

        return [inicio_val, sumar_dias(inicio_val, 7)];
    }

    // Año calendario
    if (periodo_val === 'anio')
    {
        return [new Date(referencia_val.getFullYear(), 0, 1), new Date(referencia_val.getFullYear() + 1, 0, 1)];
    }

    return [new Date(referencia_val.getFullYear(), referencia_val.getMonth(), 1), new Date(referencia_val.getFullYear(), referencia_val.getMonth() + 1, 1)];
}

// "Hoy", "Ayer" o "Hace N d" respecto a hoy
export function hace_cuanto(clave_val: string, hoy_val: Date)
{
    const dias_val = dias_entre(fecha_de_clave(clave_val), hoy_val); // Días transcurridos

    if (dias_val <= 0)
    {
        return 'Hoy';
    }

    return dias_val === 1 ? 'Ayer' : `Hace ${dias_val} d`;
}

// Clave de fecha más reciente de una lista de registros, en un solo recorrido; undefined si está vacía
export function fecha_mas_reciente(registros_val: readonly { fecha: string }[])
{
    let reciente_val: string | undefined; // Mayor fecha encontrada

    // Las claves "AAAA-MM-DD" se comparan como texto
    for (const registro_val of registros_val)
    {
        if (reciente_val === undefined || registro_val.fecha > reciente_val)
        {
            reciente_val = registro_val.fecha;
        }
    }

    return reciente_val;
}
