'use client';

// IMPORTACIONES
import { useMemo } from 'react'; // Listas derivadas
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { useCuenta } from '@/estado/useCuenta'; // Sesión activa
import { modificar_activo, modificar_usuario, useCoachActivo, useUsuarios } from '@/servicios/cuenta'; // Cuentas
import { guardar_preferencias_bd, marcar_avisos_bd, usuario_id_actual } from '@/servicios/coach_repositorio'; // Persistencia del coach
import { borrar_nota_bd, enviar_mensaje_bd, guardar_nota_bd, vinculo_activo_bd } from '@/servicios/mensajes_repositorio'; // Mensajes y notas en Supabase
import { calc_cumplimiento, resultado_ejercicio, sesiones_fuerza, texto_peso } from '@/lib/calculos_entrenamiento'; // Cumplimiento
import { cumplimiento_hyrox, delta_contra_anterior, es_completo, estaciones_hechas, estaciones_mas_lentas, estado_roxzone, promedio_roxzone, texto_diferencia, tiempo_total } from '@/lib/calculos_hyrox'; // HYROX
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import { clave_fecha, dias_entre, fecha_de_clave, fecha_mas_reciente, formatear_fecha, sumar_dias } from '@/lib/fechas'; // Fechas
import { formatear_kg } from '@/lib/formato'; // Formato de texto
import { es_uuid } from '@/lib/numeros'; // Ids de Supabase
import type { NotaCoach, PreferenciasCoach, Usuario, UsuarioAtleta, UsuarioCoach, VideoTecnica } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
export type TipoEvento = 'video' | 'entreno' | 'alerta' | 'foto';

export interface EventoCoach
{
    id: string;
    tipo: TipoEvento;
    fecha: string;
    atleta: UsuarioAtleta;
    texto: string;
    detalle: string;
    href: string;
}

export interface SolicitudRevision
{
    atleta: UsuarioAtleta;
    video: VideoTecnica;
}

// VARIABLES
const preferencias_base: PreferenciasCoach = { videos: true, entrenos: true, alertas: true, fotos: true, inactividad: 5 }; // Valores por defecto

// FUNCIONES
// Coach con sesión abierta, o null
function coach_activo(): UsuarioCoach | null
{
    const estado_val = useCuenta.getState(); // Estado actual
    const usuario_val = estado_val.correo_activo ? estado_val.usuarios[estado_val.correo_activo] : undefined; // Usuario activo

    return usuario_val?.rol === 'coach' ? usuario_val : null;
}

// Preferencias del coach con sus valores por defecto (prefs de legacy)
export function preferencias_de(coach_val: UsuarioCoach): PreferenciasCoach
{
    return { ...preferencias_base, ...(coach_val.preferencias ?? {}) };
}

// Enlace a la ficha de un atleta con su pestaña
export function href_ficha(atleta_val: UsuarioAtleta, pestana_val?: string, extra_val = '')
{
    return `/coach/atletas/${encodeURIComponent(atleta_val.correo)}${pestana_val ? `?pestana=${pestana_val}${extra_val}` : ''}`;
}

// Enlace a la revisión detallada de un video
export function href_revision(atleta_val: UsuarioAtleta, video_val: VideoTecnica)
{
    return `/coach/bandeja/${encodeURIComponent(atleta_val.correo + '|' + video_val.id)}`;
}

// Atletas registrados con datos, por nombre (clients de legacy).
// Un mismo atleta puede estar dos veces en el store (su copia local y la que carga el coach); gana la del coach.
export function lista_clientes(usuarios_val: Record<string, Usuario>, correo_coach: string)
{
    const por_id = new Map<string, UsuarioAtleta>(); // Una entrada por cuenta de Supabase

    for (const usuario_val of Object.values(usuarios_val))
    {
        if (usuario_val.correo === correo_coach || usuario_val.rol !== 'atleta' || !usuario_val.datos.historial || !usuario_val.cargado_coach)
        {
            continue;
        }

        const clave_val = usuario_val.id ?? usuario_val.correo; // El id evita duplicados
        const previo_val = por_id.get(clave_val); // Entrada ya guardada

        if (!previo_val || (usuario_val.cargado_coach && !previo_val.cargado_coach))
        {
            por_id.set(clave_val, usuario_val);
        }
    }

    return [...por_id.values()].sort((a_val, b_val) => a_val.nombre.localeCompare(b_val.nombre, 'es'));
}

