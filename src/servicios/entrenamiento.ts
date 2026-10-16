'use client';

// IMPORTACIONES
import { useMemo } from 'react'; // Borrador calculado sin efectos
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { useSesionEntrenamiento } from '@/estado/useSesionEntrenamiento'; // Borradores de fuerza
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { modificar_activo } from '@/servicios/cuenta'; // Escritura del usuario activo
import { clave_fecha, obtener_hoy } from '@/lib/fechas'; // Fechas
import { crear_id } from '@/lib/numeros'; // Ids
import { maquinas } from '@/datos/maquinas'; // Máquinas del escáner
import { clave_por_defecto, construir_ejercicios, crear_ejercicio_borrador, texto_ultima_vez, titulo_de_clave } from '@/lib/calculos_entrenamiento'; // Lógica de la sesión
import type { Borrador, EjercicioRegistrado, EjercicioRutina, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const patron_record = /Press|Sentadilla|Peso muerto|Remo|Prensa/; // Ejercicios que estrenan récord al registrarse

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

    useSesionEntrenamiento.setState((estado) => ({ borradores: { ...estado.borradores, [correo_val]: { ...borrador_val, guardado_en } }, temporal: null }));

    return guardado_en;
}

// Empieza un borrador nuevo con la clave elegida y lo guarda (acción newdraft de legacy)
export function iniciar_borrador(clave_val: string, atleta_val: UsuarioAtleta)
{
    guardar_borrador(crear_borrador(clave_val, atleta_val, obtener_hoy()));
    useSesionEntrenamiento.setState({ abiertos: null, enfocado: 0 });
}

