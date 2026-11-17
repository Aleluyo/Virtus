// IMPORTACIONES
import { cargas_hyrox, estaciones_hyrox } from '@/datos/estaciones_hyrox'; // Estaciones en orden y pesos oficiales
import { clave_fecha, rango_periodo } from './fechas'; // Mes de referencia
import { formatear_ritmo, formatear_tiempo } from './formato_tiempo'; // Tiempos
import type { EstacionHyrox } from '@/datos/estaciones_hyrox'; // Tipo de estación
import type { Carrera, CategoriaHyrox, MetasHyrox, RamaHyrox, Simulacro } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
export type ModoComparacion = 'anterior' | 'pr' | 'objetivo';

export interface FilaComparacion
{
    clave: string;
    nombre: string;
    detalle: string;
    tiempo_seg: number;
    diferencia_seg: number;
    ritmo: string;
    critica?: boolean;
    roxzone_seg?: number;
}

// VARIABLES
export const objetivo_defecto_seg = 4500; // Objetivo de quien no ha definido el suyo: 1:15:00 (el "Sub-1:15h" de legacy)
export const objetivo_minimo_seg = 1200; // 20 minutos
export const objetivo_maximo_seg = 14400; // 4 horas
const split_defecto = 252; // Segundos de un km sin capturar (4:12)
const roxzone_defecto = 32; // Segundos de una transición sin capturar

// Estrategias de ritmo (patrón Strategy): una por tipo de estación, todas con la misma firma.
// Al ser un Record, TypeScript obliga a definir la estrategia de cualquier unidad nueva.
const estrategias_ritmo: Record<EstacionHyrox['unidad'], (estacion_val: EstacionHyrox, segundos_val: number) => string> = {
    erg: (_estacion_val, segundos_val) => formatear_ritmo(segundos_val / 2) + '/500m',
    carry: (estacion_val, segundos_val) => formatear_ritmo(segundos_val / (estacion_val.nombre.includes('200') ? 0.2 : 0.1)) + '/100m',
    body: (estacion_val, segundos_val) => (estacion_val.nombre.includes('Wall') ? Math.round(100 / (segundos_val / 60) * 10) / 10 + ' rep/min' : '—'),
    sled: () => '—',
};

// FUNCIONES
// Pesos oficiales de una categoría y rama; Doubles y Relay usan los de Open
export function cargas_de(categoria_val: CategoriaHyrox, rama_val: RamaHyrox = 'Hombres')
{
    return cargas_hyrox[categoria_val === 'Pro' ? 'Pro' : 'Open'][rama_val];
}

// Texto del peso de una estación para su categoría y rama ("152 kg", "2 × 24 kg"); las que no llevan peso conservan su detalle
export function detalle_estacion(estacion_val: EstacionHyrox, categoria_val: CategoriaHyrox, rama_val: RamaHyrox = 'Hombres')
{
    if (!estacion_val.carga)
    {
        return estacion_val.detalle;
    }

    const kilos_val = cargas_de(categoria_val, rama_val)[estacion_val.carga]; // Peso oficial

    return estacion_val.carga === 'farmers' ? `2 × ${kilos_val} kg` : `${kilos_val} kg`;
}

// Peso oficial de una estación en kg para su categoría y rama (farmers: cada mancuerna); null si la estación no lleva peso
export function carga_estacion(estacion_val: EstacionHyrox, categoria_val: CategoriaHyrox, rama_val: RamaHyrox = 'Hombres')
{
    return estacion_val.carga ? cargas_de(categoria_val, rama_val)[estacion_val.carga] : null;
}

// Estación por su nombre en el catálogo de ejercicios ("Sled push"); undefined si el ejercicio no es una estación de HYROX
export function estacion_de_catalogo(nombre_val: string)
{
    return estaciones_hyrox.find((estacion_val) => estacion_val.catalogo === nombre_val);
}

// Mejor tiempo de una estación en cualquier simulacro o bloque parcial que la incluya; null si nunca la registró
export function mejor_tiempo_estacion(simulacros_val: Simulacro[], estacion_val: EstacionHyrox)
{
    const tiempos_val = simulacros_val.map((simulacro_val) => simulacro_val.tiempos_estaciones[estacion_val.numero - 1]).filter((segundos_val) => segundos_val > 0); // Veces que la hizo

    return tiempos_val.length ? Math.min(...tiempos_val) : null;
}