// Videos de todos los clientes, del más reciente al más antiguo (requests de legacy)
export function lista_solicitudes(clientes_val: UsuarioAtleta[])
{
    return clientes_val
        .flatMap((atleta_val) => atleta_val.datos.videos.map((video_val) => ({ atleta: atleta_val, video: video_val })))
        .sort((a_val, b_val) => b_val.video.fecha.localeCompare(a_val.video.fecha) || b_val.video.id.localeCompare(a_val.video.id));
}

// Fecha de la última actividad del atleta: sesiones, carreras, bloques rápidos y simulacros de HYROX
export function ultima_actividad(atleta_val: UsuarioAtleta)
{
    return fecha_mas_reciente([...atleta_val.datos.historial, ...atleta_val.datos.simulacros]);
}

// Notificaciones de HYROX de un atleta: simulacro o bloque registrado en la semana, estaciones más lentas que su
// mejor marca y Roxzone lenta en el último simulacro completo de 14 días (equivalentes de las de fuerza)
function eventos_hyrox(atleta_val: UsuarioAtleta, preferencias_val: PreferenciasCoach, desde_7: string, desde_14: string): EventoCoach[]
{
    const eventos_val: EventoCoach[] = []; // Eventos generados
    const nombre_corto = atleta_val.nombre.split(' ')[0]; // Nombre de pila
    const simulacros_val = atleta_val.datos.simulacros.slice().sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha)); // Del más antiguo al más reciente
    const href_val = href_ficha(atleta_val, 'hyrox'); // Pestaña HYROX de la ficha

    // Último simulacro o bloque parcial de la semana, y último bloque rápido de Hoy
    if (preferencias_val.entrenos)
    {
        const simulacro_val = simulacros_val.filter((item_val) => item_val.fecha >= desde_7).slice(-1)[0]; // Simulacro de la semana

        if (simulacro_val)
        {
            const delta_val = delta_contra_anterior(simulacros_val, simulacro_val); // Contra el anterior
            const detalle_val = es_completo(simulacro_val)
                ? `${formatear_tiempo(tiempo_total(simulacro_val))}${delta_val == null ? ' · Primer simulacro de la categoría' : ` · ${texto_diferencia(delta_val)} vs. anterior`}`
                : `${estaciones_hechas(simulacro_val)}/8 estaciones · ${formatear_tiempo(tiempo_total(simulacro_val))}`; // Tiempo y comparación

            eventos_val.push({ id: `s:${atleta_val.correo}:${simulacro_val.id}`, tipo: 'entreno', fecha: simulacro_val.fecha, atleta: atleta_val, texto: `${nombre_corto} registró ${es_completo(simulacro_val) ? 'un simulacro' : 'un bloque parcial'} ${simulacro_val.categoria}`, detalle: detalle_val, href: href_val });
        }

        for (const bloque_val of atleta_val.datos.historial.filter((item_val) => item_val.tipo === 'HYROX' && item_val.fecha >= desde_7).slice(-1))
        {
            eventos_val.push({ id: `b:${atleta_val.correo}:${bloque_val.id_bloque ?? bloque_val.fecha + bloque_val.titulo}`, tipo: 'entreno', fecha: bloque_val.fecha, atleta: atleta_val, texto: `${nombre_corto} registró ${bloque_val.titulo}`, detalle: `${formatear_tiempo(bloque_val.tiempo_seg ?? bloque_val.duracion_min * 60)}${bloque_val.pulso ? ` · ${bloque_val.pulso} lpm` : ''}`, href: href_val });
        }
    }

    // Último simulacro completo de 14 días: estaciones más lentas que su mejor marca y Roxzone lenta
    if (preferencias_val.alertas)
    {
        const ultimo_val = simulacros_val.filter((item_val) => es_completo(item_val) && item_val.fecha >= desde_14).slice(-1)[0]; // Último simulacro completo

        if (ultimo_val)
        {
            for (const lenta_val of estaciones_mas_lentas(simulacros_val, ultimo_val))
            {
                eventos_val.push({ id: `a:${atleta_val.correo}:${ultimo_val.id}:${lenta_val.estacion.numero}`, tipo: 'alerta', fecha: ultimo_val.fecha, atleta: atleta_val, texto: `${nombre_corto} fue más lento en ${lenta_val.estacion.nombre} que su mejor marca`, detalle: `${formatear_tiempo(lenta_val.tiempo_seg)} vs. ${formatear_tiempo(lenta_val.mejor_seg)} (+${formatear_tiempo(lenta_val.diferencia_seg)})`, href: href_val });
            }

            const roxzone_val = promedio_roxzone(ultimo_val); // Segundos por transición

            if (estado_roxzone(roxzone_val) === 'lenta')
            {
                eventos_val.push({ id: `a:${atleta_val.correo}:${ultimo_val.id}:roxzone`, tipo: 'alerta', fecha: ultimo_val.fecha, atleta: atleta_val, texto: `${nombre_corto} tuvo Roxzone lenta en su último simulacro`, detalle: `Promedio ${roxzone_val} s por transición`, href: href_val });
            }
        }
    }

    return eventos_val;
}

