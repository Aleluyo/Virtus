'use client';

// IMPORTACIONES
import { useMemo } from 'react'; // Borrador calculado sin efectos
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { useSesionEntrenamiento } from '@/estado/useSesionEntrenamiento'; // Borradores de fuerza
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { guardar_modo_rutina, guardar_split_virtus, modificar_activo } from '@/servicios/cuenta'; // Escritura del usuario activo, plan activo y split
import { atleta_id_actual } from '@/servicios/running_repositorio'; // Dueño de las filas
import { cargar_borrador_bd, eliminar_borrador_bd, eliminar_rutina_bd, guardar_borrador_bd, guardar_plan_bd, guardar_rutina_bd, guardar_sesion_bd } from '@/servicios/entrenamiento_repositorio'; // Supabase
import { marcar_mensajes_leidos_bd } from '@/servicios/mensajes_repositorio'; // Mensajes leídos en Supabase
import { clave_fecha, formatear_fecha, obtener_hoy } from '@/lib/fechas'; // Fechas
import { crear_uuid, es_uuid } from '@/lib/numeros'; // Ids de Supabase
import type { EjercicioMaquina } from '@/datos/maquinas'; // Ejercicio propuesto por el escáner
import { grupos_split_propio, titulo_marca } from '@/datos/plantillas_rutina'; // Grupos de Upper/Lower y título de las marcas sueltas
import { nombre_plan } from '@/lib/entrenamiento_bd'; // Nombre reservado del plan semanal
import { borrador_desde_sesion, calcular_records, resumen_sesion, marca_de_tipo, siguiente_nombre_split, tipo_de_split, calcular_ultima_vez, clave_por_defecto, sesion_fuerza_del_dia, construir_ejercicios, crear_ejercicio_borrador, texto_ultima_vez, titulo_de_clave } from '@/lib/calculos_entrenamiento'; // Lógica de la sesión
import { constructor_sesion } from '@/lib/constructor_sesion'; // Armado y validación de la sesión
import type { Borrador, EjercicioRutina, ModoRutina, PlanSemanalPropio, Rutina, SesionHistorial, TipoSplit, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
export interface ErrorFormulario
{
    campo: string;
    mensaje: string;
}

// VARIABLES
const aviso_sesion = 'Tu sesión expiró. Vuelve a entrar para guardar en la nube.';
const aviso_guardado = 'No se pudo guardar en la nube. Revisa tu conexión e inténtalo de nuevo.';
const aviso_pendiente = 'Guardado en este dispositivo. Se subirá a la nube cuando vuelva la conexión.';
const espera_subida_ms = 800; // Pausa sin escribir antes de subir el registro a medias
let temporizador_subida: ReturnType<typeof setTimeout> | null = null; // Subida pendiente del registro a medias

// FUNCIONES
// Hora actual "14:05" para el aviso de borrador guardado
function hora_actual()
{
    return new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}

// Borrador nuevo para una clave de sesión (newDraft de legacy)
export function crear_borrador(clave_val: string, atleta_val: UsuarioAtleta, hoy_val: Date): Borrador
{
    return {
        fecha: clave_fecha(hoy_val),
        clave: clave_val,
        titulo: titulo_de_clave(clave_val, atleta_val),
        duracion_min: 50,
        ejercicios: construir_ejercicios(clave_val, atleta_val),
        notas: '',
        rpe: null,
        guardado_en: null,
    };
}

// Borrador guardado del atleta activo, o null
export function useBorradorGuardado()
{
    const correo_val = useCuenta((estado) => estado.correo_activo); // Sesión actual

    return useSesionEntrenamiento((estado) => (correo_val ? estado.borradores[correo_val] ?? null : null));
}

// Borrador que se muestra: el guardado, el temporal o uno nuevo con la sesión de hoy (getDraft de legacy)
export function useBorradorActual(atleta_val: UsuarioAtleta | null, hoy_val: Date)
{
    const guardado_val = useBorradorGuardado(); // Borrador persistido
    const temporal_val = useSesionEntrenamiento((estado) => estado.temporal); // Borrador sin guardar

    return useMemo(() =>
    {
        if (guardado_val)
        {
            return guardado_val;
        }

        if (temporal_val)
        {
            return temporal_val;
        }

        return atleta_val ? crear_borrador(clave_por_defecto(atleta_val, hoy_val), atleta_val, hoy_val) : null;
    }, [guardado_val, temporal_val, atleta_val, hoy_val]);
}

// Guarda el borrador del atleta activo (commit de legacy); devuelve la hora del guardado
export function guardar_borrador(borrador_val: Borrador)
{
    const correo_val = useCuenta.getState().correo_activo; // Sesión actual

    if (!correo_val)
    {
        return '';
    }

    const guardado_en = hora_actual(); // Hora del guardado

    useSesionEntrenamiento.setState((estado) => ({ borradores: { ...estado.borradores, [correo_val]: { ...borrador_val, guardado_en, actualizado: Date.now(), en_nube: false } }, temporal: null }));
    programar_subida_borrador();

    return guardado_en;
}

// Empieza un borrador nuevo con la clave elegida y lo guarda (acción newdraft de legacy)
export function iniciar_borrador(clave_val: string, atleta_val: UsuarioAtleta)
{
    guardar_borrador(crear_borrador(clave_val, atleta_val, obtener_hoy()));
    useSesionEntrenamiento.setState({ abiertos: null, enfocado: 0 });
}

// Abre en el registro una sesión ya guardada para corregirla
export function editar_sesion(sesion_val: SesionHistorial, atleta_val: UsuarioAtleta)
{
    guardar_borrador(borrador_desde_sesion(sesion_val, atleta_val));
    useSesionEntrenamiento.setState({ abiertos: null, enfocado: 0 });
}

// Empieza el registro de un día pasado con el split que tocaba ese día
export function registrar_dia(atleta_val: UsuarioAtleta, fecha_val: Date)
{
    guardar_borrador(crear_borrador(clave_por_defecto(atleta_val, fecha_val), atleta_val, fecha_val));
    useSesionEntrenamiento.setState({ abiertos: null, enfocado: 0 });
}

// Borra el borrador del atleta activo
export function descartar_borrador()
{
    const correo_val = useCuenta.getState().correo_activo; // Sesión actual

    // También en la nube, para que no reaparezca en otro dispositivo
    if (temporizador_subida)
    {
        clearTimeout(temporizador_subida);
        temporizador_subida = null;
    }

    void atleta_id_actual().then((atleta_id) => (atleta_id ? eliminar_borrador_bd(atleta_id) : false));

    useSesionEntrenamiento.setState((estado) =>
    {
        const borradores_val = { ...estado.borradores }; // Copia sin el borrador

        if (correo_val)
        {
            delete borradores_val[correo_val];
        }

        return { borradores: borradores_val, temporal: null, abiertos: null, enfocado: 0 };
    });
}

// Borrador guardado del atleta activo, leído fuera de React
function borrador_en_store(): Borrador | null
{
    const correo_val = useCuenta.getState().correo_activo; // Sesión actual

    return correo_val ? useSesionEntrenamiento.getState().borradores[correo_val] ?? null : null;
}

// Deja el borrador del atleta activo tal cual, sin pasar por guardar_borrador (no cambia su hora ni lo vuelve a subir)
function poner_borrador_local(borrador_val: Borrador | null)
{
    const correo_val = useCuenta.getState().correo_activo; // Sesión actual

    if (!correo_val)
    {
        return;
    }

    useSesionEntrenamiento.setState((estado) =>
    {
        const borradores_val = { ...estado.borradores }; // Copia

        if (borrador_val)
        {
            borradores_val[correo_val] = borrador_val;
        }
        else
        {
            delete borradores_val[correo_val];
        }

        return { borradores: borradores_val };
    });
}

// Sube el borrador actual a la nube; si mientras tanto no cambió, queda marcado como subido
async function subir_borrador()
{
    const borrador_val = borrador_en_store(); // Versión a subir
    const atleta_id = borrador_val ? await atleta_id_actual() : null; // Dueño

    if (!borrador_val || !atleta_id || !(await guardar_borrador_bd(borrador_val, atleta_id)))
    {
        return; // Sin conexión: queda pendiente y se sube en la siguiente edición o al volver a entrar
    }

    if (borrador_en_store()?.actualizado === borrador_val.actualizado)
    {
        poner_borrador_local({ ...borrador_val, en_nube: true });
    }
}

// Agrupa las ediciones seguidas: sube un momento después de la última
function programar_subida_borrador()
{
    if (temporizador_subida)
    {
        clearTimeout(temporizador_subida);
    }

    temporizador_subida = setTimeout(() =>
    {
        temporizador_subida = null;
        void subir_borrador();
    }, espera_subida_ms);
}

// Al entrar: deja en el dispositivo el registro a medias más reciente entre este y la nube.
// Si aquí había uno ya subido y en la nube ya no existe, se finalizó o descartó en otro dispositivo.
export async function sincronizar_borrador(atleta_id: string)
{
    const nube_val = await cargar_borrador_bd(atleta_id); // Copia de la nube
    const local_val = borrador_en_store(); // Copia de este dispositivo

    if (nube_val === undefined)
    {
        return; // No se pudo leer: se queda lo local
    }

    if (nube_val && (!local_val || (nube_val.actualizado ?? 0) > (local_val.actualizado ?? 0)))
    {
        poner_borrador_local({ ...nube_val, en_nube: true });
    }
    else if (local_val && !local_val.en_nube)
    {
        await subir_borrador();
    }
    else if (local_val && !nube_val)
    {
        poner_borrador_local(null);
    }
}

// Series ya capturadas en un registro nuevo sin terminar (las ediciones de sesiones guardadas no cuentan)
export function series_en_borrador()
{
    const borrador_val = borrador_en_store(); // Registro en curso

    return borrador_val && !borrador_val.id_sesion ? resumen_sesion(borrador_val).series_hechas : 0;
}

// Cambia el plan activo (plantilla o personalizado). El registro nuevo sin terminar se armó con el plan anterior,
// así que se descarta para que Hoy y Registro muestren lo que toca hoy con el plan elegido.
export async function cambiar_plan_activo(modo_val: ModoRutina): Promise<boolean>
{
    const borrador_val = borrador_en_store(); // Registro en curso

    if (!(await guardar_modo_rutina(modo_val)))
    {
        return false;
    }

    if (borrador_val && !borrador_val.id_sesion)
    {
        descartar_borrador();
    }

    return true;
}

// Cambia el split de la plantilla de VIRTUS (y activa la plantilla). La semana se regenera sola con el split
// nuevo; el registro nuevo sin terminar se armó con el split anterior, así que se descarta.
export async function cambiar_split_virtus(id_val: string): Promise<boolean>
{
    const borrador_val = borrador_en_store(); // Registro en curso

    if (!(await guardar_split_virtus(id_val)))
    {
        return false;
    }

    if (borrador_val && !borrador_val.id_sesion)
    {
        descartar_borrador();
    }

    return true;
}

// Ejercicios abiertos del acordeón y el que alimenta las tarjetas laterales
export function useAcordeonRegistro()
{
    const abiertos_val = useSesionEntrenamiento((estado) => estado.abiertos); // Índices abiertos
    const enfocado_val = useSesionEntrenamiento((estado) => estado.enfocado); // Índice enfocado

    return { abiertos: abiertos_val, enfocado: enfocado_val };
}

// Cambia los ejercicios abiertos y el enfocado
export function cambiar_acordeon(abiertos_val: number[] | null, enfocado_val: number)
{
    useSesionEntrenamiento.setState({ abiertos: abiertos_val, enfocado: enfocado_val });
}

// Agrega un ejercicio al borrador (desde el escáner); avisa si ya estaba (addToDraft de legacy)
export function agregar_al_borrador(atleta_val: UsuarioAtleta, borrador_val: Borrador, nombre_val: string, series_val: number, objetivo_val: string)
{
    if (borrador_val.ejercicios.some((ejercicio_val) => ejercicio_val.nombre === nombre_val))
    {
        notificar('Ya está en tu sesión');

        return;
    }

    const ultima_val = atleta_val.datos.ultima_vez[nombre_val]; // Registro previo
    const nuevo_val = ultima_val
        ? crear_ejercicio_borrador(nombre_val, ultima_val.series, ultima_val.peso, objetivo_val, `Última vez: ${texto_ultima_vez(ultima_val)}`)
        : crear_ejercicio_borrador(nombre_val, series_val, 0, objetivo_val, 'Añadido con el escáner'); // Ejercicio nuevo

    guardar_borrador({ ...borrador_val, ejercicios: [...borrador_val.ejercicios, nuevo_val] });
    notificar('Añadida a tu sesión');
}

// Sube una sesión ya guardada en el dispositivo; si lo logra, deja de estar pendiente
async function subir_sesion(sesion_val: SesionHistorial)
{
    const atleta_id = await atleta_id_actual(); // Dueño de las filas

    if (!atleta_id || !(await guardar_sesion_bd(sesion_val, atleta_id)))
    {
        notificar(aviso_pendiente, 'aviso');

        return;
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        const guardada_val = copia_val.datos.historial.find((item_val) => item_val.id_sesion === sesion_val.id_sesion); // Sesión local

        if (guardada_val)
        {
            delete guardada_val.pendiente_nube;
        }
    });
}

