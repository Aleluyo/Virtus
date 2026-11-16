// IMPORTACIONES
import { distancias_carrera, horas_maximas, km_maximos, ritmo_minimo_seg } from '@/datos/running'; // Distancias y límites de captura
import { capitalizar, formatear_numero, normalizar } from './formato'; // Formato de texto
import { clave_fecha, dias_entre, fecha_de_clave, formatear_fecha, formatear_fecha_larga, lunes_de, rango_periodo, sumar_dias } from './fechas'; // Fechas
import { formatear_tiempo } from './formato_tiempo'; // Tiempos
import { dia_plan } from './calculos_entrenamiento'; // Plan semanal
import type { Carrera, CarreraProgramada, Disciplina, MetaCarrera, SesionHistorial, TipoCarrera } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
export interface SumaCarreras
{
    cantidad: number;
    km: number;
    tiempo_seg: number;
    calorias: number;
}

export interface MejorTiempo
{
    carrera: Carrera;
    estimado_seg: number;
}

export interface ProgresoMeta
{
    actual: number | null;
    porcentaje: number;
    cumplida: boolean;
    faltan?: number;
    dias_restantes?: number;
    mejor?: MejorTiempo;
}

export interface ProximaCarrera
{
    clave: string;
    titulo: string;
    detalle: string;
    propia: boolean;
    cuando: string;
}

export interface PuntoTiempo
{
    id: string;
    fecha: string;
    segundos: number; // Tiempo estimado en la distancia elegida
    km: number; // Distancia real de la carrera
    titulo: string;
}

export interface DatosCarreraValidar
{
    fecha: string;
    km: number;
    tiempo_seg: number;
    calorias: string;
    pulso: string;
}

export interface ErrorValidacion
{
    campo: 'fecha' | 'km' | 'tiempo' | 'calorias' | 'pulso';
    mensaje: string;
}

// FUNCIONES
// Ritmo "m:ss" o "—" sin distancia (paceOf de legacy)
export function texto_ritmo(tiempo_seg: number, distancia_km: number)
{
    return distancia_km > 0 ? formatear_tiempo(tiempo_seg / distancia_km) : '—';
}

// Velocidad media en km/h
export function calc_velocidad(distancia_km: number, tiempo_seg: number)
{
    return tiempo_seg > 0 ? distancia_km / (tiempo_seg / 3600) : 0;
}

// Calorías aproximadas con el peso del perfil (70 kg si no hay)
export function calc_calorias(distancia_km: number, peso_kg: number | undefined)
{
    return Math.round((peso_kg || 70) * distancia_km * 1.03);
}

// Tiempo proyectado a otra distancia manteniendo el ritmo
export function proyectar_tiempo(ritmo_seg: number, distancia_km: number)
{
    return ritmo_seg * distancia_km;
}

// Tipo de carrera a partir del título del plan
export function tipo_desde_titulo(titulo_val: string): TipoCarrera
{
    if (/Series/.test(titulo_val))
    {
        return 'Series';
    }

    if (/Tirada/.test(titulo_val))
    {
        return 'Tirada larga';
    }

    if (/ritmo|Tempo/i.test(titulo_val))
    {
        return 'Tempo';
    }

    return /Rodaje/.test(titulo_val) ? 'Rodaje' : 'Libre';
}

// Kilómetros escritos en el detalle del plan ("8 km · zona 2" → 8)
export function km_de_detalle(detalle_val: string)
{
    const coincidencia_val = /([\d.]+)\s*km/.exec(detalle_val || ''); // Número antes de "km"

    return coincidencia_val ? Number(coincidencia_val[1]) : null;
}

// Carreras con fecha dentro de [inicio, fin)
export function carreras_entre(carreras_val: Carrera[], inicio_val: Date, fin_val: Date)
{
    return carreras_val.filter((carrera_val) =>
    {
        const fecha_val = fecha_de_clave(carrera_val.fecha); // Fecha de la carrera

        return fecha_val >= inicio_val && fecha_val < fin_val;
    });
}