// Notificaciones de los últimos 14 días según las preferencias (coachEvents de legacy)
export function eventos_coach(clientes_val: UsuarioAtleta[], preferencias_val: PreferenciasCoach, hoy_val: Date)
{
    const eventos_val: EventoCoach[] = []; // Eventos generados
    const desde_14 = clave_fecha(sumar_dias(hoy_val, -14)); // Inicio de alertas
    const desde_7 = clave_fecha(sumar_dias(hoy_val, -7)); // Inicio de entrenos y fotos
    const hoy_clave = clave_fecha(hoy_val); // Hoy

    // Cada cliente
    for (const atleta_val of clientes_val)
    {
        const nombre_corto = atleta_val.nombre.split(' ')[0]; // Nombre de pila

        // Videos pendientes
        if (preferencias_val.videos)
        {
            for (const video_val of atleta_val.datos.videos.filter((item_val) => item_val.estado === 'Pendiente'))
            {
                eventos_val.push({ id: `v:${atleta_val.correo}:${video_val.id}`, tipo: 'video', fecha: video_val.fecha, atleta: atleta_val, texto: `${atleta_val.nombre} envió un video de ${video_val.ejercicio}`, detalle: video_val.escenario === 'Running' ? 'Video de running' : `${texto_peso(video_val.peso)}${video_val.reps ? ` · ${video_val.reps} reps` : ''}`, href: href_ficha(atleta_val, 'video') });
            }
        }

        // Último entreno de fuerza de la semana
        if (preferencias_val.entrenos)
        {
            for (const sesion_val of atleta_val.datos.historial.filter((item_val) => item_val.fecha >= desde_7 && item_val.tipo === 'Fuerza').slice(-1))
            {
                eventos_val.push({ id: `h:${atleta_val.correo}:${sesion_val.fecha}:${sesion_val.titulo}`, tipo: 'entreno', fecha: sesion_val.fecha, atleta: atleta_val, texto: `${nombre_corto} registró ${sesion_val.titulo}`, detalle: `${sesion_val.series} series · ${sesion_val.duracion_min} min`, href: href_ficha(atleta_val, 'rutina') });
            }
        }

        // Peso no logrado e inactividad
        if (preferencias_val.alertas)
        {
            const ultima_sesion = sesiones_fuerza(atleta_val.datos.historial).slice(-1)[0]; // Última sesión de fuerza

            if (ultima_sesion && ultima_sesion.fecha >= desde_14)
            {
                for (const ejercicio_val of ultima_sesion.ejercicios ?? [])
                {
                    const resultado_val = resultado_ejercicio(ejercicio_val); // Cumplimiento

                    if (!resultado_val.logrado && resultado_val.peso_usado < resultado_val.peso_asignado)
                    {
                        eventos_val.push({ id: `a:${atleta_val.correo}:${ultima_sesion.fecha}:${ejercicio_val.nombre}`, tipo: 'alerta', fecha: ultima_sesion.fecha, atleta: atleta_val, texto: `${nombre_corto} marcó peso "No logrado" en ${ejercicio_val.nombre}`, detalle: ejercicio_val.nota ? `Comentario: ${ejercicio_val.nota}` : `${formatear_kg(resultado_val.peso_usado)} de ${formatear_kg(resultado_val.peso_asignado)}`, href: href_ficha(atleta_val, 'rutina') });
                    }
                }
            }

            const ultima_fecha = ultima_actividad(atleta_val); // Última actividad, con los simulacros de HYROX
            const dias_val = ultima_fecha ? dias_entre(fecha_de_clave(ultima_fecha), hoy_val) : 99; // Días sin registrar

            if (dias_val >= preferencias_val.inactividad)
            {
                eventos_val.push({ id: `i:${atleta_val.correo}:${hoy_clave}`, tipo: 'alerta', fecha: hoy_clave, atleta: atleta_val, texto: `${nombre_corto} lleva ${dias_val} días sin registrar`, detalle: 'Sin actividad reciente', href: href_ficha(atleta_val, atleta_val.disciplina === 'Running' ? 'running' : 'rutina') }); // El atleta de Running abre su pestaña; no tiene "Rutina y Pesos"
            }
        }

        // HYROX: simulacros, bloques y sus alertas
        eventos_val.push(...eventos_hyrox(atleta_val, preferencias_val, desde_7, desde_14));

        // Fotos de avance de la semana: un aviso por día, no uno por ángulo
        if (preferencias_val.fotos)
        {
            const por_dia = new Map<string, string[]>(); // Día → ángulos subidos

            for (const foto_val of atleta_val.datos.fotos.filter((item_val) => item_val.fecha >= desde_7))
            {
                por_dia.set(foto_val.fecha, [...(por_dia.get(foto_val.fecha) ?? []), foto_val.angulo]);
            }

            for (const [fecha_val, angulos_val] of por_dia)
            {
                eventos_val.push({ id: `f:${atleta_val.correo}:${fecha_val}`, tipo: 'foto', fecha: fecha_val, atleta: atleta_val, texto: `${nombre_corto} subió fotos de avance`, detalle: `${angulos_val.length === 4 ? 'Los 4 ángulos' : angulos_val.join(', ')} · ${formatear_fecha(fecha_val)}`, href: href_ficha(atleta_val, 'fotos') });
            }
        }
    }

    const vistos_val = new Set<string>(); // Ids ya agregados

    return eventos_val
        .filter((evento_val) => !vistos_val.has(evento_val.id) && Boolean(vistos_val.add(evento_val.id)))
        .sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha) || a_val.id.localeCompare(b_val.id));
}