// Agrega una sesión de fuerza al historial, recalcula récords y "última vez" y la sube a la nube.
// Primero se guarda en el dispositivo: un gimnasio sin señal no debe impedir terminar el entrenamiento.
// Con id_existente reemplaza esa sesión (corrección). Devuelve cuántos récords se superaron.
function registrar_sesion_fuerza(sesion_val: SesionHistorial, id_existente?: string)
{
    const sesion_nueva: SesionHistorial = { ...sesion_val, id_sesion: id_existente ?? crear_uuid(), pendiente_nube: true }; // Sesión con id de Supabase
    let records_nuevos = 0; // Récords superados

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        const datos_val = copia_val.datos; // Datos del atleta
        const antes_val = new Map(datos_val.records.map((record_val) => [record_val.nombre, record_val.valor])); // Récords previos

        const indice_val = id_existente ? datos_val.historial.findIndex((item_val) => item_val.id_sesion === id_existente) : -1; // Sesión que se corrige

        if (indice_val >= 0)
        {
            datos_val.historial[indice_val] = sesion_nueva;
        }
        else
        {
            datos_val.historial.push(sesion_nueva);
        }

        datos_val.records = calcular_records(datos_val.historial, datos_val.records);
        datos_val.ultima_vez = calcular_ultima_vez(datos_val.historial, datos_val.ultima_vez);
        records_nuevos = datos_val.records.filter((record_val) => antes_val.has(record_val.nombre) && record_val.valor > antes_val.get(record_val.nombre)!).length;
    });
    void subir_sesion(sesion_nueva);

    return records_nuevos;
}

