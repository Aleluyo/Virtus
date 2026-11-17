'use client';

// IMPORTACIONES
import { useInterfazHyrox } from '@/estado/useInterfazHyrox'; // Categoría elegida
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { modificar_activo } from '@/servicios/cuenta'; // Escritura del usuario activo
import { actualizar_simulacro_bd, crear_simulacro_bd, eliminar_simulacro_bd, guardar_bloque_bd, guardar_meta_hyrox_bd } from '@/servicios/hyrox_repositorio'; // Persistencia en Supabase
import { atleta_id_actual } from '@/servicios/running_repositorio'; // Atleta con sesión
import { crear_bloque, crear_simulacro, es_completo, objetivo_valido } from '@/lib/calculos_hyrox'; // Fábricas de simulacros y bloques parciales
import { bloque_a_historial, historial_a_bloque } from '@/lib/hyrox_bd'; // Bloques rápidos ↔ historial
import { clave_fecha, obtener_hoy } from '@/lib/fechas'; // Fecha del bloque
import { crear_uuid, es_uuid } from '@/lib/numeros'; // Ids de Supabase
import type { CategoriaHyrox, Simulacro, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
// Avisos cuando no se puede escribir en Supabase
const aviso_sesion = 'Inicia sesión para guardar tus datos.';
const aviso_guardado = 'No se pudo guardar en la nube. Revisa tu conexión e inténtalo de nuevo.';
const aviso_borrado = 'No se pudo eliminar en la nube. Revisa tu conexión e inténtalo de nuevo.';

// FUNCIONES
// Registra un bloque HYROX rápido desde Hoy (tiempo total, tipo y pulso) en Supabase y en el historial
export async function guardar_bloque_hyrox(tipo_val: string, tiempo_seg: number, pulso_val: number): Promise<boolean>
{
    const atleta_id = await atleta_id_actual(); // Dueño de la fila

    if (!atleta_id)
    {
        notificar(aviso_sesion, 'aviso');

        return false;
    }

    const fila_val = historial_a_bloque({ fecha: clave_fecha(obtener_hoy()), tipo: 'HYROX', titulo: tipo_val, duracion_min: Math.round(tiempo_seg / 60), tiempo_seg, pulso: pulso_val, sensaciones: 8 }, crear_uuid(), atleta_id); // Bloque con id de Supabase

    if (!fila_val)
    {
        notificar('El tiempo del bloque debe ser de 4 horas o menos', 'aviso');

        return false;
    }

    if (!(await guardar_bloque_bd(fila_val)))
    {
        notificar(aviso_guardado, 'aviso');

        return false;
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.historial.push(bloque_a_historial(fila_val));
    });
    notificar('Bloque guardado');

    return true;
}

// Guarda un simulacro (o un bloque parcial) en Supabase y en el store, y cambia a su categoría (submitModal de legacy, ahora en la nube)
export async function guardar_simulacro(datos_val: Omit<Simulacro, 'id'>, parcial_val = false): Promise<boolean>
{
    if (!(await atleta_id_actual()))
    {
        notificar(aviso_sesion, 'aviso');

        return false;
    }

    const simulacro_val: Simulacro = { ...(parcial_val ? crear_bloque(datos_val) : crear_simulacro(datos_val)), id: crear_uuid() }; // Registro validado, con id de Supabase

    if (!(await crear_simulacro_bd(simulacro_val)))
    {
        notificar(aviso_guardado, 'aviso');

        return false;
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.simulacros.push(simulacro_val);
    });
    useInterfazHyrox.setState({ categoria: datos_val.categoria });
    notificar(es_completo(simulacro_val) ? 'Simulacro guardado correctamente' : 'Bloque guardado correctamente');

    return true;
}

// Corrige un simulacro o bloque ya guardado en Supabase y en el store, y cambia a su categoría
export async function editar_simulacro(simulacro_val: Simulacro, parcial_val = false): Promise<boolean>
{
    if (!(await atleta_id_actual()))
    {
        notificar(aviso_sesion, 'aviso');

        return false;
    }

    const editado_val = parcial_val ? crear_bloque(simulacro_val) : crear_simulacro(simulacro_val); // Registro validado

    if (!(await actualizar_simulacro_bd(editado_val)))
    {
        notificar(aviso_guardado, 'aviso');

        return false;
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.simulacros = copia_val.datos.simulacros.map((item_val) => (item_val.id === editado_val.id ? editado_val : item_val));
    });
    useInterfazHyrox.setState({ categoria: editado_val.categoria });
    notificar(es_completo(editado_val) ? 'Simulacro actualizado' : 'Bloque actualizado');

    return true;
}

// Elimina un simulacro de Supabase y del store
export async function eliminar_simulacro(id_simulacro: string): Promise<boolean>
{
    // Los simulacros antiguos que nunca se subieron solo viven en el navegador
    if (es_uuid(id_simulacro))
    {
        const atleta_id = await atleta_id_actual(); // Dueño de la fila

        if (!atleta_id)
        {
            notificar(aviso_sesion, 'aviso');

            return false;
        }

        if (!(await eliminar_simulacro_bd(id_simulacro, atleta_id)))
        {
            notificar(aviso_borrado, 'aviso');

            return false;
        }
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.simulacros = copia_val.datos.simulacros.filter((item_val) => item_val.id !== id_simulacro);
    });
    notificar('Registro eliminado');

    return true;
}

// Guarda en Supabase y en el store el tiempo total objetivo de una categoría
export async function guardar_objetivo(categoria_val: CategoriaHyrox, objetivo_seg: number): Promise<boolean>
{
    if (!objetivo_valido(objetivo_seg))
    {
        notificar('El objetivo debe estar entre 20 minutos y 4 horas', 'aviso');

        return false;
    }

    const atleta_id = await atleta_id_actual(); // Dueño de la fila

    if (!atleta_id)
    {
        notificar(aviso_sesion, 'aviso');

        return false;
    }

    if (!(await guardar_meta_hyrox_bd(atleta_id, categoria_val, objetivo_seg)))
    {
        notificar(aviso_guardado, 'aviso');

        return false;
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.metas_hyrox = { ...copia_val.datos.metas_hyrox, [categoria_val]: objetivo_seg };
    });
    notificar('Objetivo guardado');

    return true;
}