// Clientes, solicitudes, eventos y no leídos del coach activo
export function useDatosCoach(hoy_val: Date)
{
    const coach_val = useCoachActivo(); // Coach con sesión
    const usuarios_val = useUsuarios(); // Todas las cuentas

    return useMemo(() =>
    {
        if (!coach_val)
        {
            return null;
        }

        const clientes_val = lista_clientes(usuarios_val, coach_val.correo); // Atletas
        const solicitudes_val = lista_solicitudes(clientes_val); // Videos
        const eventos_val = eventos_coach(clientes_val, preferencias_de(coach_val), hoy_val); // Notificaciones
        const vistos_val = new Set(coach_val.notificaciones_vistas ?? []); // Leídas

        return {
            coach: coach_val,
            clientes: clientes_val,
            solicitudes: solicitudes_val,
            pendientes: solicitudes_val.filter((solicitud_val) => solicitud_val.video.estado === 'Pendiente').length,
            eventos: eventos_val,
            vistos: vistos_val,
            no_leidos: eventos_val.filter((evento_val) => !vistos_val.has(evento_val.id)).length,
        };
    }, [coach_val, usuarios_val, hoy_val]);
}

// Guarda los avisos leídos en Supabase y, si sale bien, en el dispositivo
async function marcar_vistos(ids_val: string[]): Promise<boolean>
{
    const coach_val = coach_activo(); // Coach con sesión

    if (!coach_val || !ids_val.length)
    {
        return false;
    }

    const coach_id = coach_val.id ?? await usuario_id_actual(); // Dueño de los avisos

    if (!coach_id)
    {
        return false;
    }

    if (!(await marcar_avisos_bd(coach_id, ids_val)))
    {
        notificar('No se pudieron guardar las notificaciones leídas.', 'aviso');

        return false;
    }

    modificar_activo<UsuarioCoach>((copia_val) =>
    {
        copia_val.notificaciones_vistas = [...new Set([...(copia_val.notificaciones_vistas ?? []), ...ids_val])];
    });

    return true;
}