// Texto del aviso según los récords superados
function texto_records(records_nuevos: number)
{
    return records_nuevos ? ` · ${records_nuevos} récord${records_nuevos > 1 ? 's' : ''} nuevo${records_nuevos > 1 ? 's' : ''}` : '';
}

// Registra a mano una marca (peso × reps en una fecha) desde Récords; se guarda como una sesión de una serie
export function registrar_marca(nombre_val: string, peso_val: number, reps_val: number, fecha_val: string): ErrorFormulario | null
{
    if (nombre_val.trim().length < 2)
    {
        return { campo: 'nombre', mensaje: 'Escribe el nombre del ejercicio.' };
    }

    if (!(peso_val > 0) || peso_val > 500)
    {
        return { campo: 'peso', mensaje: 'Escribe un peso entre 0.5 y 500 kg.' };
    }

    if (!(reps_val >= 1) || reps_val > 100 || !Number.isInteger(reps_val))
    {
        return { campo: 'reps', mensaje: 'Escribe las repeticiones (1 a 100).' };
    }

    if (!fecha_val || fecha_val > clave_fecha(obtener_hoy()))
    {
        return { campo: 'fecha', mensaje: 'Elige una fecha de hoy o anterior.' };
    }

    const sesion_val = constructor_sesion(fecha_val, titulo_marca).duracion(0).ejercicio(nombre_val.trim(), peso_val, String(reps_val)).serie(peso_val, reps_val).construir(); // Sesión de una serie

    notificar('Marca guardada' + texto_records(registrar_sesion_fuerza(sesion_val)));

    return null;
}

