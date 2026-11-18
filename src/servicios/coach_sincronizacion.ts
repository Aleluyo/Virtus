'use client';

// IMPORTACIONES
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { useCuenta } from '@/estado/useCuenta'; // Cuenta activa
import { modificar_usuario } from '@/servicios/cuenta'; // Escritura del store
import { cargar_atletas_bd, cargar_avisos_bd, cargar_carreras_bd, cargar_preferencias_bd, cargar_rutinas_bd, cargar_sesiones_bd, cargar_vinculos_bd, usuario_id_actual } from '@/servicios/coach_repositorio'; // Supabase
import { cargar_codigo_vinculo_bd, cargar_solicitudes_vinculo_bd } from '@/servicios/vinculos_repositorio'; // Vínculos
import { cargar_revisiones_bd } from '@/servicios/revisiones_repositorio'; // Videos de técnica
import { cargar_bloques_atletas_bd, cargar_simulacros_atletas_bd } from '@/servicios/hyrox_repositorio'; // Simulacros y bloques HYROX
import { cargar_fotos_bd } from '@/servicios/fotos_repositorio'; // Fotos de avance
import { cargar_comunicacion_bd } from '@/servicios/mensajes_repositorio'; // Mensajes y notas del coach
import { sigue_activa, una_carga_por_cuenta } from '@/servicios/sincronizacion_comun'; // Una carga por cuenta
import type { FilaBloque } from '@/lib/hyrox_bd'; // Bloques HYROX rápidos
import { historial_desde_nube } from '@/lib/coach_bd'; // Historial del atleta
import { clave_fecha } from '@/lib/fechas'; // Fechas
import { calcular_records, calcular_ultima_vez } from '@/lib/calculos_entrenamiento'; // Récords y última vez
import type { ComunicacionCoach } from '@/lib/coach_bd'; // Mensajes y notas por atleta
import type { PreferenciasCoachBd } from '@/servicios/coach_repositorio'; // Preferencias de la nube
import type { RutinasNube } from '@/servicios/entrenamiento_repositorio'; // Splits y plan
import type { Carrera, DatosAtleta, FotoProgreso, SesionHistorial, Simulacro, SolicitudVinculo, Usuario, UsuarioAtleta, UsuarioCoach, VideoTecnica } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const aviso_carga = 'No se pudieron cargar tus atletas desde la nube.';
const cargas_en_curso = new Map<string, Promise<boolean>>(); // Carga en curso de cada cuenta

// FUNCIONES
// Primer arreglo con contenido; sirve para conservar lo que solo vive en este navegador
function primero<T>(listas_val: T[][]): T[]
{
    return listas_val.find((lista_val) => lista_val.length) ?? [];
}

// Deja en el store los atletas vinculados al coach con lo que hay en Supabase
function aplicar_atletas(atletas_val: UsuarioAtleta[], sesiones_val: Map<string, SesionHistorial[]>, carreras_val: Map<string, Carrera[]>, rutinas_val: Map<string, RutinasNube>, revisiones_val: Map<string, VideoTecnica[]> | null, simulacros_val: Map<string, Simulacro[]> | null, bloques_val: Map<string, FilaBloque[]> | null, fotos_val: Map<string, FotoProgreso[]> | null, comunicacion_val: ComunicacionCoach | null)
{
    const estado_val = useCuenta.getState(); // Estado actual
    const vinculados_val = new Set(atletas_val.map((atleta_val) => atleta_val.correo)); // Atletas de la nube
    const usuarios_val: Record<string, Usuario> = {}; // Store nuevo

    // Quita los atletas de ejemplo y los que ya no están vinculados
    for (const [clave_val, usuario_val] of Object.entries(estado_val.usuarios))
    {
        if (usuario_val.rol === 'atleta' && (usuario_val.demo || (usuario_val.cargado_coach && !vinculados_val.has(clave_val))))
        {
            continue;
        }

        usuarios_val[clave_val] = usuario_val;
    }

    // Cada atleta con su historial, récords, rutinas y lo que solo vive en este navegador
    for (const atleta_val of atletas_val)
    {
        const atleta_id = atleta_val.id; // Id de Supabase

        if (!atleta_id)
        {
            continue;
        }

        const copias_val = Object.values(estado_val.usuarios).filter((usuario_val): usuario_val is UsuarioAtleta => usuario_val.rol === 'atleta' && usuario_val.id === atleta_id); // Copias locales del mismo atleta
        const datos_previos = copias_val.map((copia_val) => copia_val.datos); // Datos locales
        const historial_val = historial_desde_nube(copias_val.flatMap((copia_val) => copia_val.datos.historial), sesiones_val.get(atleta_id) ?? [], carreras_val.get(atleta_id) ?? [], bloques_val ? bloques_val.get(atleta_id) ?? [] : null); // Fuerza, Running y bloques HYROX
        const rutinas_nube = rutinas_val.get(atleta_id); // Splits y plan
        const datos_val: DatosAtleta = {
            ...atleta_val.datos,
            historial: historial_val,
            carreras: carreras_val.get(atleta_id) ?? [],
            records: calcular_records(historial_val, []),
            ultima_vez: calcular_ultima_vez(historial_val, datos_previos[0]?.ultima_vez ?? {}),
            rutinas: rutinas_nube?.rutinas ?? [],
            videos: revisiones_val ? revisiones_val.get(atleta_id) ?? [] : primero(datos_previos.map((datos_item) => datos_item.videos)),
            fotos: fotos_val ? fotos_val.get(atleta_id) ?? [] : primero(datos_previos.map((datos_item) => datos_item.fotos)), // Si la lectura falló se conserva lo que ya había
            mensajes: comunicacion_val ? comunicacion_val.mensajes.get(atleta_id) ?? [] : primero(datos_previos.map((datos_item) => datos_item.mensajes)),
            notas_coach: comunicacion_val ? comunicacion_val.notas.get(atleta_id) ?? [] : primero(datos_previos.map((datos_item) => datos_item.notas_coach ?? [])),
            plan_carreras: primero(datos_previos.map((datos_item) => datos_item.plan_carreras)),
            metas_carrera: primero(datos_previos.map((datos_item) => datos_item.metas_carrera)),
            simulacros: simulacros_val ? simulacros_val.get(atleta_id) ?? [] : primero(datos_previos.map((datos_item) => datos_item.simulacros)), // Si la lectura falló se conserva lo que ya había
        };

        if (rutinas_nube?.plan)
        {
            datos_val.plan_semanal = rutinas_nube.plan;
        }
        else
        {
            delete datos_val.plan_semanal;
        }

        usuarios_val[atleta_val.correo] = { ...atleta_val, datos: datos_val };
    }

    useCuenta.setState({ usuarios: usuarios_val });
}

