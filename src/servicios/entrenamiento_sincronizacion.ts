'use client';

// IMPORTACIONES
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { useCuenta } from '@/estado/useCuenta'; // Cuenta activa
import { modificar_activo } from '@/servicios/cuenta'; // Escritura del store
import { atleta_id_actual } from '@/servicios/running_repositorio'; // Dueño de las filas
import { cargar_rutinas_bd, cargar_sesiones_bd, guardar_plan_bd, guardar_rutina_bd, guardar_sesion_bd } from '@/servicios/entrenamiento_repositorio'; // Supabase
import { combinar_historial_fuerza } from '@/lib/entrenamiento_bd'; // Mezcla del historial
import { sincronizar_borrador } from '@/servicios/entrenamiento'; // Registro a medias
import { calcular_records, calcular_ultima_vez } from '@/lib/calculos_entrenamiento'; // Récords y última vez
import { crear_uuid, es_uuid } from '@/lib/numeros'; // Ids de Supabase
import type { PlanSemanalPropio, Rutina, SesionHistorial, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const clave_importado = 'virtus.fuerza.importado'; // Correos que ya subieron su fuerza local
const aviso_carga = 'No se pudieron cargar tus entrenamientos desde la nube.';
const aviso_importacion = 'Algunas rutinas locales no se pudieron subir. Se reintentará al volver a entrar.';
const aviso_pendientes = 'Algunas sesiones siguen solo en este dispositivo. Se reintentará al volver a entrar.';
let en_curso: Promise<boolean> | null = null; // Evita dos cargas simultáneas

// FUNCIONES
// Correos que ya importaron su fuerza local en este navegador
function leer_importados(): Record<string, boolean>
{
    if (typeof window === 'undefined')
    {
        return {};
    }

    try
    {
        return JSON.parse(window.localStorage.getItem(clave_importado) ?? '{}') as Record<string, boolean>;
    }
    catch
    {
        return {};
    }
}

// Marca el correo como importado; si no hay almacenamiento, se reintenta en la próxima carga
function marcar_importado(correo_val: string)
{
    try
    {
        const mapa_val = leer_importados(); // Importaciones previas
        mapa_val[correo_val] = true;
        window.localStorage.setItem(clave_importado, JSON.stringify(mapa_val));
    }
    catch
    {
        // Sin almacenamiento disponible: no se marca y se reintenta
    }
}

// Lee el atleta activo del store
function atleta_activo(): UsuarioAtleta | null
{
    const estado_val = useCuenta.getState(); // Estado actual
    const usuario_val = estado_val.correo_activo ? estado_val.usuarios[estado_val.correo_activo] : undefined; // Usuario activo

    return usuario_val?.rol === 'atleta' ? usuario_val : null;
}

// Primera vez en este navegador: da UUID a las sesiones y splits antiguos, marca las sesiones como pendientes
// y sube splits y plan sin duplicar lo que otro dispositivo ya subió (el nombre del split es único por atleta)
async function preparar_importacion(atleta_id: string): Promise<boolean>
{
    const nube_val = await cargar_rutinas_bd(atleta_id); // Lo que ya está en Supabase

    if (!nube_val)
    {
        return false;
    }

    const nombres_nube = new Set(nube_val.rutinas.map((rutina_val) => rutina_val.nombre)); // Splits ya subidos
    const cambios_id = new Map<string, string>(); // Id antiguo del split → UUID

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        // Sesiones de fuerza que nunca se subieron
        for (const sesion_val of copia_val.datos.historial)
        {
            if (sesion_val.tipo === 'Fuerza' && sesion_val.ejercicios?.length && !sesion_val.id_sesion)
            {
                sesion_val.id_sesion = crear_uuid();
                sesion_val.pendiente_nube = true;
            }
        }

        // Splits con id antiguo
        for (const rutina_val of copia_val.datos.rutinas)
        {
            if (!es_uuid(rutina_val.id))
            {
                const nuevo_val = crear_uuid(); // Id de Supabase
                cambios_id.set(rutina_val.id, nuevo_val);
                rutina_val.id = nuevo_val;
            }
        }

        if (copia_val.datos.plan_semanal)
        {
            copia_val.datos.plan_semanal = copia_val.datos.plan_semanal.map((id_val) => (id_val ? cambios_id.get(id_val) ?? id_val : null));
        }
    });

    const atleta_val = atleta_activo(); // Datos ya con UUID

    if (!atleta_val)
    {
        return false;
    }

    let correcto_val = true; // Todas las escrituras fueron bien

    // Splits y plan semanal que la nube aún no tiene
    for (const rutina_val of atleta_val.datos.rutinas.filter((rutina_item) => !nombres_nube.has(rutina_item.nombre)))
    {
        correcto_val = (await guardar_rutina_bd(rutina_val, atleta_id)) && correcto_val;
    }

    if (atleta_val.datos.plan_semanal && !nube_val.plan)
    {
        correcto_val = (await guardar_plan_bd(atleta_val.datos.plan_semanal, atleta_val.datos.rutinas, atleta_id)) && correcto_val;
    }

    return correcto_val;
}