// Marca una notificación como leída
export function marcar_evento_visto(id_evento: string): Promise<boolean>
{
    return marcar_vistos([id_evento]);
}

// Marca todas las notificaciones como leídas
export function marcar_todo_visto(ids_eventos: string[]): Promise<boolean>
{
    return marcar_vistos(ids_eventos);
}

// Guarda las preferencias de notificación en Supabase y luego en el dispositivo.
// ponytail: "fotos" no tiene columna en perfiles_coach, así que solo se guarda en este navegador.
export async function guardar_preferencias(preferencias_val: PreferenciasCoach): Promise<boolean>
{
    const coach_val = coach_activo(); // Coach con sesión

    if (!coach_val)
    {
        return false;
    }

    const coach_id = coach_val.id ?? await usuario_id_actual(); // Dueño de las preferencias

    if (!coach_id || !(await guardar_preferencias_bd(coach_id, preferencias_val)))
    {
        notificar('No se pudieron guardar los ajustes.', 'aviso');

        return false;
    }

    modificar_activo<UsuarioCoach>((copia_val) =>
    {
        copia_val.preferencias = preferencias_val;
    });
    notificar('Ajustes guardados');

    return true;
}

// Vínculo activo con el atleta; avisa si no existe (por ejemplo, si el atleta terminó el vínculo)
async function vinculo_con(atleta_val: UsuarioAtleta)
{
    const vinculo_val = atleta_val.id ? await vinculo_activo_bd(atleta_val.id) : null; // Vínculo en Supabase

    if (!vinculo_val)
    {
        notificar(`Ya no tienes un vínculo activo con ${atleta_val.nombre.split(' ')[0]}.`, 'aviso');
    }

    return vinculo_val;
}

// Envía un mensaje breve a un atleta; lo verá en Hoy en cualquier dispositivo (sendMessage de legacy). Devuelve si se envió.
export async function enviar_mensaje(atleta_val: UsuarioAtleta, nombre_coach: string, texto_val: string): Promise<boolean>
{
    const vinculo_val = await vinculo_con(atleta_val); // Vínculo coach–atleta

    if (!vinculo_val)
    {
        return false;
    }

    const fila_val = await enviar_mensaje_bd(vinculo_val.id, vinculo_val.coach_id, texto_val); // Mensaje en Supabase

    if (!fila_val)
    {
        notificar('No se pudo enviar el mensaje. Revisa tu conexión e inténtalo de nuevo.', 'aviso');

        return false;
    }

    modificar_usuario<UsuarioAtleta>(atleta_val.correo, (copia_val) =>
    {
        copia_val.datos.mensajes.push({ id: fila_val.id, fecha: clave_fecha(new Date(fila_val.creado_en)), de: nombre_coach, texto: texto_val, visto: false });
    });

    return true;
}

