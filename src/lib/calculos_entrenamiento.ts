// IMPORTACIONES
import { dias_entrenamiento, grupos_por_tipo, ejercicios_inferior, ejercicios_superior, encabezados_split, factores_nivel, planes_semanales, split_por_defecto, splits_virtus, titulo_marca } from '@/datos/plantillas_rutina'; // Plantillas de VIRTUS y catálogo de splits
import { maquinas } from '@/datos/maquinas'; // Ejercicios del escáner
import { clave_fecha, dia_semana, fecha_de_clave, sumar_dias } from './fechas'; // Fechas
import { formatear_kg, formatear_numero, primer_entero } from './formato'; // Formato de texto
import { redondear_2_5 } from './numeros'; // Redondeo a discos
import type { Borrador, DiaPlan, Disciplina, EjercicioBorrador, EjercicioRegistrado, Nivel, RecordPersonal, Rutina, SesionHistorial, TipoSplit, UltimaVez, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
export interface EjercicioPlantilla
{
    nombre: string;
    series: number;
    reps: number;
    objetivo: string; // Reps objetivo como se muestran: "8" o "6–8"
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

// VARIABLES
// Plan personalizado: cada día es Upper Body, Lower Body o descanso (null). El atleta arma sus variantes de cada
// tipo (Upper A, Upper B…) y elige cuál toca cada día; nunca se usa la plantilla de VIRTUS.
// Un día guarda el id de la variante, o la marca genérica del tipo si aún no elige variante.
// Además de Upper y Lower, el atleta puede armar los demás tipos de día de los splits de VIRTUS.
export const dia_upper = 'tipo:upper';
export const dia_lower = 'tipo:lower';
export const tipos_split: readonly TipoSplit[] = ['Upper Body', 'Lower Body', 'Full Body', 'Push', 'Pull', 'Legs', 'Pecho', 'Espalda', 'Hombro', 'Brazos', 'Pierna'];
export const marca_de_tipo = Object.fromEntries(tipos_split.map((tipo_val) => [tipo_val, tipo_val === 'Upper Body' ? dia_upper : tipo_val === 'Lower Body' ? dia_lower : 'tipo:' + tipo_val.toLowerCase().replace(' ', '_')])) as Record<TipoSplit, string>; // tipo:upper, tipo:push…
export const nombres_split_propio: Record<string, TipoSplit> = Object.fromEntries(tipos_split.map((tipo_val) => [marca_de_tipo[tipo_val], tipo_val])); // Marca → tipo

// FUNCIONES
// Split del catálogo por su id; Upper/Lower si no tiene o ya no existe
export function split_virtus(id_val: string | undefined)
{
    return splits_virtus.find((split_val) => split_val.id === id_val) ?? splits_virtus.find((split_val) => split_val.id === split_por_defecto)!;
}

// Splits de VIRTUS que puede usar un nivel: los de su nivel y los de niveles más bajos.
// Principiante ve los de Principiante; Intermedio, también los de Principiante; Avanzado, todos.
// El nivel mínimo de un split es el primero de su etiqueta ("Principiante-Intermedio" → Principiante).
const orden_niveles: Nivel[] = ['Principiante', 'Intermedio', 'Avanzado'];

export function splits_de_nivel(nivel_val: Nivel)
{
    const tope_val = orden_niveles.indexOf(nivel_val); // Nivel del atleta

    return splits_virtus.filter((split_val) => orden_niveles.indexOf(split_val.nivel.split('-')[0] as Nivel) <= tope_val);
}

// Split de VIRTUS que eligió el atleta, solo si existe y es de su nivel; null si aún no elige (no hay predeterminado)
export function split_elegido(atleta_val: Pick<UsuarioAtleta, 'nivel' | 'split'>)
{
    return splits_de_nivel(atleta_val.nivel).find((split_val) => split_val.id === atleta_val.split) ?? null;
}

// ¿Usa la plantilla de Hipertrofia pero aún no elige un split de su nivel? Entonces no hay nada que registrar todavía
export function falta_split_virtus(atleta_val: Pick<UsuarioAtleta, 'disciplina' | 'rutina' | 'nivel' | 'split'>)
{
    return atleta_val.rutina !== 'propia' && atleta_val.disciplina === 'Hipertrofia' && !split_elegido(atleta_val);
}

// Día de entrenamiento del catálogo por su nombre ("Push", "Upper Body"…)
export function dia_entrenamiento(nombre_val: string)
{
    return dias_entrenamiento.find((dia_val) => dia_val.nombre === nombre_val);
}

// Semana de un split: sus días de entrenamiento y descanso. Los descansos usan el texto que ya tenía la
// plantilla en ese día (Movilidad, Descanso activo…), así Upper/Lower queda igual que antes.
function semana_de_split(id_val: string | undefined): readonly DiaPlan[]
{
    return split_virtus(id_val).semana.map((nombre_val, indice_val): DiaPlan =>
    {
        const dia_val = nombre_val ? dia_entrenamiento(nombre_val) : undefined; // Día de entrenamiento
        const base_val = planes_semanales.Hipertrofia[indice_val]; // Lo que tenía la plantilla ese día

        if (dia_val)
        {
            return ['fuerza', dia_val.nombre, `Hipertrofia · ${dia_val.ejercicios.length} ejercicios`];
        }

        return base_val[0] === 'descanso' ? base_val : ['descanso', 'Descanso', 'Recuperación'];
    });
}

// Plan semanal de la disciplina (Hipertrofia si no hay); en Hipertrofia, el del split elegido
export function plan_de(disciplina_val: Disciplina | undefined, split_val?: string)
{
    if ((disciplina_val ?? 'Hipertrofia') === 'Hipertrofia')
    {
        return semana_de_split(split_val);
    }

    return planes_semanales[disciplina_val!] ?? planes_semanales.Hipertrofia;
}

// Día del plan que toca en una fecha
export function dia_plan(disciplina_val: Disciplina | undefined, fecha_val: Date, split_val?: string): DiaPlan
{
    return plan_de(disciplina_val, split_val)[dia_semana(fecha_val)];
}

// "Pecho · Espalda · 5 ejercicios" de un split
export function detalle_split(rutina_val: Rutina)
{
    const grupos_val = rutina_val.grupos?.length ? rutina_val.grupos.join(' · ') : 'Split propio'; // Grupos musculares

    return `${grupos_val} · ${rutina_val.ejercicios.length} ejercicio${rutina_val.ejercicios.length === 1 ? '' : 's'}`;
}

// Tipo de un split: el guardado o, en splits anteriores a las variantes, el que sugieren su nombre y sus grupos
export function tipo_de_split(rutina_val: Rutina): TipoSplit
{
    const inferiores_val = ['Cuádriceps', 'Isquios', 'Glúteo', 'Pantorrilla']; // Grupos de tren inferior
    const grupos_val = rutina_val.grupos ?? []; // Grupos marcados

    if (rutina_val.tipo)
    {
        return rutina_val.tipo;
    }

    if (/lower|pierna|inferior/i.test(rutina_val.nombre))
    {
        return 'Lower Body';
    }

    if (/upper|superior|torso/i.test(rutina_val.nombre))
    {
        return 'Upper Body';
    }

    return grupos_val.filter((grupo_val) => inferiores_val.includes(grupo_val)).length > grupos_val.length / 2 ? 'Lower Body' : 'Upper Body';
}

// Variantes de un tipo (Upper A, Upper B…), en el orden en que se crearon
export function splits_de_tipo(rutinas_val: Rutina[], tipo_val: string)
{
    return rutinas_val.filter((rutina_val) => tipo_de_split(rutina_val) === tipo_val);
}

// Nombre de una variante: el tipo fijo y, si hay, la descripción que escribe el atleta → "Upper Body (Pecho y espalda)"
export function nombre_variante(tipo_val: TipoSplit, descripcion_val: string)
{
    const texto_val = descripcion_val.trim(); // Descripción

    return texto_val ? `${tipo_val} (${texto_val})` : tipo_val;
}

// Descripción de una variante a partir de su nombre; los nombres anteriores ("Upper A") pasan completos como descripción
export function descripcion_variante(rutina_val: Rutina)
{
    const tipo_val = tipo_de_split(rutina_val); // Tipo de la variante
    const coincidencia_val = rutina_val.nombre.startsWith(tipo_val + ' (') && rutina_val.nombre.endsWith(')') ? [rutina_val.nombre, rutina_val.nombre.slice(tipo_val.length + 2, -1)] : null; // "Push (…)"

    if (rutina_val.nombre === tipo_val)
    {
        return '';
    }

    return coincidencia_val ? coincidencia_val[1] : rutina_val.nombre;
}

// Nombre para una variante creada sola al registrar: "Upper Body" si está libre, si no "Upper Body (2)", "(3)"…
export function siguiente_nombre_split(rutinas_val: Rutina[], tipo_val: TipoSplit)
{
    const usados_val = new Set(rutinas_val.map((rutina_val) => rutina_val.nombre.toLocaleLowerCase('es'))); // Nombres ocupados
    let numero_val = 2; // Siguiente número

    if (!usados_val.has(tipo_val.toLocaleLowerCase('es')))
    {
        return tipo_val;
    }

    while (usados_val.has(nombre_variante(tipo_val, String(numero_val)).toLocaleLowerCase('es')))
    {
        numero_val = numero_val + 1;
    }

    return nombre_variante(tipo_val, String(numero_val));
}

// Día del plan personalizado: una variante concreta, un tipo sin variante elegida o descanso (null)
function dia_propio(valor_val: string | null | undefined, rutinas_val: Rutina[]): DiaPlan
{
    const tipo_val = valor_val ? nombres_split_propio[valor_val] : undefined; // Upper o Lower genérico
    const rutina_val = rutinas_val.find((rutina_item) => rutina_item.id === valor_val) ?? (tipo_val ? splits_de_tipo(rutinas_val, tipo_val)[0] : undefined); // Variante elegida, o la primera del tipo (la que se registrará)

    if (rutina_val)
    {
        const tipo_rutina = tipo_de_split(rutina_val); // Upper, Push…
        const tipo_corto = tipo_rutina.split(' ')[0]; // "Upper" de "Upper Body"

        // Si el nombre ya dice el tipo ("Upper Body", "Push (Pecho)") no se repite en el detalle
        return ['fuerza', rutina_val.nombre, rutina_val.nombre.includes(tipo_corto) ? detalle_split(rutina_val) : `${tipo_rutina} · ${detalle_split(rutina_val)}`];
    }

    return tipo_val ? ['fuerza', tipo_val, 'Aún sin ejercicios: ármalo'] : ['descanso', 'Descanso', 'Recuperación'];
}

// Plan semanal del atleta: la plantilla de su disciplina o el que armó él mismo.
// Si personaliza y aún no asigna sus días, no se le impone la plantilla: los días quedan sin asignar.
export function plan_atleta(atleta_val: Pick<UsuarioAtleta, 'disciplina' | 'rutina' | 'datos' | 'split' | 'nivel'>): readonly DiaPlan[]
{
    const asignado_val = atleta_val.datos.plan_semanal; // Lo elegido para cada día

    // Plantilla de Hipertrofia sin split elegido: no se impone uno, los días quedan sin asignar
    if (falta_split_virtus(atleta_val))
    {
        return Array.from({ length: 7 }, (): DiaPlan => ['fuerza', 'Sin asignar', 'Elige tu split en Plan']);
    }

    if (atleta_val.rutina !== 'propia')
    {
        return plan_de(atleta_val.disciplina, atleta_val.split);
    }

    if (!asignado_val)
    {
        return Array.from({ length: 7 }, (): DiaPlan => ['fuerza', 'Sin asignar', 'Elige qué entrenar']);
    }

    return Array.from({ length: 7 }, (_, indice_val) => dia_propio(asignado_val[indice_val], atleta_val.datos.rutinas));
}

// ¿Eligió personalizar su plan pero aún no arma ningún split? Entonces no hay nada que registrar todavía
export function sin_splits_propios(atleta_val: Pick<UsuarioAtleta, 'rutina' | 'datos'>)
{
    return atleta_val.rutina === 'propia' && !atleta_val.datos.rutinas.length;
}

// Día del plan del atleta que toca en una fecha
export function dia_plan_atleta(atleta_val: Pick<UsuarioAtleta, 'disciplina' | 'rutina' | 'datos' | 'split' | 'nivel'>, fecha_val: Date): DiaPlan
{
    return plan_atleta(atleta_val)[dia_semana(fecha_val)];
}

// Tipo personalizado que toca en una fecha ('Upper Body', 'Lower Body' o null si es descanso o no hay plan)
export function tipo_del_dia(atleta_val: Pick<UsuarioAtleta, 'rutina' | 'datos'>, fecha_val: Date): TipoSplit | null
{
    const valor_val = atleta_val.rutina === 'propia' ? atleta_val.datos.plan_semanal?.[dia_semana(fecha_val)] : null; // Lo asignado
    const rutina_val = atleta_val.datos.rutinas.find((rutina_item) => rutina_item.id === valor_val); // Variante elegida

    if (rutina_val)
    {
        return tipo_de_split(rutina_val);
    }

    return valor_val ? (nombres_split_propio[valor_val] as TipoSplit | undefined) ?? null : null;
}

// Variante que toca en una fecha: la elegida o la primera de su tipo; null si es descanso o aún no arma ninguna
export function split_del_dia(atleta_val: Pick<UsuarioAtleta, 'rutina' | 'datos'>, fecha_val: Date): Rutina | null
{
    const valor_val = atleta_val.rutina === 'propia' ? atleta_val.datos.plan_semanal?.[dia_semana(fecha_val)] : null; // Lo asignado
    const tipo_val = tipo_del_dia(atleta_val, fecha_val); // Upper o Lower

    return atleta_val.datos.rutinas.find((rutina_val) => rutina_val.id === valor_val) ?? (tipo_val ? splits_de_tipo(atleta_val.datos.rutinas, tipo_val)[0] ?? null : null);
}

// "3 × 10 · 80 kg"
export function texto_ultima_vez(ultima_val: UltimaVez)
{
    return `${ultima_val.series} × ${ultima_val.reps} · ${formatear_numero(ultima_val.peso, ultima_val.peso % 1 ? 1 : 0)} kg`;
}

// Ejercicios de la plantilla para un título de sesión, con cargas según el nivel (workoutFor de legacy).
// En Hipertrofia salen del día del catálogo con ese nombre (Upper Body, Push, Pecho…).
export function ejercicios_para(titulo_val: string, disciplina_val: Disciplina, nivel_val: Nivel): EjercicioPlantilla[]
{
    const dia_val = disciplina_val === 'Hipertrofia' ? dia_entrenamiento(titulo_val) : undefined; // Día del catálogo

    if (dia_val)
    {
        return dia_val.ejercicios.map((ejercicio_val) => ({
            nombre: ejercicio_val.nombre,
            series: ejercicio_val.series,
            reps: primer_entero(ejercicio_val.reps),
            objetivo: ejercicio_val.reps,
            peso: Math.max(0, redondear_2_5(ejercicio_val.peso * (factores_nivel[nivel_val] || 1))),
        }));
    }

    const base_lista = /Upper/.test(titulo_val) ? ejercicios_superior : ejercicios_inferior; // Tren superior o inferior
    const factor_val = factores_nivel[nivel_val] || 1; // Multiplicador del nivel
    const cantidad_val = titulo_val === 'Fuerza + estaciones' ? 6 : 5; // Fuera de Hipertrofia se recorta la lista
    const lista_final = disciplina_val === 'Hipertrofia' ? base_lista : base_lista.slice(0, cantidad_val); // Ejercicios de la sesión

    return lista_final.map(([nombre_val, series_val, reps_val, peso_val]) => ({
        nombre: nombre_val,
        series: series_val,
        reps: reps_val,
        objetivo: String(reps_val),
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

// ¿Hay alguna sesión registrada en esa fecha? Las marcas sueltas de Récords no cuentan como entrenamiento
export function hizo_sesion(historial_val: SesionHistorial[], clave_val: string)
{
    return historial_val.some((sesion_val) => sesion_val.fecha === clave_val && sesion_val.titulo !== titulo_marca);
}

// Sesión de fuerza registrada en una fecha (solo se permite una por día; las marcas sueltas no cuentan)
export function sesion_fuerza_del_dia(historial_val: SesionHistorial[], clave_val: string)
{
    return historial_val.find((sesion_val) => sesion_val.tipo === 'Fuerza' && sesion_val.fecha === clave_val && sesion_val.titulo !== titulo_marca);
}

// Días seguidos con sesión; los descansos del plan no rompen la racha (streak de legacy).
// Recibe la disciplina (plantilla) o el plan semanal ya resuelto del atleta.
export function calc_racha(historial_val: SesionHistorial[], plan_o_disciplina: Disciplina | readonly DiaPlan[], hoy_val: Date)
{
    const plan_val = typeof plan_o_disciplina === 'string' ? plan_de(plan_o_disciplina) : plan_o_disciplina; // Plan de la semana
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
        const descanso_val = plan_val[dia_semana(fecha_val)][0] === 'descanso'; // Día de descanso del plan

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

// Encabezado y etiquetas del split del día (splitInfo de legacy); los splits propios muestran sus grupos musculares
export function info_split(borrador_val: Borrador, atleta_val: UsuarioAtleta, hoy_val: Date)
{
    const titulo_val = borrador_val.titulo; // Nombre de la sesión
    const fecha_val = borrador_val.fecha ? fecha_de_clave(borrador_val.fecha) : hoy_val; // Día que se registra
    const plan_val = plan_atleta(atleta_val); // Plan de la semana
    const dias_entreno = plan_val.map((dia_val, indice_val) => [dia_val, indice_val] as const).filter(([dia_val]) => dia_val[0] !== 'descanso'); // Días con entrenamiento
    const posicion_dia = dias_entreno.findIndex(([, indice_val]) => indice_val === dia_semana(fecha_val)); // Lugar del día en la semana del plan
    const etiquetas_val = posicion_dia >= 0 && dias_entreno.length > 1 ? [`Día ${posicion_dia + 1} de ${dias_entreno.length} de tu semana`] : []; // Solo si aporta
    const dia_val = dia_entrenamiento(titulo_val); // Día del catálogo
    const encabezado_val = encabezados_split[titulo_val] ?? (/inferior/i.test(titulo_val) ? encabezados_split['Lower Body'] : /Upper/i.test(titulo_val) ? encabezados_split['Upper Body'] : ''); // "UPPER — Pecho · …"
    let musculos_val = dia_val?.musculos ?? (encabezado_val ? encabezado_val.split(' — ')[1].split(' · ') : []); // Grupos musculares

    // Split propio: sus grupos musculares
    if (borrador_val.clave.startsWith('r:'))
    {
        musculos_val = atleta_val.datos.rutinas.find((rutina_val) => rutina_val.id === borrador_val.clave.slice(2))?.grupos ?? [];
    }

    return { titulo: titulo_val, musculos: musculos_val, etiquetas: etiquetas_val };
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

// Título visible de una clave de sesión ('t:Upper Body' plantilla, 'r:<id>' split propio o 'l:Upper Body' propio sin armar)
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

    // Upper o Lower personalizado que aún no arma: empieza vacío
    if (clave_val.startsWith('l:'))
    {
        return [];
    }

    const base_lista = es_rutina
        ? (atleta_val.datos.rutinas.find((rutina_val) => rutina_val.id === clave_val.slice(2))?.ejercicios ?? []).map((ejercicio_val) => ({ ...ejercicio_val, objetivo: ejercicio_val.reps_objetivo ?? ejercicio_val.reps }))
        : ejercicios_para(clave_val.slice(2), atleta_val.disciplina, atleta_val.nivel); // Lista base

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

// Borrador para corregir una sesión ya registrada: sus series tal como se guardaron
export function borrador_desde_sesion(sesion_val: SesionHistorial, atleta_val: UsuarioAtleta): Borrador
{
    const rutina_val = atleta_val.datos.rutinas.find((rutina_item) => rutina_item.nombre === sesion_val.titulo); // Split con ese nombre

    return {
        fecha: sesion_val.fecha,
        clave: rutina_val ? 'r:' + rutina_val.id : (atleta_val.rutina === 'propia' ? 'l:' : 't:') + sesion_val.titulo,
        titulo: sesion_val.titulo,
        duracion_min: sesion_val.duracion_min,
        ejercicios: (sesion_val.ejercicios ?? []).map((ejercicio_val) => ({
            nombre: ejercicio_val.nombre,
            reps_objetivo: ejercicio_val.reps_objetivo || String(ejercicio_val.reps),
            peso_asignado: ejercicio_val.peso_asignado,
            series: ejercicio_val.series.map((serie_val) => ({ peso_asignado: serie_val.peso_asignado, peso: serie_val.peso, reps: serie_val.reps })),
            pista: 'Registrado · corrige lo que haga falta',
            ...(ejercicio_val.nota ? { nota: ejercicio_val.nota } : {}),
        })),
        notas: sesion_val.notas ?? '',
        rpe: sesion_val.rpe ?? null,
        guardado_en: null,
        id_sesion: sesion_val.id_sesion,
    };
}

// Clave de sesión que se propone hoy (defaultKey de legacy)
export function clave_por_defecto(atleta_val: UsuarioAtleta, hoy_val: Date)
{
    // Personalizado: la variante que toca (o la primera si es descanso), nunca la plantilla de VIRTUS
    if (atleta_val.rutina === 'propia')
    {
        const split_hoy = split_del_dia(atleta_val, hoy_val); // Variante del día

        if (split_hoy)
        {
            return 'r:' + split_hoy.id;
        }

        const primera_val = atleta_val.datos.rutinas[0]; // Sin variante para hoy: la primera que armó

        return primera_val ? 'r:' + primera_val.id : 'l:' + (tipo_del_dia(atleta_val, hoy_val) ?? 'Upper Body');
    }

    const [tipo_val, titulo_val] = dia_plan(atleta_val.disciplina, hoy_val, atleta_val.split); // Lo que toca hoy
    const primero_val = split_elegido(atleta_val)?.semana.find(Boolean); // Primer día de entrenamiento del split

    if (tipo_val === 'fuerza')
    {
        return 't:' + titulo_val;
    }

    return atleta_val.disciplina === 'Hipertrofia' && primero_val ? 't:' + primero_val : 't:Upper Body';
}

// Opciones del selector de sesión: [clave, texto] (sessionOpts de legacy)
export function opciones_sesion(atleta_val: UsuarioAtleta, hoy_val: Date)
{
    const opciones_val: [string, string][] = []; // Plantillas
    const [tipo_val, titulo_val] = dia_plan(atleta_val.disciplina, hoy_val, atleta_val.split); // Lo que toca hoy

    // Personalizado: solo las variantes que ya armó (la de hoy primero); nunca un split que aún no personaliza
    if (atleta_val.rutina === 'propia')
    {
        const split_hoy = split_del_dia(atleta_val, hoy_val); // Variante del día
        const propias_val: [string, string][] = []; // Opciones

        for (const tipo_val of tipos_split)
        {
            const variantes_val = splits_de_tipo(atleta_val.datos.rutinas, tipo_val); // Upper A, Upper B…

            variantes_val.forEach((rutina_val) => propias_val.push(['r:' + rutina_val.id, (rutina_val.nombre.startsWith(tipo_val) ? rutina_val.nombre : `${rutina_val.nombre} · ${tipo_val}`) + (rutina_val.id === split_hoy?.id ? ' · hoy' : '')]));
        }

        return propias_val.sort((a_val, b_val) => Number(b_val[0] === 'r:' + split_hoy?.id) - Number(a_val[0] === 'r:' + split_hoy?.id));
    }

    // Plantilla de Hipertrofia: lo de hoy primero, luego los demás días del split y al final los de otros splits de su nivel
    if (atleta_val.disciplina === 'Hipertrofia')
    {
        const elegido_val = split_elegido(atleta_val); // Split de su nivel
        const del_split = (elegido_val?.semana ?? []).filter((nombre_val): nombre_val is string => Boolean(nombre_val)); // Días del split
        const del_nivel = splits_de_nivel(atleta_val.nivel).flatMap((split_val) => split_val.semana).filter((nombre_val): nombre_val is string => Boolean(nombre_val)); // Días de los splits de su nivel
        const nombres_val = [...new Set([...(elegido_val && tipo_val === 'fuerza' ? [titulo_val] : []), ...del_split])]; // Sin repetidos

        if (!elegido_val)
        {
            return [];
        }

        return [
            ...nombres_val.map((nombre_val): [string, string] => ['t:' + nombre_val, nombre_val + (tipo_val === 'fuerza' && nombre_val === titulo_val ? ' · hoy' : '')]),
            ...[...new Set(del_nivel)].filter((nombre_val) => !nombres_val.includes(nombre_val)).map((nombre_val): [string, string] => ['t:' + nombre_val, `${nombre_val} · otro split`]),
        ];
    }

    if (tipo_val === 'fuerza')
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

    return opciones_val;
}

// Sesiones de fuerza con detalle de ejercicios (incluye marcas sueltas), de la más antigua a la más reciente
function sesiones_con_ejercicios(historial_val: SesionHistorial[])
{
    return historial_val.filter((sesion_val) => sesion_val.tipo === 'Fuerza' && sesion_val.ejercicios).sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha));
}

// Sesiones de fuerza con detalle de ejercicios, de la más antigua a la más reciente; sin las marcas sueltas de Récords
export function sesiones_fuerza(historial_val: SesionHistorial[])
{
    return sesiones_con_ejercicios(historial_val).filter((sesion_val) => sesion_val.titulo !== titulo_marca);
}

// 1RM estimado con la fórmula de Epley, redondeado a 0.5 kg
export function estimar_1rm(peso_val: number, reps_val: number)
{
    if (reps_val <= 1)
    {
        return peso_val;
    }

    return Math.round(peso_val * (1 + reps_val / 30) * 2) / 2;
}

// Récords por ejercicio a partir del historial: mejor peso (a igual peso, más reps), la fecha y el mejor peso anterior.
// El historial manda: si se corrige una sesión, el récord baja. Solo se conservan los récords previos
// de ejercicios que no aparecen en el historial (por ejemplo, los de datos de ejemplo).
export function calcular_records(historial_val: SesionHistorial[], previos_val: RecordPersonal[]): RecordPersonal[]
{
    const marcas_val = new Map<string, { fecha: string; peso: number; reps: number }[]>(); // Mejor serie de cada día por ejercicio

    // Mejor serie de cada ejercicio en cada sesión
    for (const sesion_val of sesiones_con_ejercicios(historial_val))
    {
        for (const ejercicio_val of sesion_val.ejercicios ?? [])
        {
            const series_val = ejercicio_val.series.length ? ejercicio_val.series : [{ peso: ejercicio_val.peso, reps: ejercicio_val.reps }]; // Series registradas
            const mejor_val = series_val.reduce((mejor_item, serie_val) => (serie_val.peso > mejor_item.peso || (serie_val.peso === mejor_item.peso && serie_val.reps > mejor_item.reps) ? serie_val : mejor_item)); // Serie más pesada

            if (mejor_val.peso > 0)
            {
                marcas_val.set(ejercicio_val.nombre, [...(marcas_val.get(ejercicio_val.nombre) ?? []), { fecha: sesion_val.fecha, peso: mejor_val.peso, reps: mejor_val.reps }]);
            }
        }
    }

    const calculados_val = new Map<string, RecordPersonal>(); // Récord calculado por ejercicio

    // Récord y marca anterior de cada ejercicio
    for (const [nombre_val, lista_val] of marcas_val)
    {
        const mejor_val = lista_val.reduce((mejor_item, marca_val) => (marca_val.peso > mejor_item.peso || (marca_val.peso === mejor_item.peso && marca_val.reps > mejor_item.reps) ? marca_val : mejor_item)); // Primera vez que logró la mejor marca
        const anteriores_val = lista_val.filter((marca_val) => marca_val.fecha < mejor_val.fecha).map((marca_val) => marca_val.peso); // Pesos de días anteriores

        calculados_val.set(nombre_val, { nombre: nombre_val, valor: mejor_val.peso, previo: anteriores_val.length ? Math.max(...anteriores_val) : mejor_val.peso, fecha: mejor_val.fecha, reps: mejor_val.reps });
    }

    const resultado_val = previos_val.map((previo_val) =>
    {
        const calculado_val = calculados_val.get(previo_val.nombre); // Récord del historial

        calculados_val.delete(previo_val.nombre);

        return calculado_val ?? previo_val;
    }); // Récords que ya existían, en su orden

    return [...resultado_val, ...calculados_val.values()];
}

// "Última vez" de cada ejercicio a partir del historial. Lo previo sin fecha (carga sugerida inicial) se conserva;
// lo que tenía fecha salió de una sesión y se recalcula, así una corrección o un ejercicio quitado se reflejan.
// Las marcas sueltas de Récords no cuentan: precargarían una sola serie pesada en la siguiente sesión.
export function calcular_ultima_vez(historial_val: SesionHistorial[], previa_val: Record<string, UltimaVez>): Record<string, UltimaVez>
{
    const resultado_val: Record<string, UltimaVez> = Object.fromEntries(Object.entries(previa_val).filter(([, ultima_item]) => !ultima_item.fecha)); // Ejercicio → última vez

    // Las sesiones van de la más antigua a la más reciente: la última escritura gana
    for (const sesion_val of sesiones_fuerza(historial_val))
    {
        for (const ejercicio_val of sesion_val.ejercicios ?? [])
        {
            const actual_val = resultado_val[ejercicio_val.nombre]; // Lo que había

            if (!actual_val?.fecha || sesion_val.fecha >= actual_val.fecha)
            {
                resultado_val[ejercicio_val.nombre] = { series: ejercicio_val.series_hechas, reps: ejercicio_val.reps, peso: ejercicio_val.peso, fecha: sesion_val.fecha };
            }
        }
    }

    return resultado_val;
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

// Nombres para el autocompletado y el selector: plantillas, máquinas con sus ejercicios y lo ya registrado (exCatalog de legacy)
export function catalogo_ejercicios(atleta_val: UsuarioAtleta)
{
    const nombres_base = dias_entrenamiento.flatMap((dia_val) => dia_val.ejercicios.map((ejercicio_val) => ejercicio_val.nombre)); // Plantillas y catálogo de splits
    const nombres_maquinas = maquinas.flatMap((maquina_val) => [maquina_val.nombre, ...maquina_val.ejercicios.map((ejercicio_val) => ejercicio_val.nombre)]); // Máquinas del escáner

    return [...new Set([...nombres_base, ...nombres_maquinas, ...Object.keys(atleta_val.datos.ultima_vez)])].sort((a_val, b_val) => a_val.localeCompare(b_val, 'es'));
}

// Upper o Lower de un ejercicio: por la plantilla, por el grupo de su máquina o por palabras clave; null si no se sabe
export function tipo_de_ejercicio(nombre_val: string): TipoSplit | null
{
    const musculos_inferiores = /cu[aá]driceps|gl[uú]te|isquio|pantorrilla|femoral/i; // Músculos de tren inferior

    if (ejercicios_superior.some(([nombre_item]) => nombre_item === nombre_val))
    {
        return 'Upper Body';
    }

    if (ejercicios_inferior.some(([nombre_item]) => nombre_item === nombre_val))
    {
        return 'Lower Body';
    }

    // Catálogo de splits: por su músculo principal (Core sirve para los dos)
    const del_catalogo = dias_entrenamiento.flatMap((dia_val) => dia_val.ejercicios).find((ejercicio_item) => ejercicio_item.nombre === nombre_val); // Ejercicio del catálogo

    if (del_catalogo)
    {
        return del_catalogo.musculo === 'Core' ? null : musculos_inferiores.test(del_catalogo.musculo) ? 'Lower Body' : 'Upper Body';
    }

    // Máquinas del escáner: su grupo, o el músculo del ejercicio en las multiuso
    for (const maquina_val of maquinas)
    {
        const ejercicio_val = maquina_val.ejercicios.find((ejercicio_item) => ejercicio_item.nombre === nombre_val); // Ejercicio de la máquina

        if (maquina_val.nombre !== nombre_val && !ejercicio_val)
        {
            continue;
        }

        if (maquina_val.grupo === 'Multiuso' && ejercicio_val)
        {
            return musculos_inferiores.test(ejercicio_val.musculo) ? 'Lower Body' : 'Upper Body';
        }

        return maquina_val.grupo === 'Tren inferior' ? 'Lower Body' : 'Upper Body';
    }

    // Ejercicios escritos por el atleta
    if (/sentadilla|prensa|pierna|femoral|cu[aá]driceps|gl[uú]te|zancada|peso muerto|tal[oó]n|pantorrilla|gemelo|abduc|aduc|hip thrust|isquio|b[uú]lgara|step|squat|leg/i.test(nombre_val))
    {
        return 'Lower Body';
    }

    if (/press|remo|jal[oó]n|dominada|curl|tr[ií]ceps|b[ií]ceps|pecho|hombro|apertura|elevaci[oó]n lateral|fondo|lagartija|pull|push|militar|face pull|pec/i.test(nombre_val))
    {
        return 'Upper Body';
    }

    return null;
}

// Reglas para saber el grupo muscular de un texto (músculo o nombre de ejercicio); el orden importa
const reglas_grupo: [RegExp, string][] = [
    [/femoral|isquio|peso muerto/i, 'Isquios'],
    [/pantorrilla|gemelo|tal[oó]n/i, 'Pantorrilla'],
    [/gl[uú]te|hip thrust|abduc|b[uú]lgara/i, 'Glúteo'],
    [/cu[aá]driceps|sentadilla|prensa|zancada|desplante|squat|leg/i, 'Cuádriceps'],
    [/tr[ií]ceps|franc[eé]s|fondo/i, 'Tríceps'],
    [/b[ií]ceps|curl/i, 'Bíceps'],
    [/deltoid|hombro|militar|lateral|face pull|arnold|p[aá]jaro|posterior/i, 'Hombro'],
    [/dorsal|romboide|espalda|remo|jal[oó]n|dominada|pullover|encogimiento|trapecio/i, 'Espalda'],
    [/pect|pecho|banca|apertura|cruce|contractora|press/i, 'Pecho'],
    [/core|abdom|crunch|plancha/i, 'Core'],
];

// Grupo muscular de un ejercicio: el del catálogo de splits, el de su máquina o el que sugiere su nombre
export function grupo_de_ejercicio(nombre_val: string): string | null
{
    const del_catalogo = dias_entrenamiento.flatMap((dia_val) => dia_val.ejercicios).find((ejercicio_val) => ejercicio_val.nombre === nombre_val); // Catálogo de splits
    const de_maquina = maquinas.flatMap((maquina_val) => maquina_val.ejercicios.map((ejercicio_val) => ({ ...ejercicio_val, maquina: maquina_val.nombre }))).find((ejercicio_val) => ejercicio_val.nombre === nombre_val || ejercicio_val.maquina === nombre_val); // Máquina del escáner
    const texto_val = del_catalogo?.musculo ?? de_maquina?.musculo ?? nombre_val; // Lo que se clasifica

    return reglas_grupo.find(([regla_val]) => regla_val.test(texto_val))?.[1] ?? null;
}

// Catálogo de un tipo: solo ejercicios de sus grupos musculares; los que no se pueden clasificar aparecen si el atleta ya los usó en ese tipo
export function catalogo_por_tipo(atleta_val: UsuarioAtleta, tipo_val: TipoSplit)
{
    const usados_tipo = new Set(splits_de_tipo(atleta_val.datos.rutinas, tipo_val).flatMap((rutina_val) => rutina_val.ejercicios.map((ejercicio_val) => ejercicio_val.nombre))); // Ya usados en ese tipo
    const grupos_val = grupos_por_tipo[tipo_val] ?? []; // Grupos del tipo

    return catalogo_ejercicios(atleta_val).filter((nombre_val) =>
    {
        const grupo_val = grupo_de_ejercicio(nombre_val); // Clasificación

        return grupo_val ? grupos_val.includes(grupo_val) : usados_tipo.has(nombre_val);
    });
}

// Tipo de la sesión que se registra: el del split propio o el que dice su título; null si no es Upper ni Lower
export function tipo_de_sesion(borrador_val: Borrador, atleta_val: UsuarioAtleta): TipoSplit | null
{
    const rutina_val = borrador_val.clave.startsWith('r:') ? atleta_val.datos.rutinas.find((rutina_item) => rutina_item.id === borrador_val.clave.slice(2)) : undefined; // Split propio

    if (rutina_val)
    {
        return tipo_de_split(rutina_val);
    }

    // Tipo propio sin armar ('l:Push') o día de VIRTUS con el mismo nombre que un tipo
    if (tipos_split.includes(borrador_val.titulo as TipoSplit))
    {
        return borrador_val.titulo as TipoSplit;
    }

    if (/lower|inferior/i.test(borrador_val.titulo))
    {
        return 'Lower Body';
    }

    return /upper|superior/i.test(borrador_val.titulo) ? 'Upper Body' : null;
}

// Volumen de una sesión de fuerza: suma de kilos × repeticiones de todas sus series (0 si no tiene ejercicios)
export function volumen_sesion(sesion_val: Pick<SesionHistorial, 'ejercicios'>)
{
    return (sesion_val.ejercicios ?? []).reduce((total_val, ejercicio_val) => total_val + ejercicio_val.series.reduce((suma_val, serie_val) => suma_val + serie_val.peso * serie_val.reps, 0), 0);
}

// Cambio de volumen contra la sesión anterior con el mismo título (en %); null si no hay con qué comparar
export function cambio_volumen(sesion_val: SesionHistorial, historial_val: SesionHistorial[])
{
    const anterior_val = historial_val
        .filter((item_val) => item_val !== sesion_val && item_val.tipo === 'Fuerza' && item_val.titulo === sesion_val.titulo && item_val.fecha < sesion_val.fecha && item_val.ejercicios?.length)
        .sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha))[0]; // La más reciente antes de esta
    const previo_val = anterior_val ? volumen_sesion(anterior_val) : 0; // Volumen anterior
    const actual_val = volumen_sesion(sesion_val); // Volumen de esta sesión

    return previo_val > 0 && actual_val > 0 ? Math.round((actual_val - previo_val) / previo_val * 100) : null;
}

// 1RM estimado de un ejercicio en cada sesión que lo tiene, de la más antigua a la más reciente (la mejor serie de cada día)
export function progreso_1rm(historial_val: SesionHistorial[], nombre_val: string)
{
    return historial_val
        .filter((sesion_val) => sesion_val.ejercicios?.some((ejercicio_val) => ejercicio_val.nombre === nombre_val))
        .sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha))
        .map((sesion_val) => Math.max(0, ...sesion_val.ejercicios!.filter((ejercicio_val) => ejercicio_val.nombre === nombre_val).flatMap((ejercicio_val) => ejercicio_val.series.map((serie_val) => estimar_1rm(serie_val.peso, serie_val.reps)))))
        .filter((valor_val) => valor_val > 0);
}