// Totales de una lista de carreras
export function sumar_carreras(carreras_val: Carrera[]): SumaCarreras
{
    return {
        cantidad: carreras_val.length,
        km: Math.round(carreras_val.reduce((suma_val, carrera_val) => suma_val + carrera_val.km, 0) * 100) / 100,
        tiempo_seg: carreras_val.reduce((suma_val, carrera_val) => suma_val + carrera_val.tiempo_seg, 0),
        calorias: carreras_val.reduce((suma_val, carrera_val) => suma_val + (carrera_val.calorias || 0), 0),
    };
}

// Carreras de la más reciente a la más antigua
export function carreras_ordenadas(carreras_val: Carrera[])
{
    return carreras_val.slice().sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha) || String(b_val.id).localeCompare(String(a_val.id)));
}

// Mejor tiempo estimado en una distancia, con carreras de al menos el 98 % de ella (bestFor de legacy)
export function mejor_tiempo_distancia(carreras_val: Carrera[], distancia_km: number): MejorTiempo | null
{
    const candidatas_val = carreras_val.filter((carrera_val) => carrera_val.km >= distancia_km * 0.98 && carrera_val.tiempo_seg > 0); // Carreras válidas

    if (!candidatas_val.length)
    {
        return null;
    }

    return candidatas_val
        .map((carrera_val) => ({ carrera: carrera_val, estimado_seg: carrera_val.tiempo_seg / carrera_val.km * distancia_km }))
        .sort((a_val, b_val) => a_val.estimado_seg - b_val.estimado_seg)[0];
}

// Nombre de una distancia ("Media maratón" o "7.5 km")
export function nombre_distancia(distancia_km: number)
{
    return distancias_carrera.find(([km_val]) => km_val === distancia_km)?.[1] ?? `${formatear_numero(distancia_km, 1)} km`;
}

// Tiempos estimados de las últimas salidas en una distancia, de la más antigua a la más reciente.
// Se usan las carreras de al menos el 98 % de la distancia, estimando las más largas a ritmo constante
// (mismo criterio que mejor_tiempo_distancia); el máximo evita saturar la gráfica.
export function evolucion_tiempos(carreras_val: Carrera[], distancia_km: number, maximo_val = 12): PuntoTiempo[]
{
    const limite_val = Math.max(1, Math.trunc(maximo_val)); // Puntos visibles

    return carreras_val
        .filter((carrera_val) => carrera_val.km >= distancia_km * 0.98 && carrera_val.tiempo_seg > 0) // Distancia comparable
        .sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha) || String(a_val.id).localeCompare(String(b_val.id))) // De la más antigua a la más reciente
        .slice(-limite_val) // Solo las últimas salidas
        .map((carrera_val) => ({
            id: carrera_val.id,
            fecha: carrera_val.fecha,
            segundos: carrera_val.tiempo_seg / carrera_val.km * distancia_km,
            km: carrera_val.km,
            titulo: carrera_val.titulo,
        }));
}

// Avance de una meta (goalProgress de legacy)
export function progreso_meta(meta_val: MetaCarrera, carreras_val: Carrera[], hoy_val: Date): ProgresoMeta
{
    // Meta de tiempo en una distancia
    if (meta_val.clase === 'tiempo')
    {
        const mejor_val = mejor_tiempo_distancia(carreras_val, meta_val.distancia ?? 5); // Mejor marca

        if (!mejor_val)
        {
            return { actual: null, porcentaje: 0, cumplida: false };
        }

        return {
            actual: mejor_val.estimado_seg,
            mejor: mejor_val,
            porcentaje: Math.min(100, meta_val.objetivo / mejor_val.estimado_seg * 100),
            cumplida: mejor_val.estimado_seg <= meta_val.objetivo,
        };
    }

    const [inicio_val, fin_val] = rango_periodo(meta_val.periodo ?? 'semana', hoy_val); // Periodo de la meta
    const suma_val = sumar_carreras(carreras_entre(carreras_val, inicio_val, fin_val)); // Totales del periodo
    const actual_val = meta_val.clase === 'km' ? suma_val.km : suma_val.cantidad; // Avance

    return {
        actual: actual_val,
        porcentaje: Math.min(100, actual_val / meta_val.objetivo * 100),
        cumplida: actual_val >= meta_val.objetivo,
        faltan: Math.max(0, meta_val.objetivo - actual_val),
        dias_restantes: dias_entre(hoy_val, fin_val),
    };
}