// Categoría del registro más reciente; Open si no hay registros
export function categoria_reciente(simulacros_val: Simulacro[]): CategoriaHyrox
{
    return simulacros_val.reduce<Simulacro | null>((reciente_val, simulacro_val) => (!reciente_val || simulacro_val.fecha >= reciente_val.fecha ? simulacro_val : reciente_val), null)?.categoria ?? 'Open';
}

// Rama del registro más reciente (para precargar el formulario); Hombres si no hay registros
export function rama_reciente(simulacros_val: Simulacro[]): RamaHyrox
{
    return simulacros_val.reduce<Simulacro | null>((reciente_val, simulacro_val) => (!reciente_val || simulacro_val.fecha >= reciente_val.fecha ? simulacro_val : reciente_val), null)?.rama ?? 'Hombres';
}

// Suma de un arreglo de números
function sumar(lista_val: number[])
{
    return lista_val.reduce((suma_val, valor_val) => suma_val + valor_val, 0);
}

// Tiempo total: estaciones + carrera + Roxzone
export function tiempo_total(simulacro_val: Simulacro)
{
    return sumar(simulacro_val.tiempos_estaciones) + sumar(simulacro_val.splits_carrera) + sumar(simulacro_val.tiempos_roxzone);
}

// ¿Se hizo el tramo? Un tramo sin hacer se guarda en 0
function hecho(segundos_val: number)
{
    return segundos_val > 0;
}

// Número de estaciones con tiempo
export function estaciones_hechas(simulacro_val: Pick<Simulacro, 'tiempos_estaciones'>)
{
    return simulacro_val.tiempos_estaciones.filter(hecho).length;
}

// ¿Es un simulacro completo (las 8 estaciones)? Si no, es un bloque parcial
export function es_completo(simulacro_val: Pick<Simulacro, 'tiempos_estaciones'>)
{
    return simulacro_val.tiempos_estaciones.length === estaciones_hyrox.length && estaciones_hechas(simulacro_val) === estaciones_hyrox.length;
}

// Simulacros de una categoría, del más reciente al más antiguo
export function simulacros_categoria(simulacros_val: Simulacro[], categoria_val: CategoriaHyrox)
{
    return simulacros_val.filter((simulacro_val) => simulacro_val.categoria === categoria_val).sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha));
}

// Simulacro completo con el menor tiempo total; null si no hay (un bloque parcial no cuenta como marca)
export function mejor_simulacro(simulacros_val: Simulacro[])
{
    const completos_val = simulacros_val.filter(es_completo); // Solo los de 8 estaciones

    if (!completos_val.length)
    {
        return null;
    }

    return completos_val.reduce((mejor_val, simulacro_val) => (tiempo_total(simulacro_val) < tiempo_total(mejor_val) ? simulacro_val : mejor_val));
}

// Ritmo de una estación según su tipo (paceStr de legacy); elige la estrategia de su unidad
export function ritmo_estacion(estacion_val: EstacionHyrox, segundos_val: number)
{
    return estrategias_ritmo[estacion_val.unidad](estacion_val, segundos_val);
}

// Fábrica de simulacros (patrón Factory): exige las 8 estaciones con tiempo válido y completa los 8 km y las 8 Roxzone
// que falten con sus valores por defecto. La usan el modal, los datos de ejemplo y las pruebas.
export function crear_simulacro<TipoDatos extends Omit<Simulacro, 'id'>>(datos_val: TipoDatos): TipoDatos
{
    if (datos_val.tiempos_estaciones.length !== estaciones_hyrox.length || datos_val.tiempos_estaciones.some((segundos_val) => !(segundos_val > 0)))
    {
        throw new Error('Un simulacro necesita el tiempo de sus 8 estaciones.');
    }

    return {
        ...datos_val,
        splits_carrera: estaciones_hyrox.map((_estacion_val, indice_val) => (datos_val.splits_carrera[indice_val] > 0 ? datos_val.splits_carrera[indice_val] : split_defecto)),
        tiempos_roxzone: estaciones_hyrox.map((_estacion_val, indice_val) => (datos_val.tiempos_roxzone[indice_val] > 0 ? datos_val.tiempos_roxzone[indice_val] : roxzone_defecto)),
    };
}

