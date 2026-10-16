// IMPORTACIONES
import { ejercicios_inferior, ejercicios_superior, encabezados_split, factores_nivel, planes_semanales } from '@/datos/plantillas_rutina'; // Plantillas de VIRTUS
import { maquinas } from '@/datos/maquinas'; // Ejercicios del escáner
import { clave_fecha, dia_semana, dias_entre, fecha_de_clave, sumar_dias } from './fechas'; // Fechas
import { formatear_kg, formatear_numero, primer_entero } from './formato'; // Formato de texto
import { redondear_2_5 } from './numeros'; // Redondeo a discos
import type { Borrador, DiaPlan, Disciplina, EjercicioBorrador, EjercicioRegistrado, Nivel, SesionHistorial, UltimaVez, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
export interface EjercicioPlantilla
{
    nombre: string;
    series: number;
    reps: number;
    peso: number;
}

export interface ResumenSesion
{
    ejercicios: number;
    ejercicios_completos: number;
    series_totales: number;
    series_hechas: number;
    volumen: number;
}

export interface ResultadoEjercicio
{
    peso_asignado: number;
    reps_objetivo: number;
    peso_usado: number;
    series: number;
    series_cumplidas: number;
    logrado: boolean;
}

// FUNCIONES
// Plan semanal de la disciplina (Hipertrofia si no hay)
export function plan_de(disciplina_val: Disciplina | undefined)
{
    return planes_semanales[disciplina_val ?? 'Hipertrofia'] ?? planes_semanales.Hipertrofia;
}

// Día del plan que toca en una fecha
export function dia_plan(disciplina_val: Disciplina | undefined, fecha_val: Date): DiaPlan
{
    return plan_de(disciplina_val)[dia_semana(fecha_val)];
}

// "3 × 10 · 80 kg"
export function texto_ultima_vez(ultima_val: UltimaVez)
{
    return `${ultima_val.series} × ${ultima_val.reps} · ${formatear_numero(ultima_val.peso, ultima_val.peso % 1 ? 1 : 0)} kg`;
}

// Ejercicios de la plantilla para un título de sesión, con cargas según el nivel (workoutFor de legacy)
export function ejercicios_para(titulo_val: string, disciplina_val: Disciplina, nivel_val: Nivel): EjercicioPlantilla[]
{
    const base_lista = /Upper/.test(titulo_val) ? ejercicios_superior : ejercicios_inferior; // Tren superior o inferior
    const factor_val = factores_nivel[nivel_val] || 1; // Multiplicador del nivel
    const cantidad_val = titulo_val === 'Fuerza + estaciones' ? 6 : 5; // Fuera de Hipertrofia se recorta la lista
    const lista_final = disciplina_val === 'Hipertrofia' ? base_lista : base_lista.slice(0, cantidad_val); // Ejercicios de la sesión

    return lista_final.map(([nombre_val, series_val, reps_val, peso_val]) => ({
        nombre: nombre_val,
        series: series_val,
        reps: reps_val,
        peso: Math.max(0, redondear_2_5(peso_val * factor_val)),
    }));
}

// "Última vez" inicial de un atleta nuevo: sus plantillas de Upper y Lower (lastSeed de legacy)
export function ultima_vez_inicial(disciplina_val: Disciplina, nivel_val: Nivel)
{
    const resultado_val: Record<string, UltimaVez> = {}; // Ejercicio → última vez

    // Cada ejercicio de las dos plantillas
    for (const ejercicio_val of [...ejercicios_para('Upper Body', disciplina_val, nivel_val), ...ejercicios_para('Lower Body', disciplina_val, nivel_val)])
    {
        resultado_val[ejercicio_val.nombre] = { series: ejercicio_val.series, reps: ejercicio_val.reps, peso: ejercicio_val.peso };
    }

    return resultado_val;
}

// Series con repeticiones capturadas
export function series_hechas(ejercicio_val: EjercicioBorrador)
{
    return ejercicio_val.series.filter((serie_val) => Number(serie_val.reps) > 0).length;
}

// Kilos totales movidos en un ejercicio (peso × reps de cada serie hecha)
export function volumen_ejercicio(ejercicio_val: EjercicioBorrador)
{
    return ejercicio_val.series.reduce((suma_val, serie_val) => suma_val + (Number(serie_val.reps) > 0 ? (Number(serie_val.peso) || 0) * Number(serie_val.reps) : 0), 0);
}

// Contadores de la sesión en curso
export function resumen_sesion(borrador_val: Borrador): ResumenSesion
{
    const lista_val = borrador_val.ejercicios; // Ejercicios del borrador

    return {
        ejercicios: lista_val.length,
        ejercicios_completos: lista_val.filter((ejercicio_val) => ejercicio_val.series.length && series_hechas(ejercicio_val) === ejercicio_val.series.length).length,
        series_totales: lista_val.reduce((suma_val, ejercicio_val) => suma_val + ejercicio_val.series.length, 0),
        series_hechas: lista_val.reduce((suma_val, ejercicio_val) => suma_val + series_hechas(ejercicio_val), 0),
        volumen: Math.round(lista_val.reduce((suma_val, ejercicio_val) => suma_val + volumen_ejercicio(ejercicio_val), 0)),
    };
}

// ¿Hay alguna sesión registrada en esa fecha?
export function hizo_sesion(historial_val: SesionHistorial[], clave_val: string)
{
    return historial_val.some((sesion_val) => sesion_val.fecha === clave_val);
}

// Días seguidos con sesión; los descansos del plan no rompen la racha (streak de legacy)
export function calc_racha(historial_val: SesionHistorial[], disciplina_val: Disciplina, hoy_val: Date)
{
    let racha_val = 0; // Días contados
    let fecha_val = new Date(hoy_val); // Día que se revisa

    // Si hoy aún no entrena, se empieza desde ayer
    if (!hizo_sesion(historial_val, clave_fecha(hoy_val)))
    {
        fecha_val = sumar_dias(fecha_val, -1);
    }

    // Recorre hacia atrás hasta 120 días
    for (let indice_val = 0; indice_val < 120; indice_val++)
    {
        const descanso_val = dia_plan(disciplina_val, fecha_val)[0] === 'descanso'; // Día de descanso del plan

        if (hizo_sesion(historial_val, clave_fecha(fecha_val)))
        {
            racha_val = racha_val + 1;
        }
        else if (!descanso_val)
        {
            break;
        }

        fecha_val = sumar_dias(fecha_val, -1);
    }

    return racha_val;
}

// Encabezado y etiquetas del split del día (splitInfo de legacy)
export function info_split(borrador_val: Borrador, disciplina_val: Disciplina, creado_val: string, hoy_val: Date)
{
    const titulo_val = borrador_val.titulo; // Nombre de la sesión

    // Rutina propia: sin etiquetas
    if (borrador_val.clave.startsWith('r:'))
    {
        return { encabezado: `${titulo_val.toUpperCase()} — Rutina propia`, etiquetas: [] as string[] };
    }

    const encabezado_val = encabezados_split[titulo_val]
        || (/inferior/i.test(titulo_val) ? encabezados_split['Lower Body'] : /Upper/i.test(titulo_val) ? encabezados_split['Upper Body'] : `${titulo_val.toUpperCase()} — Cuerpo completo`); // Grupos musculares
    const dias_entreno = plan_de(disciplina_val).map((dia_val, indice_val) => [dia_val, indice_val] as const).filter(([dia_val]) => dia_val[0] !== 'descanso'); // Días con entrenamiento
    const posicion_hoy = dias_entreno.findIndex(([, indice_val]) => indice_val === dia_semana(hoy_val)); // Día del plan que es hoy
    const semana_val = Math.max(1, Math.floor(dias_entre(fecha_de_clave(creado_val), hoy_val) / 7) + 1); // Semana desde que creó la cuenta

    return {
        encabezado: encabezado_val,
        etiquetas: [`Semana ${semana_val}`, posicion_hoy >= 0 ? `Día ${posicion_hoy + 1} de ${dias_entreno.length}` : 'Sesión extra'],
    };
}

// Ejercicio nuevo del borrador con sus series precargadas (mkEx de legacy)
export function crear_ejercicio_borrador(nombre_val: string, series_val: number, asignado_val: number, objetivo_val: string | number, pista_val: string): EjercicioBorrador
{
    return {
        nombre: nombre_val,
        reps_objetivo: String(objetivo_val),
        peso_asignado: asignado_val,
        series: Array.from({ length: Math.max(1, series_val) }, () => ({ peso_asignado: asignado_val, peso: asignado_val, reps: '' as const })),
        pista: pista_val,
    };
}

// Título visible de una clave de sesión ('t:Upper Body' o 'r:<id>')
export function titulo_de_clave(clave_val: string, atleta_val: UsuarioAtleta)
{
    if (clave_val.startsWith('r:'))
    {
        return atleta_val.datos.rutinas.find((rutina_val) => rutina_val.id === clave_val.slice(2))?.nombre ?? 'Sesión';
    }

    return clave_val.slice(2);
}

// Ejercicios del borrador para una clave, cada uno con su "última vez" (buildList de legacy)
export function construir_ejercicios(clave_val: string, atleta_val: UsuarioAtleta): EjercicioBorrador[]
{
    const es_rutina = clave_val.startsWith('r:'); // Rutina propia o plantilla
    const base_lista = es_rutina
        ? (atleta_val.datos.rutinas.find((rutina_val) => rutina_val.id === clave_val.slice(2))?.ejercicios ?? []).map((ejercicio_val) => ({ ...ejercicio_val, objetivo: ejercicio_val.reps_objetivo ?? ejercicio_val.reps }))
        : ejercicios_para(clave_val.slice(2), atleta_val.disciplina, atleta_val.nivel).map((ejercicio_val) => ({ ...ejercicio_val, objetivo: ejercicio_val.reps })); // Lista base

    return base_lista.map((ejercicio_val) =>
    {
        const ultima_val = atleta_val.datos.ultima_vez[ejercicio_val.nombre]; // Registro previo

        if (ultima_val)
        {
            return crear_ejercicio_borrador(ejercicio_val.nombre, ultima_val.series, ultima_val.peso, ejercicio_val.objetivo, `Última vez: ${texto_ultima_vez(ultima_val)}`);
        }

        return crear_ejercicio_borrador(ejercicio_val.nombre, ejercicio_val.series, ejercicio_val.peso, ejercicio_val.objetivo, es_rutina ? 'De tu rutina' : 'Sugerido por tu plan');
    });
}

// Clave de sesión que se propone hoy (defaultKey de legacy)
export function clave_por_defecto(atleta_val: UsuarioAtleta, hoy_val: Date)
{
    const propias_val = atleta_val.rutina === 'propia'; // Usa rutinas propias

    if (propias_val && atleta_val.datos.rutinas.length)
    {
        return 'r:' + atleta_val.datos.rutinas[0].id;
    }

    const [tipo_val, titulo_val] = dia_plan(atleta_val.disciplina, hoy_val); // Lo que toca hoy

    return !propias_val && tipo_val === 'fuerza' ? 't:' + titulo_val : 't:Upper Body';
}

// Opciones del selector de sesión: [clave, texto] (sessionOpts de legacy)
export function opciones_sesion(atleta_val: UsuarioAtleta, hoy_val: Date)
{
    const opciones_val: [string, string][] = []; // Plantillas
    const [tipo_val, titulo_val] = dia_plan(atleta_val.disciplina, hoy_val); // Lo que toca hoy
    const propias_val = atleta_val.rutina === 'propia'; // Usa rutinas propias

    if (!propias_val && tipo_val === 'fuerza')
    {
        opciones_val.push(['t:' + titulo_val, titulo_val]);
    }

    // Upper y Lower siempre disponibles
    for (const plantilla_val of ['Upper Body', 'Lower Body'])
    {
        if (!opciones_val.some((opcion_val) => opcion_val[0] === 't:' + plantilla_val))
        {
            opciones_val.push(['t:' + plantilla_val, plantilla_val]);
        }
    }

    const mias_val: [string, string][] = atleta_val.datos.rutinas.map((rutina_val) => ['r:' + rutina_val.id, rutina_val.nombre + ' · mía']); // Rutinas propias

    return propias_val ? mias_val.concat(opciones_val) : opciones_val.concat(mias_val);
}

// Sesiones de fuerza con detalle de ejercicios, de la más antigua a la más reciente
export function sesiones_fuerza(historial_val: SesionHistorial[])
{
    return historial_val.filter((sesion_val) => sesion_val.tipo === 'Fuerza' && sesion_val.ejercicios).sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha));
}