// Texto de una meta (goalLabel de legacy)
export function etiqueta_meta(meta_val: MetaCarrera)
{
    const periodo_val = meta_val.periodo === 'semana' ? 'esta semana' : 'este mes'; // Periodo en texto

    if (meta_val.clase === 'km')
    {
        return `Correr ${formatear_numero(meta_val.objetivo, meta_val.objetivo % 1 ? 1 : 0)} km ${periodo_val}`;
    }

    if (meta_val.clase === 'carreras')
    {
        return `${meta_val.objetivo} carrera${meta_val.objetivo > 1 ? 's' : ''} ${periodo_val}`;
    }

    return `${nombre_distancia(meta_val.distancia ?? 5)} en ${formatear_tiempo(meta_val.objetivo)}`;
}

// Metas iniciales de un atleta (km semanal, km mensual y tiempo en 5 km)
export function metas_iniciales(disciplina_val: Disciplina, carreras_val: Carrera[], crear_id: (prefijo_val: string) => string): MetaCarrera[]
{
    const mejor_5k = mejor_tiempo_distancia(carreras_val, 5); // Mejor 5 km actual
    const corredor_val = disciplina_val === 'Running'; // Metas más altas si corre

    return [
        { id: crear_id('g'), clase: 'km', periodo: 'semana', objetivo: corredor_val ? 25 : 15 },
        { id: crear_id('g'), clase: 'km', periodo: 'mes', objetivo: corredor_val ? 100 : 40 },
        { id: crear_id('g'), clase: 'tiempo', distancia: 5, objetivo: mejor_5k ? Math.floor(mejor_5k.estimado_seg * 0.97 / 15) * 15 : 1800 },
    ];
}

// "Hoy", "Mañana" o "Jueves, 15 de octubre"
export function etiqueta_cuando(fecha_val: Date, hoy_val: Date)
{
    const dias_val = dias_entre(hoy_val, fecha_val); // Días hacia adelante

    if (dias_val === 0)
    {
        return 'Hoy';
    }

    return dias_val === 1 ? 'Mañana' : capitalizar(formatear_fecha_larga(fecha_val));
}

// Siguientes carreras: programadas por el atleta o del plan semanal (upcoming de legacy)
export function proximas_carreras(carreras_val: Carrera[], programadas_val: CarreraProgramada[], disciplina_val: Disciplina, hoy_val: Date, cantidad_val = 3)
{
    const resultado_val: ProximaCarrera[] = []; // Lista de próximas

    // Recorre hasta 60 días hacia adelante
    for (let indice_val = 0; indice_val < 60 && resultado_val.length < cantidad_val; indice_val++)
    {
        const fecha_val = sumar_dias(hoy_val, indice_val); // Día revisado
        const clave_val = clave_fecha(fecha_val); // Clave del día

        // Un día con carrera registrada ya no cuenta como próxima salida
        if (carreras_val.some((carrera_val) => carrera_val.fecha === clave_val))
        {
            continue;
        }

        const programada_val = programadas_val.find((programada_item) => programada_item.fecha === clave_val); // Carrera propia ese día

        if (programada_val)
        {
            resultado_val.push({
                clave: clave_val,
                titulo: programada_val.titulo,
                detalle: [programada_val.tipo, programada_val.km ? `${formatear_numero(programada_val.km, 1)} km` : '', programada_val.notas].filter(Boolean).join(' · '),
                propia: true,
                cuando: etiqueta_cuando(fecha_val, hoy_val),
            });

            continue;
        }

        const [tipo_val, titulo_val, detalle_val] = dia_plan(disciplina_val, fecha_val); // Día del plan

        if (tipo_val === 'running')
        {
            resultado_val.push({ clave: clave_val, titulo: titulo_val, detalle: detalle_val, propia: false, cuando: etiqueta_cuando(fecha_val, hoy_val) });
        }
    }

    return resultado_val;
}