// Fábrica de bloques parciales: exige al menos una estación con tiempo y deja en 0 los tramos que no se hicieron.
// Si trae las 8 estaciones es un simulacro completo y se fabrica como tal.
export function crear_bloque<TipoDatos extends Omit<Simulacro, 'id'>>(datos_val: TipoDatos): TipoDatos
{
    const tramos_val = (lista_val: number[]) => estaciones_hyrox.map((_estacion_val, indice_val) => (hecho(lista_val[indice_val]) ? lista_val[indice_val] : 0)); // 8 posiciones; vacías o inválidas en 0
    const estaciones_val = tramos_val(datos_val.tiempos_estaciones); // Estaciones del bloque

    if (!estaciones_val.some(hecho))
    {
        throw new Error('Un bloque necesita el tiempo de al menos una estación.');
    }

    if (estaciones_val.every(hecho))
    {
        return crear_simulacro({ ...datos_val, tiempos_estaciones: estaciones_val });
    }

    return { ...datos_val, tiempos_estaciones: estaciones_val, splits_carrera: tramos_val(datos_val.splits_carrera), tiempos_roxzone: tramos_val(datos_val.tiempos_roxzone) };
}

// Tiempo total objetivo de la categoría; el de por defecto si el atleta no lo ha definido
export function objetivo_categoria(metas_val: MetasHyrox | undefined, categoria_val: CategoriaHyrox)
{
    return metas_val?.[categoria_val] ?? objetivo_defecto_seg;
}

// ¿El tiempo sirve como objetivo? (entero dentro del rango que acepta la base)
export function objetivo_valido(segundos_val: number)
{
    return Number.isInteger(segundos_val) && segundos_val >= objetivo_minimo_seg && segundos_val <= objetivo_maximo_seg;
}

// Referencia de comparación según el modo elegido
export function simulacro_referencia(modo_val: ModoComparacion, ultimo_val: Simulacro, anterior_val: Simulacro | null, record_val: Simulacro | null)
{
    if (modo_val === 'anterior')
    {
        return anterior_val ?? record_val ?? ultimo_val;
    }

    return modo_val === 'pr' ? record_val ?? ultimo_val : ultimo_val;
}

// Filas de la tabla estación por estación (renderTable de legacy).
// Contra el objetivo, el tiempo meta de cada tramo es el de la referencia escalado para que el total dé el objetivo.
export function filas_comparacion(ultimo_val: Simulacro, referencia_val: Simulacro, modo_val: ModoComparacion, objetivo_seg = objetivo_defecto_seg): FilaComparacion[]
{
    const factor_val = modo_val === 'objetivo' ? objetivo_seg / tiempo_total(referencia_val) : 1; // Proporción para llegar al objetivo
    const carrera_seg = sumar(ultimo_val.splits_carrera); // Carrera total
    const filas_val: FilaComparacion[] = [{
        clave: 'RUN',
        nombre: 'Carrera libre (8 × 1 km)',
        detalle: 'Intercalada entre estaciones',
        tiempo_seg: carrera_seg,
        diferencia_seg: carrera_seg - sumar(referencia_val.splits_carrera) * factor_val,
        ritmo: `${formatear_ritmo(carrera_seg / 8)}/km`,
    }]; // Primera fila: la carrera

    // Una fila por estación, con su Roxzone
    estaciones_hyrox.forEach((estacion_val, indice_val) =>
    {
        const segundos_val = ultimo_val.tiempos_estaciones[indice_val]; // Tiempo de la estación

        filas_val.push({
            clave: String(estacion_val.numero).padStart(2, '0'),
            nombre: estacion_val.nombre,
            detalle: detalle_estacion(estacion_val, ultimo_val.categoria, ultimo_val.rama),
            tiempo_seg: segundos_val,
            diferencia_seg: segundos_val - referencia_val.tiempos_estaciones[indice_val] * factor_val,
            ritmo: ritmo_estacion(estacion_val, segundos_val),
            critica: estacion_val.critica,
            roxzone_seg: ultimo_val.tiempos_roxzone[indice_val],
        });
    });

    return filas_val;
}

// "−0:12", "+0:30" o "±0:00"
export function texto_diferencia(diferencia_seg: number)
{
    const signo_val = diferencia_seg < 0 ? '−' : diferencia_seg > 0 ? '+' : '±'; // Signo

    return signo_val + formatear_tiempo(Math.abs(diferencia_seg));
}