// Cumplimiento de un ejercicio contra lo asignado (exResult de legacy)
export function resultado_ejercicio(ejercicio_val: EjercicioRegistrado): ResultadoEjercicio
{
    const asignado_val = ejercicio_val.peso_asignado ?? Math.max(...ejercicio_val.series.map((serie_val) => serie_val.peso_asignado || 0), ejercicio_val.peso || 0); // Peso objetivo
    const objetivo_val = primer_entero(ejercicio_val.reps_objetivo || ejercicio_val.reps); // Reps objetivo
    const usado_val = Math.max(...ejercicio_val.series.map((serie_val) => serie_val.peso || 0), 0); // Peso máximo usado
    const total_val = ejercicio_val.series.length; // Series registradas
    const cumplidas_val = ejercicio_val.series.filter((serie_val) => (serie_val.peso || 0) >= (serie_val.peso_asignado ?? asignado_val) && (serie_val.reps || 0) >= objetivo_val).length; // Series cumplidas

    return {
        peso_asignado: asignado_val,
        reps_objetivo: objetivo_val,
        peso_usado: usado_val,
        series: total_val,
        series_cumplidas: cumplidas_val,
        logrado: total_val > 0 && usado_val >= asignado_val && cumplidas_val >= Math.ceil(total_val * 0.75),
    };
}