// Semanas activas seguidas, mejor racha y tira de 12 semanas (weekStreaks de legacy)
export function rachas_semanales(carreras_val: Carrera[], hoy_val: Date)
{
    const semanas_val = new Set(carreras_val.map((carrera_val) => clave_fecha(lunes_de(fecha_de_clave(carrera_val.fecha))))); // Lunes con carreras
    const lunes_hoy = lunes_de(hoy_val); // Semana actual
    let semana_val = semanas_val.has(clave_fecha(lunes_hoy)) ? lunes_hoy : sumar_dias(lunes_hoy, -7); // Semana que se revisa
    let actual_val = 0; // Racha actual

    // Cuenta semanas seguidas hacia atrás
    while (semanas_val.has(clave_fecha(semana_val)))
    {
        actual_val = actual_val + 1;
        semana_val = sumar_dias(semana_val, -7);
    }

    let mejor_val = 0; // Mejor racha
    let seguidas_val = 0; // Racha en curso al recorrer
    let previa_val: Date | null = null; // Semana anterior recorrida

    // Recorre las semanas en orden
    for (const clave_val of [...semanas_val].sort())
    {
        seguidas_val = previa_val && clave_fecha(sumar_dias(previa_val, 7)) === clave_val ? seguidas_val + 1 : 1;
        mejor_val = Math.max(mejor_val, seguidas_val);
        previa_val = fecha_de_clave(clave_val);
    }

    const tira_val = Array.from({ length: 12 }, (_, indice_val) =>
    {
        const lunes_val = sumar_dias(lunes_hoy, -(11 - indice_val) * 7); // Lunes de esa semana
        const suma_val = sumar_carreras(carreras_entre(carreras_val, lunes_val, sumar_dias(lunes_val, 7))); // Totales de la semana

        return { lunes: lunes_val, suma: suma_val, activa: suma_val.cantidad > 0, actual: indice_val === 11 };
    });

    return { actual: actual_val, mejor: mejor_val, tira: tira_val, semana_activa: semanas_val.has(clave_fecha(lunes_hoy)) };
}

// Los diez logros: [nombre, descripción, desbloqueado, avance] (achievements de legacy)
export function calc_logros(carreras_val: Carrera[], metas_val: MetaCarrera[], hoy_val: Date): [string, string, boolean, string][]
{
    const total_km = carreras_val.reduce((suma_val, carrera_val) => suma_val + carrera_val.km, 0); // Km acumulados
    const maximo_km = carreras_val.reduce((maximo_val, carrera_val) => Math.max(maximo_val, carrera_val.km), 0); // Carrera más larga
    const rachas_val = rachas_semanales(carreras_val, hoy_val); // Rachas semanales
    const cumplidas_val = metas_val.filter((meta_val) => progreso_meta(meta_val, carreras_val, hoy_val).cumplida).length; // Metas cumplidas

    // "x / y km" sin pasarse del objetivo
    function avance_km(valor_val: number, objetivo_val: number)
    {
        return `${formatear_numero(Math.min(valor_val, objetivo_val), 1)} / ${formatear_numero(objetivo_val, objetivo_val % 1 ? 1 : 0)} km`;
    }

    return [
        ['Primera carrera', 'Registra tu primera salida.', carreras_val.length >= 1, `${Math.min(carreras_val.length, 1)} / 1`],
        ['5 km de una', 'Una salida de 5 km o más.', maximo_km >= 5, avance_km(maximo_km, 5)],
        ['10 km de una', 'Una salida de 10 km o más.', maximo_km >= 10, avance_km(maximo_km, 10)],
        ['Media maratón', 'Una salida de 21.1 km.', maximo_km >= 21.0975, avance_km(maximo_km, 21.1)],
        ['50 km', '50 km acumulados.', total_km >= 50, avance_km(total_km, 50)],
        ['100 km', '100 km acumulados.', total_km >= 100, avance_km(total_km, 100)],
        ['250 km', '250 km acumulados.', total_km >= 250, avance_km(total_km, 250)],
        ['Constante', '4 semanas activas seguidas.', rachas_val.mejor >= 4, `${Math.min(rachas_val.mejor, 4)} / 4 semanas`],
        ['Imparable', '12 semanas activas seguidas.', rachas_val.mejor >= 12, `${Math.min(rachas_val.mejor, 12)} / 12 semanas`],
        ['Meta cumplida', 'Completa una de tus metas.', cumplidas_val > 0, cumplidas_val ? `${cumplidas_val} cumplida${cumplidas_val > 1 ? 's' : ''}` : '0 / 1'],
    ];
}