// Valida y guarda la sesión en el historial, actualiza última vez y récords (finishReg de legacy).
// Devuelve el mensaje de error o null.
export function finalizar_borrador(borrador_val: Borrador): string | null
{
    const hoy_clave = clave_fecha(obtener_hoy()); // Hoy
    const hechos_val = borrador_val.ejercicios
        .map((ejercicio_val) => ({ ejercicio: ejercicio_val, series: ejercicio_val.series.filter((serie_val) => Number(serie_val.reps) > 0) }))
        .filter((item_val) => item_val.series.length); // Ejercicios con alguna serie

    if (!borrador_val.fecha || borrador_val.fecha > hoy_clave)
    {
        return 'Elige una fecha de hoy o anterior.';
    }

    const otras_val = (atleta_en_store()?.datos.historial ?? []).filter((sesion_item) => !borrador_val.id_sesion || sesion_item.id_sesion !== borrador_val.id_sesion); // Sin la sesión que se corrige

    // Una sola sesión de fuerza por día
    if (sesion_fuerza_del_dia(otras_val, borrador_val.fecha))
    {
        return `Ya registraste un entrenamiento el ${formatear_fecha(borrador_val.fecha)}. Revísalo en Historial o elige otra fecha.`;
    }

    if (!hechos_val.length)
    {
        return 'Registra las repeticiones de al menos una serie.';
    }

    // Toda serie hecha necesita sus kg (0 si fue con el peso corporal)
    for (const { ejercicio, series } of hechos_val)
    {
        const sin_peso = ejercicio.series.findIndex((serie_val) => Number(serie_val.reps) > 0 && (serie_val.peso === '' || !(Number(serie_val.peso) >= 0))); // Primera serie sin kg

        if (sin_peso >= 0 && series.length)
        {
            return `Escribe los kg de la serie ${sin_peso + 1} de ${ejercicio.nombre} (0 si fue con tu peso corporal).`;
        }
    }

    const constructor_val = constructor_sesion(borrador_val.fecha, borrador_val.titulo).duracion(borrador_val.duracion_min).rpe(borrador_val.rpe).notas(borrador_val.notas || ''); // Sesión en armado
    let sesion_val: SesionHistorial; // Sesión validada

    // Cada ejercicio con sus series hechas
    for (const { ejercicio, series } of hechos_val)
    {
        constructor_val.ejercicio(ejercicio.nombre, ejercicio.peso_asignado, ejercicio.reps_objetivo, ejercicio.nota);

        for (const serie_val of series)
        {
            constructor_val.serie(Number(serie_val.peso) || 0, Number(serie_val.reps), serie_val.peso_asignado);
        }
    }

    // El constructor valida al final; su mensaje se muestra al atleta
    try
    {
        sesion_val = constructor_val.construir();
    }
    catch (error_val)
    {
        return (error_val as Error).message;
    }

    const records_nuevos = registrar_sesion_fuerza(sesion_val, borrador_val.id_sesion); // Guarda, recalcula y sube

    // Upper o Lower registrado sin variante armada: lo registrado queda como su primera variante (Upper A, Lower A)
    if (borrador_val.clave.startsWith('l:') && grupos_split_propio[borrador_val.titulo] && !borrador_val.id_sesion)
    {
        const tipo_val = borrador_val.titulo as TipoSplit; // Upper o Lower
        const ejercicios_split: EjercicioRutina[] = (sesion_val.ejercicios ?? []).map((ejercicio_val) => ({ nombre: ejercicio_val.nombre, series: ejercicio_val.series_hechas, reps: parseInt(ejercicio_val.reps_objetivo, 10) || ejercicio_val.reps, ...(/\D/.test(ejercicio_val.reps_objetivo) ? { reps_objetivo: ejercicio_val.reps_objetivo } : {}), peso: ejercicio_val.peso_asignado })); // Ejercicios del split

        void guardar_rutina(null, siguiente_nombre_split(atleta_en_store()?.datos.rutinas ?? [], tipo_val), tipo_val, [...grupos_split_propio[tipo_val]], ejercicios_split);
    }

    descartar_borrador();
    notificar((borrador_val.id_sesion ? 'Entrenamiento actualizado' : 'Entrenamiento guardado') + texto_records(records_nuevos));

    return null;
}