// Mejor estación, estación a ajustar y Roxzone promedio (renderVsList de legacy)
export function puntos_fuertes(ultimo_val: Simulacro, anterior_val: Simulacro | null)
{
    const referencia_val = anterior_val ?? ultimo_val; // Contra qué se compara
    const diferencias_val = estaciones_hyrox
        .map((estacion_val, indice_val) => ({ nombre: estacion_val.nombre.split(' ').slice(0, 2).join(' '), diferencia: ultimo_val.tiempos_estaciones[indice_val] - referencia_val.tiempos_estaciones[indice_val] }))
        .sort((a_val, b_val) => a_val.diferencia - b_val.diferencia); // De mejor a peor
    const mejor_val = diferencias_val[0]; // Mayor mejora
    const peor_val = diferencias_val[diferencias_val.length - 1]; // Mayor retroceso

    return [
        { etiqueta: 'Mejor estación', valor: mejor_val.nombre, estilo: mejor_val.diferencia <= 0 ? 'good' : 'warn', insignia: (mejor_val.diferencia <= 0 ? '−' : '+') + formatear_tiempo(Math.abs(mejor_val.diferencia)) },
        { etiqueta: 'Estación a ajustar', valor: peor_val.nombre, estilo: peor_val.diferencia > 0 ? 'warn' : 'good', insignia: (peor_val.diferencia > 0 ? '+' : '−') + formatear_tiempo(Math.abs(peor_val.diferencia)) },
        { etiqueta: 'Roxzone promedio', valor: promedio_roxzone(ultimo_val) + 's por transición', estilo: 'neutral', insignia: ultimo_val.tiempos_roxzone.length + ' Tx' },
    ];
}

// Segundos de Roxzone promedio por transición
export function promedio_roxzone(simulacro_val: Simulacro)
{
    return Math.round(sumar(simulacro_val.tiempos_roxzone) / simulacro_val.tiempos_roxzone.length);
}

// Totales de carrera, estaciones y Roxzone para el donut
export function distribucion_tiempo(simulacro_val: Simulacro)
{
    return {
        carrera: sumar(simulacro_val.splits_carrera),
        estaciones: sumar(simulacro_val.tiempos_estaciones),
        roxzone: sumar(simulacro_val.tiempos_roxzone),
    };
}

// Color de una transición Roxzone: lenta (> 35 s), rápida (≤ 28 s) o normal
export function estado_roxzone(segundos_val: number)
{
    if (segundos_val > 35)
    {
        return 'lenta';
    }

    return segundos_val <= 28 ? 'rapida' : 'normal';
}

// Volumen acumulado en el mes de la fecha de referencia: registros, km de carrera, kilos de sled y metros de ergómetro.
// La distancia suma los km de los simulacros y bloques más los de las carreras sueltas del módulo Running.
// Sleds y ergs solo salen de simulacros y bloques: es lo único que registra el tiempo de cada estación.
export function volumen_mes(simulacros_val: Simulacro[], hoy_val: Date, carreras_val: Carrera[] = [])
{
    const [inicio_val, fin_val] = rango_periodo('mes', hoy_val).map(clave_fecha); // Primer día del mes y del siguiente
    const del_mes = simulacros_val.filter((simulacro_val) => simulacro_val.fecha >= inicio_val && simulacro_val.fecha < fin_val); // Simulacros y bloques del mes
    const carreras_mes = carreras_val.filter((carrera_val) => carrera_val.fecha >= inicio_val && carrera_val.fecha < fin_val && carrera_val.km > 0); // Carreras sueltas del mes
    const volumen_val = { registros: del_mes.length, carrera_km: 0, km_simulacros: 0, carreras: carreras_mes.length, km_carreras: 0, sled_kg: 0, erg_m: 0 }; // Acumulado

    // Cada registro suma solo lo que se hizo: un km por split y la carga o los metros de cada estación con tiempo
    for (const simulacro_val of del_mes)
    {
        volumen_val.km_simulacros = volumen_val.km_simulacros + simulacro_val.splits_carrera.filter(hecho).length;

        const cargas_val = cargas_de(simulacro_val.categoria, simulacro_val.rama); // Pesos de ese registro

        estaciones_hyrox.forEach((estacion_val, indice_val) =>
        {
            if (hecho(simulacro_val.tiempos_estaciones[indice_val]))
            {
                volumen_val.sled_kg = volumen_val.sled_kg + (estacion_val.sled && estacion_val.carga ? cargas_val[estacion_val.carga] : 0);
                volumen_val.erg_m = volumen_val.erg_m + (estacion_val.metros_erg ?? 0);
            }
        });
    }

    volumen_val.km_carreras = Math.round(carreras_mes.reduce((suma_val, carrera_val) => suma_val + carrera_val.km, 0) * 100) / 100;
    volumen_val.carrera_km = Math.round((volumen_val.km_simulacros + volumen_val.km_carreras) * 100) / 100;

    return volumen_val;
}