// Valida los datos del formulario de carrera; null si todo está bien
export function validar_carrera(datos_val: DatosCarreraValidar, clave_hoy: string): ErrorValidacion | null
{
    const fecha_val = fecha_de_clave(datos_val.fecha); // Fecha normalizada

    if (!/^\d{4}-\d{2}-\d{2}$/.test(datos_val.fecha) || clave_fecha(fecha_val) !== datos_val.fecha || datos_val.fecha > clave_hoy)
    {
        return { campo: 'fecha', mensaje: 'Elige una fecha de hoy o anterior.' };
    }

    if (!(datos_val.km > 0 && datos_val.km <= km_maximos))
    {
        return { campo: 'km', mensaje: `Escribe la distancia en km (0.1 a ${formatear_numero(km_maximos, 0)}).` };
    }

    if (!(datos_val.tiempo_seg > 0 && datos_val.tiempo_seg <= horas_maximas * 3600))
    {
        return { campo: 'tiempo', mensaje: `Escribe el tiempo: minutos y segundos entre 0 y 59, hasta ${horas_maximas} horas.` };
    }

    // Más rápido que 2:00 /km no es realista
    if (datos_val.tiempo_seg / datos_val.km < ritmo_minimo_seg)
    {
        return { campo: 'tiempo', mensaje: 'Ese ritmo es más rápido que 2:00 /km. Revisa distancia y tiempo.' };
    }

    if (datos_val.calorias !== '' && !(Number(datos_val.calorias) >= 0 && Number(datos_val.calorias) <= 10000))
    {
        return { campo: 'calorias', mensaje: 'Revisa las calorías (0 a 10,000).' };
    }

    if (datos_val.pulso !== '' && !(Number(datos_val.pulso) >= 40 && Number(datos_val.pulso) <= 230))
    {
        return { campo: 'pulso', mensaje: 'Revisa el pulso (40 a 230 lpm).' };
    }

    return null;
}

// Sesión del historial que acompaña a una carrera (runHist de legacy)
export function carrera_a_historial(carrera_val: Carrera): SesionHistorial
{
    return {
        fecha: carrera_val.fecha,
        tipo: 'Running',
        titulo: carrera_val.titulo,
        duracion_min: Math.max(1, Math.round(carrera_val.tiempo_seg / 60)),
        km: carrera_val.km,
        tiempo_seg: carrera_val.tiempo_seg,
        pulso: carrera_val.pulso || 0,
        sensaciones: carrera_val.sensaciones || 8,
        id_carrera: carrera_val.id,
    };
}

// Rango [inicio, fin) de un periodo de la bitácora; null para "todo" (logRange de legacy)
export function rango_bitacora(periodo_val: string, hoy_val: Date): [Date, Date] | null
{
    if (periodo_val === 'semana' || periodo_val === 'mes' || periodo_val === 'anio')
    {
        return rango_periodo(periodo_val, hoy_val);
    }

    if (periodo_val === '30' || periodo_val === '90')
    {
        return [sumar_dias(hoy_val, -(Number(periodo_val) - 1)), sumar_dias(hoy_val, 1)];
    }

    return null;
}