// Atleta activo leído del store (fuera de React)
function atleta_en_store(): UsuarioAtleta | null
{
    const estado_val = useCuenta.getState(); // Estado actual
    const usuario_val = estado_val.correo_activo ? estado_val.usuarios[estado_val.correo_activo] : undefined; // Usuario activo

    return usuario_val?.rol === 'atleta' ? usuario_val : null;
}

// Atleta dueño de las filas, o null con aviso si la sesión de Supabase expiró
async function atleta_id_con_aviso()
{
    const atleta_id = await atleta_id_actual(); // Dueño de las filas

    if (!atleta_id)
    {
        notificar(aviso_sesion, 'aviso');
    }

    return atleta_id;
}

// Valida un split antes de guardarlo; devuelve el error o null
export function validar_split(nombre_val: string, ejercicios_val: EjercicioRutina[], otros_val: Rutina[]): ErrorFormulario | null
{
    const nombre_min = nombre_val.toLocaleLowerCase('es'); // Para comparar sin mayúsculas

    if (nombre_val.length < 2)
    {
        return { campo: 'nombre', mensaje: 'Ponle un nombre al split.' };
    }

    if (nombre_min === nombre_plan.toLocaleLowerCase('es') || otros_val.some((rutina_val) => rutina_val.nombre.toLocaleLowerCase('es') === nombre_min))
    {
        return { campo: 'nombre', mensaje: 'Ya tienes un split con ese nombre.' };
    }

    if (!ejercicios_val.length)
    {
        return { campo: '', mensaje: 'Agrega al menos un ejercicio.' };
    }

    if (new Set(ejercicios_val.map((ejercicio_val) => ejercicio_val.nombre)).size < ejercicios_val.length)
    {
        return { campo: '', mensaje: `«${ejercicios_val.find((ejercicio_val, indice_val) => ejercicios_val.findIndex((item_val) => item_val.nombre === ejercicio_val.nombre) !== indice_val)?.nombre}» está repetido. Quita uno de los dos.` };
    }

    return null;
}

