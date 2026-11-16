'use client';

// IMPORTACIONES
import { useMemo } from 'react'; // Listas derivadas
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { useCuenta } from '@/estado/useCuenta'; // Cuentas en el dispositivo
import { eliminar_nota_bd, enviar_mensaje_bd, es_atleta_vinculado, guardar_nota_bd } from '@/servicios/coaching_bd'; // Mensajes y notas en Supabase
import { modificar_activo, modificar_usuario, useCoachActivo, useUsuarios } from '@/servicios/cuenta'; // Cuentas
import { calc_cumplimiento, resultado_ejercicio, sesiones_fuerza, texto_peso } from '@/lib/calculos_entrenamiento'; // Cumplimiento
import { clave_fecha, dias_entre, fecha_de_clave, fecha_mas_reciente, formatear_fecha, sumar_dias } from '@/lib/fechas'; // Fechas
import { formatear_kg } from '@/lib/formato'; // Formato de texto
import { crear_id } from '@/lib/numeros'; // Ids de las notas
import type { PreferenciasCoach, Usuario, UsuarioAtleta, UsuarioCoach, VideoTecnica } from '@/tipos/dominio'; // Tipos de dominio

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

// Atletas registrados con datos, por nombre (clients de legacy)
export function lista_clientes(usuarios_val: Record<string, Usuario>, correo_coach: string)
{
    return Object.values(usuarios_val)
        .filter((usuario_val): usuario_val is UsuarioAtleta => usuario_val.correo !== correo_coach && usuario_val.rol === 'atleta' && Boolean(usuario_val.datos?.historial))
        .sort((a_val, b_val) => a_val.nombre.localeCompare(b_val.nombre, 'es'));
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
                eventos_val.push({ id: `v:${atleta_val.correo}:${video_val.id}`, tipo: 'video', fecha: video_val.fecha, atleta: atleta_val, texto: `${atleta_val.nombre} envió un video de ${video_val.ejercicio}`, detalle: `${texto_peso(video_val.peso)}${video_val.reps ? ` · ${video_val.reps} reps` : ''}`, href: href_ficha(atleta_val, 'video') });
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

        // Fotos de progreso de la semana
        if (preferencias_val.fotos)
        {
            for (const foto_val of atleta_val.datos.fotos.filter((item_val) => item_val.fecha >= desde_7))
            {
                eventos_val.push({ id: `f:${atleta_val.correo}:${foto_val.id}`, tipo: 'foto', fecha: foto_val.fecha, atleta: atleta_val, texto: `${nombre_corto} subió fotos de progreso`, detalle: `${foto_val.angulo} · ${formatear_fecha(foto_val.fecha)}`, href: href_ficha(atleta_val, 'fotos') });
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

// Marca una notificación como leída
export function marcar_evento_visto(id_evento: string)
{
    modificar_activo<UsuarioCoach>((copia_val) =>
    {
        copia_val.notificaciones_vistas = [...new Set([...(copia_val.notificaciones_vistas ?? []), id_evento])];
    });
}

// Marca todas las notificaciones como leídas
export function marcar_todo_visto(ids_eventos: string[])
{
    modificar_activo<UsuarioCoach>((copia_val) =>
    {
        copia_val.notificaciones_vistas = ids_eventos;
    });
}

// Guarda las preferencias de notificación
export function guardar_preferencias(preferencias_val: PreferenciasCoach)
{
    modificar_activo<UsuarioCoach>((copia_val) =>
    {
        copia_val.preferencias = preferencias_val;
    });
    notificar('Ajustes guardados');
}

// Envía un mensaje breve a un atleta; lo verá en Hoy (sendMessage de legacy)
// Con un atleta vinculado se guarda en la tabla mensajes; con uno de ejemplo, solo en este navegador. Devuelve si se guardó.
export async function enviar_mensaje(correo_atleta: string, nombre_coach: string, texto_val: string): Promise<boolean>
{
    const atleta_val = atleta_en_store(correo_atleta); // Destinatario
    const guardado_val = atleta_val && es_atleta_vinculado(atleta_val) ? await enviar_mensaje_bd(atleta_val.vinculo_id!, texto_val) : { id: 'm' + Date.now(), creado_en: new Date().toISOString() }; // Fila creada

    if (!guardado_val)
    {
        return false;
    }

    modificar_usuario<UsuarioAtleta>(correo_atleta, (copia_val) =>
    {
        copia_val.datos.mensajes.push({ id: guardado_val.id, fecha: clave_fecha(new Date(guardado_val.creado_en)), de: nombre_coach, texto: texto_val, visto: false });
    });

    return true;
}

// Atleta guardado en este dispositivo por su llave
function atleta_en_store(correo_atleta: string)
{
    const usuario_val = useCuenta.getState().usuarios[correo_atleta]; // Usuario

    return usuario_val?.rol === 'atleta' ? usuario_val : null;
}

// Deja una indicación al atleta para un ejercicio (o general si ejercicio_val es null); la ve al registrar.
// Con un atleta vinculado se guarda en la tabla notas_coach; con uno de ejemplo, solo en este navegador. Devuelve si se guardó.
export async function guardar_nota_coach(correo_atleta: string, nombre_coach: string, ejercicio_val: string | null, texto_val: string): Promise<boolean>
{
    const atleta_val = atleta_en_store(correo_atleta); // Destinatario
    const guardada_val = atleta_val && es_atleta_vinculado(atleta_val) ? await guardar_nota_bd(atleta_val.vinculo_id!, atleta_val.id_bd!, ejercicio_val, texto_val) : { id: crear_id('n'), creado_en: new Date().toISOString() }; // Fila creada

    if (!guardada_val)
    {
        return false;
    }

    modificar_usuario<UsuarioAtleta>(correo_atleta, (copia_val) =>
    {
        copia_val.datos.notas_coach = [...(copia_val.datos.notas_coach ?? []), { id: guardada_val.id, fecha: clave_fecha(new Date(guardada_val.creado_en)), coach: nombre_coach, ejercicio: ejercicio_val, texto: texto_val }];
    });

    return true;
}

// Borra una indicación del coach (también en Supabase si el atleta está vinculado); devuelve si se borró
export async function eliminar_nota_coach(correo_atleta: string, id_nota: string): Promise<boolean>
{
    const atleta_val = atleta_en_store(correo_atleta); // Atleta

    if (atleta_val && es_atleta_vinculado(atleta_val) && !(await eliminar_nota_bd(id_nota)))
    {
        return false;
    }

    modificar_usuario<UsuarioAtleta>(correo_atleta, (copia_val) =>
    {
        copia_val.datos.notas_coach = (copia_val.datos.notas_coach ?? []).filter((nota_val) => nota_val.id !== id_nota);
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