// Carreras de la bitácora con búsqueda, periodo, tipo y orden (filteredRuns de legacy)
export function filtrar_bitacora(carreras_val: Carrera[], busqueda_val: string, periodo_val: string, tipo_val: string, orden_val: string, direccion_val: number, hoy_val: Date)
{
    const palabras_val = normalizar(busqueda_val.trim()).split(/\s+/).filter(Boolean); // Palabras buscadas
    const rango_val = rango_bitacora(periodo_val, hoy_val); // Periodo elegido
    const valor_orden: Record<string, (carrera_val: Carrera) => number | string> = {
        fecha: (carrera_val) => carrera_val.fecha,
        km: (carrera_val) => carrera_val.km,
        tiempo: (carrera_val) => carrera_val.tiempo_seg,
        ritmo: (carrera_val) => carrera_val.tiempo_seg / carrera_val.km,
        calorias: (carrera_val) => carrera_val.calorias,
    }; // Valor por el que se ordena

    return carreras_val.filter((carrera_val) =>
    {
        if (tipo_val !== 'Todos' && carrera_val.tipo !== tipo_val)
        {
            return false;
        }

        const fecha_val = fecha_de_clave(carrera_val.fecha); // Fecha de la carrera

        if (rango_val && (fecha_val < rango_val[0] || fecha_val >= rango_val[1]))
        {
            return false;
        }

        if (!palabras_val.length)
        {
            return true;
        }

        const texto_val = normalizar([
            carrera_val.titulo,
            carrera_val.tipo,
            carrera_val.notas,
            carrera_val.fecha,
            formatear_fecha(carrera_val.fecha),
            fecha_val.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }),
            fecha_val.toLocaleDateString('es-MX'),
        ].join(' ')); // Texto donde se busca

        return palabras_val.every((palabra_val) => texto_val.includes(palabra_val));
    }).sort((a_val, b_val) =>
    {
        const valor_a = valor_orden[orden_val](a_val); // Valor de A
        const valor_b = valor_orden[orden_val](b_val); // Valor de B
        const comparacion_val = valor_a < valor_b ? -1 : valor_a > valor_b ? 1 : 0; // -1, 0 o 1

        return comparacion_val * direccion_val || b_val.fecha.localeCompare(a_val.fecha);
    });
}

// Totales de un mes "AAAA-MM" con ritmo y carrera más larga (mStats de legacy)
export function estadisticas_mes(carreras_val: Carrera[], clave_mes: string)
{
    const [anio_val, mes_val] = clave_mes.split('-').map(Number); // Año y mes
    const inicio_val = new Date(anio_val, mes_val - 1, 1); // Primer día
    const lista_val = carreras_entre(carreras_val, inicio_val, new Date(anio_val, mes_val, 1)); // Carreras del mes
    const suma_val = sumar_carreras(lista_val); // Totales

    return {
        ...suma_val,
        ritmo: suma_val.km ? suma_val.tiempo_seg / suma_val.km : null,
        mas_larga: lista_val.reduce((maximo_val, carrera_val) => Math.max(maximo_val, carrera_val.km), 0),
    };
}

// Veredicto de una métrica entre dos periodos: [texto, estilo] (verdict de legacy)
export function veredicto(actual_val: number | null, previo_val: number | null, direccion_val: number): [string, string]
{
    if (actual_val == null || previo_val == null || (!actual_val && !previo_val))
    {
        return ['Sin datos', 'neutral'];
    }

    const relativo_val = previo_val ? (actual_val - previo_val) / previo_val : 1; // Cambio relativo

    if (Math.abs(relativo_val) < 0.03)
    {
        return ['Estable', 'neutral'];
    }

    return relativo_val * direccion_val > 0 ? ['Mejora', 'good'] : ['Retroceso', 'warn'];
}

// Meses "AAAA-MM" del actual hacia atrás hasta la primera carrera; siempre al menos dos (months de legacy)
export function meses_analisis(carreras_val: Carrera[], hoy_val: Date)
{
    const clave_hoy = clave_fecha(hoy_val); // Hoy como clave
    const primera_val = carreras_val.reduce((minimo_val, carrera_val) => (carrera_val.fecha < minimo_val ? carrera_val.fecha : minimo_val), clave_hoy).slice(0, 7); // Mes de la primera carrera
    const meses_val: string[] = []; // Lista de meses

    // Del mes actual hacia atrás
    for (let fecha_val = new Date(hoy_val.getFullYear(), hoy_val.getMonth(), 1); clave_fecha(fecha_val).slice(0, 7) >= primera_val; fecha_val = new Date(fecha_val.getFullYear(), fecha_val.getMonth() - 1, 1))
    {
        meses_val.push(clave_fecha(fecha_val).slice(0, 7));
    }

    if (meses_val.length < 2)
    {
        meses_val.push(clave_fecha(new Date(hoy_val.getFullYear(), hoy_val.getMonth() - 1, 1)).slice(0, 7));
    }

    return meses_val;
}