// Crea o edita un split propio (nombre, tipo Upper/Lower, grupos musculares y ejercicios); primero en la nube y luego en el dispositivo.
// Devuelve el error o null (saveRoutine de legacy).
export async function guardar_rutina(id_rutina: string | null, nombre_val: string, tipo_val: TipoSplit, grupos_val: string[], ejercicios_val: EjercicioRutina[]): Promise<ErrorFormulario | null>
{
    const rutinas_val = atleta_en_store()?.datos.rutinas ?? []; // Splits actuales
    const error_val = validar_split(nombre_val, ejercicios_val, rutinas_val.filter((rutina_val) => rutina_val.id !== id_rutina)); // Validación

    if (error_val)
    {
        return error_val;
    }

    const atleta_id = await atleta_id_con_aviso(); // Dueño de las filas
    const rutina_val: Rutina = { id: id_rutina ?? crear_uuid(), nombre: nombre_val, tipo: tipo_val, grupos: grupos_val, ejercicios: ejercicios_val }; // Split a guardar

    if (!atleta_id)
    {
        return { campo: '', mensaje: aviso_sesion };
    }

    if (!(await guardar_rutina_bd(rutina_val, atleta_id)))
    {
        return { campo: '', mensaje: aviso_guardado };
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        const indice_val = copia_val.datos.rutinas.findIndex((rutina_item) => rutina_item.id === rutina_val.id); // Edición o alta

        if (indice_val >= 0)
        {
            copia_val.datos.rutinas[indice_val] = rutina_val;
        }
        else
        {
            copia_val.datos.rutinas.push(rutina_val);
        }
    });
    notificar(id_rutina ? 'Split actualizado' : 'Split guardado');

    return null;
}