// Guarda en el coach lo que vive en Supabase (id, preferencias, avisos, código y solicitudes)
function aplicar_coach(correo_val: string, coach_id: string, preferencias_val: PreferenciasCoachBd | null, avisos_val: string[] | null, codigo_val: string | null, solicitudes_val: SolicitudVinculo[])
{
    modificar_usuario<UsuarioCoach>(correo_val, (copia_val) =>
    {
        copia_val.id = coach_id;

        if (preferencias_val)
        {
            copia_val.preferencias = { ...preferencias_val, fotos: copia_val.preferencias?.fotos ?? true };
        }

        if (avisos_val)
        {
            copia_val.notificaciones_vistas = avisos_val;
        }

        if (codigo_val)
        {
            copia_val.codigo_vinculo = codigo_val;
        }

        copia_val.solicitudes_vinculo = solicitudes_val;
    });
}

// Carga los atletas vinculados y lo propio del coach desde Supabase
async function sincronizar_interno(correo_val: string): Promise<boolean>
{
    const coach_val = useCuenta.getState().usuarios[correo_val]; // Usuario de la cuenta que pidió la carga

    if (coach_val?.rol !== 'coach')
    {
        return false;
    }

    const coach_id = coach_val.id ?? await usuario_id_actual(); // Dueño de los vínculos

    if (!coach_id)
    {
        return false;
    }

    const [vinculos_val, solicitudes_val, codigo_val] = await Promise.all([
        cargar_vinculos_bd(coach_id), // Atletas con vínculo activo
        cargar_solicitudes_vinculo_bd(coach_id), // Solicitudes pendientes
        cargar_codigo_vinculo_bd(coach_id), // Código para compartir
    ]);

    if (!vinculos_val || !solicitudes_val)
    {
        notificar(aviso_carga, 'aviso');

        return false;
    }

    const ids_val = [...new Set(vinculos_val.map((vinculo_val) => vinculo_val.atleta_id))]; // Atletas sin repetir
    const ids_solicitudes = [...new Set(solicitudes_val.map((solicitud_val) => solicitud_val.atleta_id))]; // Solicitudes sin repetir
    const [atletas_val, atletas_solicitudes, sesiones_val, carreras_val, rutinas_val, revisiones_val, simulacros_val, bloques_val, fotos_val, preferencias_val, avisos_val, comunicacion_val] = await Promise.all([
        cargar_atletas_bd(ids_val),
        cargar_atletas_bd(ids_solicitudes),
        cargar_sesiones_bd(ids_val),
        cargar_carreras_bd(ids_val),
        cargar_rutinas_bd(ids_val),
        cargar_revisiones_bd(ids_val),
        cargar_simulacros_atletas_bd(ids_val),
        cargar_bloques_atletas_bd(ids_val),
        cargar_fotos_bd(ids_val),
        cargar_preferencias_bd(coach_id),
        cargar_avisos_bd(coach_id),
        cargar_comunicacion_bd(vinculos_val),
    ]); // Todo en paralelo

    if (!atletas_val || !atletas_solicitudes || !sesiones_val || !carreras_val || !rutinas_val)
    {
        notificar(aviso_carga, 'aviso');

        return false;
    }

    const por_id = new Map(atletas_solicitudes.map((atleta_val) => [atleta_val.id, atleta_val])); // Perfil de cada solicitud
    const solicitudes_visible: SolicitudVinculo[] = solicitudes_val.flatMap((solicitud_val) =>
    {
        const atleta_val = por_id.get(solicitud_val.atleta_id); // Atleta que pidió el vínculo

        return atleta_val
            ? [{ id: solicitud_val.id, atleta: atleta_val, iniciado_por: solicitud_val.iniciado_por, fecha: clave_fecha(new Date(solicitud_val.creado_en)) }]
            : [];
    });

    // Las copias de los atletas son de toda la pestaña: si en medio entró otra cuenta, no se tocan
    if (!sigue_activa(correo_val))
    {
        return false;
    }

    aplicar_atletas(atletas_val, sesiones_val, carreras_val, rutinas_val, revisiones_val, simulacros_val, bloques_val, fotos_val, comunicacion_val);
    aplicar_coach(correo_val, coach_id, preferencias_val, avisos_val, codigo_val, solicitudes_visible);

    return true;
}

// Punto de entrada: una sola carga a la vez por cuenta
export function sincronizar_coach(): Promise<boolean>
{
    return una_carga_por_cuenta(cargas_en_curso, sincronizar_interno);
}