// Últimas 4 semanas contra las 4 anteriores, con veredicto por métrica y un consejo (trend y advice de legacy)
export function tendencia_4_semanas(carreras_val: Carrera[], hoy_val: Date)
{
    const inicio_actual = sumar_dias(hoy_val, -27); // Inicio de las últimas 4 semanas
    const lista_actual = carreras_entre(carreras_val, inicio_actual, sumar_dias(hoy_val, 1)); // Carreras recientes
    const lista_previa = carreras_entre(carreras_val, sumar_dias(hoy_val, -55), inicio_actual); // Carreras anteriores
    const actual_val = sumar_carreras(lista_actual); // Totales recientes
    const previa_val = sumar_carreras(lista_previa); // Totales anteriores

    // Carrera más larga de una lista
    function mas_larga(lista_val: Carrera[])
    {
        return lista_val.reduce((maximo_val, carrera_val) => Math.max(maximo_val, carrera_val.km), 0);
    }

    const filas_val: [string, number | null, number | null, (valor_val: number) => string, number][] = [
        ['Km por semana', actual_val.km / 4, previa_val.km / 4, (valor_val) => formatear_numero(valor_val, 1) + ' km', 1],
        ['Carreras por semana', actual_val.cantidad / 4, previa_val.cantidad / 4, (valor_val) => formatear_numero(valor_val, 1), 1],
        ['Ritmo medio', actual_val.km ? actual_val.tiempo_seg / actual_val.km : null, previa_val.km ? previa_val.tiempo_seg / previa_val.km : null, (valor_val) => formatear_tiempo(valor_val) + ' /km', -1],
        ['Distancia media', actual_val.cantidad ? actual_val.km / actual_val.cantidad : null, previa_val.cantidad ? previa_val.km / previa_val.cantidad : null, (valor_val) => formatear_numero(valor_val, 1) + ' km', 1],
        ['Carrera más larga', mas_larga(lista_actual), mas_larga(lista_previa), (valor_val) => formatear_numero(valor_val, 1) + ' km', 1],
    ]; // [métrica, actual, previa, formato, dirección]
    const tendencia_val = filas_val.map(([etiqueta_val, actual_fila, previa_fila, formato_val, direccion_val]) => ({
        etiqueta: etiqueta_val,
        actual: actual_fila,
        previa: previa_fila,
        formato: formato_val,
        veredicto: veredicto(actual_fila, previa_fila, direccion_val),
    }));
    const cambio_km = previa_val.km ? (actual_val.km - previa_val.km) / previa_val.km : 0; // Cambio de volumen
    const estilo_ritmo = tendencia_val[2].veredicto[1]; // Veredicto del ritmo
    let consejo_val = 'Mantienes un volumen estable. Suma una sesión de series para seguir progresando.'; // Consejo

    if (cambio_km > 0.25)
    {
        consejo_val = 'Subiste el volumen más de 25 %. Aumenta como máximo 10 % por semana para evitar lesiones.';
    }
    else if (cambio_km < -0.25)
    {
        consejo_val = 'Tu volumen bajó. Si no fue planeado, retoma esta semana con un rodaje suave.';
    }
    else if (estilo_ritmo === 'good')
    {
        consejo_val = 'Tu ritmo mejora con un volumen estable. Buen momento para fijar una meta de tiempo.';
    }
    else if (estilo_ritmo === 'warn')
    {
        consejo_val = 'Tu ritmo bajó. Revisa descanso y suma una sesión de series a la semana.';
    }

    return {
        filas: tendencia_val,
        mejoras: tendencia_val.filter((fila_val) => fila_val.veredicto[1] === 'good').length,
        retrocesos: tendencia_val.filter((fila_val) => fila_val.veredicto[1] === 'warn').length,
        consejo: consejo_val,
    };
}

// Ritmo medio de cada una de las últimas 12 semanas; null si no corrió (pts de paceChart en legacy)
export function ritmo_12_semanas(carreras_val: Carrera[], hoy_val: Date)
{
    const lunes_hoy = lunes_de(hoy_val); // Semana actual

    return Array.from({ length: 12 }, (_, indice_val) =>
    {
        const lunes_val = sumar_dias(lunes_hoy, -(11 - indice_val) * 7); // Lunes de esa semana
        const suma_val = sumar_carreras(carreras_entre(carreras_val, lunes_val, sumar_dias(lunes_val, 7))); // Totales de la semana

        return { lunes: lunes_val, ritmo: suma_val.km ? suma_val.tiempo_seg / suma_val.km : null, cantidad: suma_val.cantidad };
    });
}