// Guarda qué split toca cada día (null = descanso); primero en la nube y luego en el dispositivo
export async function guardar_plan_semanal(plan_val: PlanSemanalPropio): Promise<boolean>
{
    const atleta_val = atleta_en_store(); // Atleta activo
    const atleta_id = await atleta_id_con_aviso(); // Dueño de las filas

    if (!atleta_val || !atleta_id)
    {
        return false;
    }

    if (!(await guardar_plan_bd(plan_val, atleta_val.datos.rutinas, atleta_id)))
    {
        notificar(aviso_guardado, 'aviso');

        return false;
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.plan_semanal = plan_val;
    });

    return true;
}

// Elimina una variante de Upper o Lower
export async function eliminar_rutina(id_rutina: string)
{
    const atleta_val = atleta_en_store(); // Atleta activo
    const atleta_id = await atleta_id_con_aviso(); // Dueño de las filas

    if (!atleta_val || !atleta_id)
    {
        return;
    }

    if (!(await eliminar_rutina_bd(id_rutina, atleta_id)))
    {
        notificar(aviso_guardado, 'aviso');

        return;
    }

    const borrada_val = atleta_val.datos.rutinas.find((rutina_val) => rutina_val.id === id_rutina); // Variante borrada

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.rutinas = copia_val.datos.rutinas.filter((rutina_val) => rutina_val.id !== id_rutina);
    });

    // Los días que usaban esa variante siguen siendo de su tipo (Upper, Push…) y toman otra variante
    if (borrada_val && atleta_val.datos.plan_semanal?.includes(id_rutina))
    {
        const marca_val = marca_de_tipo[tipo_de_split(borrada_val)]; // Marca del tipo

        await guardar_plan_semanal(atleta_val.datos.plan_semanal.map((valor_val) => (valor_val === id_rutina ? marca_val : valor_val)));
    }

    notificar('Split eliminado');
}

// Agrega un ejercicio de una máquina escaneada a la sesión en curso (addScanExercise de legacy)
// Recibe el ejercicio ya resuelto: vale tanto para el catálogo como para las máquinas que la IA identifica fuera de él.
export function agregar_ejercicio_escaner(atleta_val: UsuarioAtleta, borrador_val: Borrador, ejercicio_val: EjercicioMaquina)
{
    agregar_al_borrador(atleta_val, borrador_val, ejercicio_val.nombre, ejercicio_val.series, ejercicio_val.reps);
}

// Registra un bloque HYROX rápido desde Hoy; solo va al historial (decisión D3)
export function guardar_bloque_hyrox(tipo_val: string, tiempo_seg: number, pulso_val: number)
{
    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.historial.push({ fecha: clave_fecha(obtener_hoy()), tipo: 'HYROX', titulo: tipo_val, duracion_min: Math.round(tiempo_seg / 60), tiempo_seg, pulso: pulso_val, sensaciones: 8 });
    });
    notificar('Bloque guardado');
}

// Marca como leídos los mensajes del coach (al abrir Hoy) en el navegador y en Supabase.
// Si la nube falla, vuelven a salir como nuevos en la próxima carga.
export function marcar_mensajes_vistos()
{
    const ids_val: string[] = []; // Mensajes de Supabase que estaban sin leer

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.mensajes.forEach((mensaje_val) =>
        {
            if (!mensaje_val.visto && es_uuid(mensaje_val.id))
            {
                ids_val.push(mensaje_val.id);
            }

            mensaje_val.visto = true;
        });
    });

    return marcar_mensajes_leidos_bd(ids_val);
}
