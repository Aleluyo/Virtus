'use client';

// IMPORTACIONES
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { modificar_usuario } from '@/servicios/cuenta'; // Escritura del atleta en el store
import { actualizar_carrera_bd, eliminar_carrera_bd } from '@/servicios/running_repositorio'; // Supabase
import { carrera_a_historial } from '@/lib/calculos_running'; // Sesión del historial
import type { Carrera, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const aviso_guardado = 'No se pudo guardar la carrera. Revisa tu conexión e inténtalo de nuevo.';
const aviso_borrado = 'No se pudo eliminar la carrera. Revisa tu conexión e inténtalo de nuevo.';

// FUNCIONES
// El coach corrige una carrera de su atleta: primero Supabase y luego el store del coach
export async function guardar_carrera_coach(atleta: UsuarioAtleta, carrera_val: Carrera): Promise<boolean>
{
    if (!atleta.id)
    {
        notificar('No encontramos la cuenta del atleta.', 'aviso');

        return false;
    }

    if (!(await actualizar_carrera_bd(carrera_val, atleta.id)))
    {
        notificar(aviso_guardado, 'aviso');

        return false;
    }

    modificar_usuario<UsuarioAtleta>(atleta.correo, (copia_val) =>
    {
        const datos_val = copia_val.datos; // Datos del atleta
        const indice_carrera = datos_val.carreras.findIndex((item_val) => item_val.id === carrera_val.id); // Carrera editada
        const indice_sesion = datos_val.historial.findIndex((sesion_val) => sesion_val.id_carrera === carrera_val.id); // Sesión enlazada

        if (indice_carrera >= 0)
        {
            datos_val.carreras[indice_carrera] = carrera_val;
        }
        else
        {
            datos_val.carreras.push(carrera_val);
        }

        if (indice_sesion >= 0)
        {
            datos_val.historial[indice_sesion] = carrera_a_historial(carrera_val);
        }
        else
        {
            datos_val.historial.push(carrera_a_historial(carrera_val));
        }

        datos_val.historial.sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha));
    });
    notificar('Carrera actualizada');

    return true;
}

// El coach borra una carrera de su atleta: primero Supabase y luego el store del coach
export async function eliminar_carrera_coach(atleta: UsuarioAtleta, id_carrera: string): Promise<boolean>
{
    if (!atleta.id)
    {
        notificar('No encontramos la cuenta del atleta.', 'aviso');

        return false;
    }

    if (!(await eliminar_carrera_bd(id_carrera, atleta.id)))
    {
        notificar(aviso_borrado, 'aviso');

        return false;
    }

    modificar_usuario<UsuarioAtleta>(atleta.correo, (copia_val) =>
    {
        copia_val.datos.carreras = copia_val.datos.carreras.filter((carrera_val) => carrera_val.id !== id_carrera);
        copia_val.datos.historial = copia_val.datos.historial.filter((sesion_val) => sesion_val.id_carrera !== id_carrera);
    });
    notificar('Carrera eliminada');

    return true;
}