// Sube las sesiones que quedaron pendientes; devuelve si todas subieron
async function subir_pendientes(atleta_id: string): Promise<boolean>
{
    const pendientes_val = atleta_activo()?.datos.historial.filter((sesion_val) => sesion_val.pendiente_nube && sesion_val.id_sesion) ?? []; // Sin subir
    const subidas_val = new Set<string>(); // Ids ya en la nube

    for (const sesion_val of pendientes_val)
    {
        if (await guardar_sesion_bd(sesion_val, atleta_id))
        {
            subidas_val.add(sesion_val.id_sesion!);
        }
    }

    if (subidas_val.size)
    {
        modificar_activo<UsuarioAtleta>((copia_val) =>
        {
            copia_val.datos.historial.forEach((sesion_val) =>
            {
                if (sesion_val.id_sesion && subidas_val.has(sesion_val.id_sesion))
                {
                    delete sesion_val.pendiente_nube;
                }
            });
        });
    }

    return subidas_val.size === pendientes_val.length;
}

// Deja en el store lo que hay en Supabase y recalcula récords y "última vez"
function aplicar_en_store(sesiones_val: SesionHistorial[], rutinas_val: Rutina[], plan_val: PlanSemanalPropio | null)
{
    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        const datos_val = copia_val.datos; // Datos del atleta

        datos_val.historial = combinar_historial_fuerza(datos_val.historial, sesiones_val);
        datos_val.records = calcular_records(datos_val.historial, datos_val.records);
        datos_val.ultima_vez = calcular_ultima_vez(datos_val.historial, datos_val.ultima_vez);
        datos_val.rutinas = rutinas_val;

        if (plan_val)
        {
            datos_val.plan_semanal = plan_val;
        }
        else
        {
            delete datos_val.plan_semanal;
        }
    });
}

// Carga fuerza desde Supabase; en la primera visita sube lo que ya estaba en este navegador
async function sincronizar_interno(): Promise<boolean>
{
    const correo_val = useCuenta.getState().correo_activo; // Sesión de la app

    if (!correo_val || !atleta_activo())
    {
        return false;
    }

    const atleta_id = await atleta_id_actual(); // Dueño de las filas

    if (!atleta_id)
    {
        return false;
    }

    const primera_vez = !leer_importados()[correo_val]; // Aún no subió lo local

    if (primera_vez && !(await preparar_importacion(atleta_id)))
    {
        notificar(aviso_importacion, 'aviso');

        return false;
    }

    if (!(await subir_pendientes(atleta_id)))
    {
        notificar(aviso_pendientes, 'aviso');
    }

    const sesiones_val = await cargar_sesiones_bd(atleta_id); // Sesiones de la nube
    const rutinas_val = await cargar_rutinas_bd(atleta_id); // Splits y plan de la nube

    if (!sesiones_val || !rutinas_val)
    {
        notificar(aviso_carga, 'aviso');

        return false;
    }

    if (primera_vez)
    {
        marcar_importado(correo_val);
    }

    aplicar_en_store(sesiones_val, rutinas_val.rutinas, rutinas_val.plan);
    await sincronizar_borrador(atleta_id); // Registro a medias de otro dispositivo

    return true;
}

// Punto de entrada: una sola carga a la vez por pestaña
export function sincronizar_fuerza(): Promise<boolean>
{
    if (en_curso)
    {
        return en_curso;
    }

    en_curso = sincronizar_interno().finally(() =>
    {
        en_curso = null;
    });

    return en_curso;
}