// % de series cumplidas en los últimos días; null si no hay datos (compliance de legacy)
export function calc_cumplimiento(historial_val: SesionHistorial[], hoy_val: Date, dias_val = 28)
{
    const desde_val = clave_fecha(sumar_dias(hoy_val, -dias_val)); // Primer día que cuenta
    let cumplidas_val = 0; // Series cumplidas
    let totales_val = 0; // Series registradas

    // Cada ejercicio de cada sesión del periodo
    for (const sesion_val of sesiones_fuerza(historial_val).filter((sesion_val) => sesion_val.fecha >= desde_val))
    {
        for (const ejercicio_val of sesion_val.ejercicios ?? [])
        {
            const resultado_val = resultado_ejercicio(ejercicio_val); // Resultado del ejercicio

            cumplidas_val = cumplidas_val + resultado_val.series_cumplidas;
            totales_val = totales_val + resultado_val.series;
        }
    }

    return totales_val ? Math.round(cumplidas_val / totales_val * 100) : null;
}

// Texto y estilo de la etiqueta de cumplimiento: [texto, destacada]
export function etiqueta_cumplimiento(porcentaje_val: number | null): [string, boolean]
{
    if (porcentaje_val == null)
    {
        return ['Sin datos', false];
    }

    if (porcentaje_val >= 85)
    {
        return ['En objetivo', true];
    }

    return [porcentaje_val >= 60 ? 'Cerca' : 'Atención', false];
}

// "80 kg" o "Sin peso"
export function texto_peso(kilos_val: number)
{
    return kilos_val ? formatear_kg(kilos_val) : 'Sin peso';
}

// Nombres para el autocompletado y el selector: plantillas, máquinas y lo ya registrado (exCatalog de legacy)
export function catalogo_ejercicios(atleta_val: UsuarioAtleta)
{
    const nombres_base = [...ejercicios_superior, ...ejercicios_inferior].map(([nombre_val]) => nombre_val as string); // Plantillas

    return [...new Set(nombres_base.concat(maquinas.map((maquina_val) => maquina_val.nombre), Object.keys(atleta_val.datos.ultima_vez)))].sort();
}