// Deja una indicación al atleta para un ejercicio (o general si ejercicio_val es null); la ve al registrar. Devuelve si se guardó.
export async function guardar_nota_coach(atleta_val: UsuarioAtleta, nombre_coach: string, ejercicio_val: string | null, texto_val: string): Promise<boolean>
{
    const vinculo_val = await vinculo_con(atleta_val); // Vínculo coach–atleta

    if (!vinculo_val || !atleta_val.id)
    {
        return false;
    }

    const fila_val = await guardar_nota_bd({ vinculo_id: vinculo_val.id, atleta_id: atleta_val.id, coach_id: vinculo_val.coach_id, ejercicio: ejercicio_val, texto: texto_val }); // Nota en Supabase

    if (!fila_val)
    {
        notificar('No se pudo guardar la nota. Revisa tu conexión e inténtalo de nuevo.', 'aviso');

        return false;
    }

    modificar_usuario<UsuarioAtleta>(atleta_val.correo, (copia_val) =>
    {
        copia_val.datos.notas_coach = [...(copia_val.datos.notas_coach ?? []), { id: fila_val.id, fecha: clave_fecha(new Date(fila_val.creado_en)), coach: nombre_coach, ejercicio: ejercicio_val, texto: texto_val }];
    });

    return true;
}

// Borra una indicación del coach en Supabase y en el navegador. Devuelve si se borró.
export async function eliminar_nota_coach(correo_atleta: string, id_nota: string): Promise<boolean>
{
    // Las notas viejas que solo vivían en este navegador (id sin formato UUID) no existen en Supabase
    if (es_uuid(id_nota) && !(await borrar_nota_bd(id_nota)))
    {
        notificar('No se pudo borrar la nota. Inténtalo de nuevo.', 'aviso');

        return false;
    }

    modificar_usuario<UsuarioAtleta>(correo_atleta, (copia_val) =>
    {
        copia_val.datos.notas_coach = (copia_val.datos.notas_coach ?? []).filter((nota_item) => nota_item.id !== id_nota);
    });

    return true;
}

// Orden de las notas: recientes primero
export function ordenar_notas_coach(notas_val: NotaCoach[]): NotaCoach[]
{
    return notas_val.slice().sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha) || (b_val.creado ?? b_val.id).localeCompare(a_val.creado ?? a_val.id));
}

// Cumplimiento de un atleta en las últimas 4 semanas: series cumplidas en fuerza; en HYROX, qué tan cerca quedó
// su mejor simulacro del objetivo de su categoría
export function cumplimiento_atleta(atleta_val: UsuarioAtleta, hoy_val: Date)
{
    return atleta_val.disciplina === 'HYROX' ? cumplimiento_hyrox(atleta_val.datos.simulacros, atleta_val.datos.metas_hyrox, hoy_val) : calc_cumplimiento(atleta_val.datos.historial, hoy_val);
}

// Datos derivados de cada cliente para su tarjeta: videos pendientes, cumplimiento y última actividad
export function resumen_cartera(clientes_val: UsuarioAtleta[], hoy_val: Date)
{
    return clientes_val.map((atleta_val) => ({
        atleta: atleta_val,
        pendientes: atleta_val.datos.videos.filter((video_val) => video_val.estado === 'Pendiente').length,
        porcentaje: cumplimiento_atleta(atleta_val, hoy_val),
        ultima: ultima_actividad(atleta_val),
    }));
}
