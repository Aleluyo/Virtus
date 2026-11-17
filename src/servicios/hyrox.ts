'use client';

// IMPORTACIONES
import { useInterfazHyrox } from '@/estado/useInterfazHyrox'; // Categoría elegida
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { modificar_activo } from '@/servicios/cuenta'; // Escritura del usuario activo
import { crear_simulacro_bd } from '@/servicios/hyrox_repositorio'; // Persistencia en Supabase
import { atleta_id_actual } from '@/servicios/running_repositorio'; // Atleta con sesión
import { crear_simulacro } from '@/lib/calculos_hyrox'; // Fábrica de simulacros
import { crear_uuid } from '@/lib/numeros'; // Ids de Supabase
import type { Simulacro, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
// Avisos cuando no se puede escribir en Supabase
const aviso_sesion = 'Inicia sesión para guardar tus datos.';
const aviso_guardado = 'No se pudo guardar en la nube. Revisa tu conexión e inténtalo de nuevo.';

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