// Kilómetros con un decimal solo si lo tienen ("16", "23.3")
export function texto_km(km_val: number)
{
    return km_val.toLocaleString('es-MX', { minimumFractionDigits: km_val % 1 ? 1 : 0, maximumFractionDigits: 1 });
}

// Registros de la categoría (todos) y, de los simulacros completos (lista), el último, el anterior y el récord (filtered, getLast, getPrev y getPR de legacy)
export function datos_categoria(simulacros_val: Simulacro[], categoria_val: CategoriaHyrox)
{
    const todos_val = simulacros_categoria(simulacros_val, categoria_val); // Simulacros y bloques parciales, del más reciente al más antiguo
    const lista_val = todos_val.filter(es_completo); // Solo los completos: los únicos que se comparan entre sí

    return { todos: todos_val, lista: lista_val, ultimo: lista_val[0] ?? null, anterior: lista_val[1] ?? null, record: mejor_simulacro(lista_val) };
}

// Simulacros completos anteriores al indicado en su categoría (fecha previa; mismo día cuenta si se registró antes en la lista)
function anteriores_de(simulacros_val: Simulacro[], simulacro_val: Simulacro)
{
    return simulacros_val.filter((item_val) => item_val.id !== simulacro_val.id && item_val.categoria === simulacro_val.categoria && es_completo(item_val) && item_val.fecha <= simulacro_val.fecha);
}

// Estaciones de un simulacro completo claramente más lentas que la mejor marca previa de esa estación en su categoría:
// al menos 10 s y 5 % más lentas. Es el equivalente de HYROX al "peso no logrado" de fuerza.
export function estaciones_mas_lentas(simulacros_val: Simulacro[], simulacro_val: Simulacro)
{
    const previos_val = anteriores_de(simulacros_val, simulacro_val); // Contra qué se compara

    if (!es_completo(simulacro_val) || !previos_val.length)
    {
        return [];
    }

    return estaciones_hyrox.flatMap((estacion_val, indice_val) =>
    {
        const tiempo_val = simulacro_val.tiempos_estaciones[indice_val]; // Tiempo actual
        const mejor_val = Math.min(...previos_val.map((previo_val) => previo_val.tiempos_estaciones[indice_val])); // Mejor marca previa
        const diferencia_val = tiempo_val - mejor_val; // Segundos de más

        return diferencia_val >= 10 && diferencia_val >= mejor_val * 0.05 ? [{ estacion: estacion_val, tiempo_seg: tiempo_val, mejor_seg: mejor_val, diferencia_seg: diferencia_val }] : [];
    });
}

// Diferencia del total contra el simulacro completo anterior de su categoría; null si es el primero o es parcial
export function delta_contra_anterior(simulacros_val: Simulacro[], simulacro_val: Simulacro)
{
    const previos_val = anteriores_de(simulacros_val, simulacro_val).sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha)); // Del más reciente al más antiguo

    return es_completo(simulacro_val) && previos_val.length ? tiempo_total(simulacro_val) - tiempo_total(previos_val[0]) : null;
}

// Qué tan cerca está el atleta de su objetivo: su mejor simulacro completo de los últimos 28 días contra el objetivo de esa
// categoría, en %, con 100 como máximo (100 = lo logró). null si no hay simulacros completos en ese periodo.
export function cumplimiento_hyrox(simulacros_val: Simulacro[], metas_val: MetasHyrox | undefined, hoy_val: Date, dias_val = 28)
{
    const desde_val = clave_fecha(new Date(hoy_val.getFullYear(), hoy_val.getMonth(), hoy_val.getDate() - dias_val)); // Primer día que cuenta
    const recientes_val = simulacros_val.filter((simulacro_val) => es_completo(simulacro_val) && simulacro_val.fecha >= desde_val); // Del periodo
    const mejor_val = mejor_simulacro(recientes_val); // Mejor del periodo

    return mejor_val ? Math.min(100, Math.round(objetivo_categoria(metas_val, mejor_val.categoria) / tiempo_total(mejor_val) * 100)) : null;
}
