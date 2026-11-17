'use client';

// IMPORTACIONES
import { useInterfazHyrox } from '@/estado/useInterfazHyrox'; // Categoría elegida
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { modificar_activo } from '@/servicios/cuenta'; // Escritura del usuario activo
import { actualizar_simulacro_bd, crear_simulacro_bd, eliminar_simulacro_bd } from '@/servicios/hyrox_repositorio'; // Persistencia en Supabase
import { atleta_id_actual } from '@/servicios/running_repositorio'; // Atleta con sesión
import { crear_simulacro } from '@/lib/calculos_hyrox'; // Fábrica de simulacros
import { crear_uuid, es_uuid } from '@/lib/numeros'; // Ids de Supabase
import type { Simulacro, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
// Avisos cuando no se puede escribir en Supabase
const aviso_sesion = 'Inicia sesión para guardar tus datos.';
const aviso_guardado = 'No se pudo guardar en la nube. Revisa tu conexión e inténtalo de nuevo.';
const aviso_borrado = 'No se pudo eliminar en la nube. Revisa tu conexión e inténtalo de nuevo.';

// FUNCIONES
// Guarda un simulacro en Supabase y en el store, y cambia a su categoría (submitModal de legacy, ahora en la nube)
export async function guardar_simulacro(datos_val: Omit<Simulacro, 'id'>): Promise<boolean>
{
    if (!(await atleta_id_actual()))
    {
        notificar(aviso_sesion, 'aviso');

        return false;
    }

    const simulacro_val: Simulacro = { ...crear_simulacro(datos_val), id: crear_uuid() }; // Simulacro validado y completo, con id de Supabase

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
    notificar('Simulacro guardado correctamente');

    return true;
}

// Corrige un simulacro ya guardado en Supabase y en el store, y cambia a su categoría
export async function editar_simulacro(simulacro_val: Simulacro): Promise<boolean>
{
    if (!(await atleta_id_actual()))
    {
        notificar(aviso_sesion, 'aviso');

        return false;
    }

    const editado_val = crear_simulacro(simulacro_val); // Simulacro validado y completo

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
    notificar('Simulacro actualizado');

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
    notificar('Simulacro eliminado');

    return true;
}
