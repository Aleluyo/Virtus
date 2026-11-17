'use client';

// IMPORTACIONES
import { useMemo } from 'react'; // Listas derivadas
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { useCuenta } from '@/estado/useCuenta'; // Sesión activa
import { modificar_activo, modificar_usuario, useCoachActivo, useUsuarios } from '@/servicios/cuenta'; // Cuentas
import { guardar_preferencias_bd, marcar_avisos_bd, usuario_id_actual } from '@/servicios/coach_repositorio'; // Persistencia del coach
import { borrar_nota_coach_bd, cargar_notas_coach_bd, insertar_nota_coach_bd } from '@/servicios/notas_coach_repositorio'; // Notas en Supabase
import { calc_cumplimiento, resultado_ejercicio, sesiones_fuerza, texto_peso } from '@/lib/calculos_entrenamiento'; // Cumplimiento
import { clave_fecha, dias_entre, fecha_de_clave, fecha_mas_reciente, formatear_fecha, sumar_dias } from '@/lib/fechas'; // Fechas
import { formatear_kg } from '@/lib/formato'; // Formato de texto
import { crear_id } from '@/lib/numeros'; // Ids de las notas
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

            const ultima_fecha = fecha_mas_reciente(atleta_val.datos.historial); // Última actividad
            const dias_val = ultima_fecha ? dias_entre(fecha_de_clave(ultima_fecha), hoy_val) : 99; // Días sin registrar

            if (dias_val >= preferencias_val.inactividad)
            {
                eventos_val.push({ id: `i:${atleta_val.correo}:${hoy_clave}`, tipo: 'alerta', fecha: hoy_clave, atleta: atleta_val, texto: `${nombre_corto} lleva ${dias_val} días sin registrar`, detalle: 'Sin actividad reciente', href: href_ficha(atleta_val, 'rutina') });
            }
        }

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

// Envía un mensaje breve a un atleta; lo verá en Hoy (sendMessage de legacy).
// ponytail: igual que las notas, el hilo vive en este navegador hasta que el módulo del atleta migre.
export function enviar_mensaje(correo_atleta: string, nombre_coach: string, texto_val: string)
{
    modificar_usuario<UsuarioAtleta>(correo_atleta, (copia_val) =>
    {
        copia_val.datos.mensajes.push({ id: 'm' + Date.now(), fecha: clave_fecha(new Date()), de: nombre_coach, texto: texto_val, visto: false });
    });
}

// Deja una indicación al atleta para un ejercicio (o general si ejercicio_val es null); la ve al registrar.
// Con atleta real se guarda en Supabase (notas_coach); los atletas de ejemplo solo viven en este navegador.
export async function guardar_nota_coach(correo_atleta: string, nombre_coach: string, ejercicio_val: string | null, texto_val: string): Promise<boolean>
{
    const atleta_val = useCuenta.getState().usuarios[correo_atleta]; // Atleta destino
    let nota_val: NotaCoach = { id: crear_id('n'), fecha: clave_fecha(new Date()), creado: new Date().toISOString(), coach: nombre_coach, ejercicio: ejercicio_val, texto: texto_val }; // Nota local

    if (atleta_val?.rol === 'atleta' && atleta_val.id && !atleta_val.demo)
    {
        const coach_val = coach_activo(); // Autor
        const coach_id = coach_val?.id ?? await usuario_id_actual(); // Id del coach en Supabase
        const guardada_val = coach_id ? await insertar_nota_coach_bd(coach_id, atleta_val.id, nombre_coach, ejercicio_val, texto_val) : null; // Fila creada

        if (!guardada_val)
        {
            notificar('No se pudo guardar la nota en la nube.', 'aviso');

            return false;
        }

        nota_val = guardada_val;
    }

    modificar_usuario<UsuarioAtleta>(correo_atleta, (copia_val) =>
    {
        copia_val.datos.notas_coach = [...(copia_val.datos.notas_coach ?? []), nota_val];
    });

    return true;
}

// Borra una indicación del coach (en Supabase si ya está en la nube)
export async function eliminar_nota_coach(correo_atleta: string, nota_val: NotaCoach): Promise<boolean>
{
    if (nota_val.coach_id && !(await borrar_nota_coach_bd(nota_val.id)))
    {
        notificar('No se pudo borrar la nota.', 'aviso');

        return false;
    }

    modificar_usuario<UsuarioAtleta>(correo_atleta, (copia_val) =>
    {
        copia_val.datos.notas_coach = (copia_val.datos.notas_coach ?? []).filter((nota_item) => nota_item.id !== nota_val.id);
    });

    return true;
}

// Orden de las notas: recientes primero
export function ordenar_notas_coach(notas_val: NotaCoach[]): NotaCoach[]
{
    return notas_val.slice().sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha) || (b_val.creado ?? b_val.id).localeCompare(a_val.creado ?? a_val.id));
}

// Atleta: trae de Supabase las notas que le dejaron sus coaches
export async function sincronizar_notas_atleta(): Promise<boolean>
{
    const estado_val = useCuenta.getState(); // Estado actual
    const correo_val = estado_val.correo_activo; // Sesión de la app
    const atleta_val = correo_val ? estado_val.usuarios[correo_val] : undefined; // Usuario activo

    if (!correo_val || atleta_val?.rol !== 'atleta' || atleta_val.demo)
    {
        return false;
    }

    const atleta_id = atleta_val.id ?? await usuario_id_actual(); // Dueño de las notas
    const notas_val = atleta_id ? await cargar_notas_coach_bd([atleta_id]) : null; // Notas de la nube

    if (!atleta_id || !notas_val)
    {
        return false;
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.notas_coach = notas_val.get(atleta_id) ?? [];
    });

    return true;
}

// Cumplimiento de un atleta en las últimas 4 semanas
export function cumplimiento_atleta(atleta_val: UsuarioAtleta, hoy_val: Date)
{
    return calc_cumplimiento(atleta_val.datos.historial, hoy_val);
}

// Datos derivados de cada cliente para su tarjeta: videos pendientes, cumplimiento y última actividad
export function resumen_cartera(clientes_val: UsuarioAtleta[], hoy_val: Date)
{
    return clientes_val.map((atleta_val) => ({
        atleta: atleta_val,
        pendientes: atleta_val.datos.videos.filter((video_val) => video_val.estado === 'Pendiente').length,
        porcentaje: cumplimiento_atleta(atleta_val, hoy_val),
        ultima: fecha_mas_reciente(atleta_val.datos.historial),
    }));
}