// Borra el borrador del atleta activo
export function descartar_borrador()
{
    const correo_val = useCuenta.getState().correo_activo; // Sesión actual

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

// Agrega un ejercicio de una máquina escaneada a la sesión o a la rutina «Escáner» (addScanExercise de legacy)
export function agregar_ejercicio_escaner(atleta_val: UsuarioAtleta, borrador_val: Borrador, indice_maquina: number, indice_ejercicio: number)
{
    const ejercicio_val = maquinas[indice_maquina].ejercicios[indice_ejercicio]; // Ejercicio elegido
    const reps_val = parseInt(ejercicio_val.reps, 10) || 10; // Reps numéricas

    // Con rutinas propias va a la rutina «Escáner»
    if (atleta_val.rutina === 'propia')
    {
        const rutina_val = atleta_val.datos.rutinas.find((rutina_item) => rutina_item.nombre === 'Escáner'); // Rutina existente

        if (rutina_val?.ejercicios.some((item_val) => item_val.nombre === ejercicio_val.nombre))
        {
            notificar('Ya está en tu rutina');

            return;
        }

        modificar_activo<UsuarioAtleta>((copia_val) =>
        {
            let destino_val = copia_val.datos.rutinas.find((rutina_item) => rutina_item.nombre === 'Escáner'); // Rutina destino

            if (!destino_val)
            {
                destino_val = { id: crear_id('r'), nombre: 'Escáner', ejercicios: [] };
                copia_val.datos.rutinas.push(destino_val);
            }

            destino_val.ejercicios.push({ nombre: ejercicio_val.nombre, series: ejercicio_val.series, reps: reps_val, reps_objetivo: ejercicio_val.reps, peso: 0 });
        });
        notificar('Añadida a tu rutina «Escáner»');

        return;
    }

    agregar_al_borrador(atleta_val, borrador_val, ejercicio_val.nombre, ejercicio_val.series, ejercicio_val.reps);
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

    if (!hechos_val.length)
    {
        return 'Registra las repeticiones de al menos una serie.';
    }

    const total_series = hechos_val.reduce((suma_val, item_val) => suma_val + item_val.series.length, 0); // Series hechas
    const volumen_val = Math.round(hechos_val.reduce((suma_val, item_val) => suma_val + item_val.series.reduce((parcial_val, serie_val) => parcial_val + (Number(serie_val.peso) || 0) * Number(serie_val.reps), 0), 0)); // Kilos movidos
    const ejercicios_val: EjercicioRegistrado[] = hechos_val.map(({ ejercicio, series }) => ({
        nombre: ejercicio.nombre,
        series_hechas: series.length,
        reps: Math.round(series.reduce((suma_val, serie_val) => suma_val + Number(serie_val.reps), 0) / series.length),
        peso: Math.max(...series.map((serie_val) => Number(serie_val.peso) || 0)),
        series: series.map((serie_val) => ({ peso: Number(serie_val.peso) || 0, reps: Number(serie_val.reps), peso_asignado: serie_val.peso_asignado })),
        peso_asignado: ejercicio.peso_asignado,
        reps_objetivo: ejercicio.reps_objetivo,
        ...(ejercicio.nota ? { nota: ejercicio.nota } : {}),
    })); // Ejercicios registrados
    let records_nuevos = 0; // Récords superados

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        const datos_val = copia_val.datos; // Datos del atleta

        datos_val.historial.push({
            fecha: borrador_val.fecha,
            tipo: 'Fuerza',
            titulo: borrador_val.titulo,
            duracion_min: borrador_val.duracion_min,
            volumen: volumen_val,
            series: total_series,
            rpe: borrador_val.rpe,
            sensaciones: borrador_val.rpe ? 11 - borrador_val.rpe : 8,
            molestia: 0,
            pump: 0,
            notas: borrador_val.notas || '',
            ejercicios: ejercicios_val,
        });

        // Última vez y récords de cada ejercicio
        for (const ejercicio_val of ejercicios_val)
        {
            const record_val = datos_val.records.find((record_item) => record_item.nombre === ejercicio_val.nombre); // Récord actual

            datos_val.ultima_vez[ejercicio_val.nombre] = { series: ejercicio_val.series_hechas, reps: ejercicio_val.reps, peso: ejercicio_val.peso, fecha: borrador_val.fecha };

            if (record_val && ejercicio_val.peso > record_val.valor)
            {
                record_val.previo = record_val.valor;
                record_val.valor = ejercicio_val.peso;
                record_val.fecha = borrador_val.fecha;
                records_nuevos = records_nuevos + 1;
            }
            else if (!record_val && ejercicio_val.peso > 0 && patron_record.test(ejercicio_val.nombre))
            {
                datos_val.records.push({ nombre: ejercicio_val.nombre, valor: ejercicio_val.peso, previo: ejercicio_val.peso, fecha: borrador_val.fecha });
            }
        }
    });
    descartar_borrador();
    notificar(records_nuevos ? `Entrenamiento guardado · ${records_nuevos} récord${records_nuevos > 1 ? 's' : ''} nuevo${records_nuevos > 1 ? 's' : ''}` : 'Entrenamiento guardado');

    return null;
}

// Guarda una rutina propia; devuelve el error o null (saveRoutine de legacy)
export function crear_rutina(nombre_val: string, ejercicios_val: EjercicioRutina[]): { campo: string; mensaje: string } | null
{
    if (nombre_val.length < 2)
    {
        return { campo: 'nombre', mensaje: 'Ponle un nombre a la rutina.' };
    }

    if (!ejercicios_val.length)
    {
        return { campo: '', mensaje: 'Agrega al menos un ejercicio.' };
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.rutinas.push({ id: crear_id('r'), nombre: nombre_val, ejercicios: ejercicios_val });
    });
    notificar('Rutina guardada');

    return null;
}

// Elimina una rutina propia
export function eliminar_rutina(id_rutina: string)
{
    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.rutinas = copia_val.datos.rutinas.filter((rutina_val) => rutina_val.id !== id_rutina);
    });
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

// Marca como leídos los mensajes del coach (al abrir Hoy)
export function marcar_mensajes_vistos()
{
    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.mensajes.forEach((mensaje_val) =>
        {
            mensaje_val.visto = true;
        });
    });
}
