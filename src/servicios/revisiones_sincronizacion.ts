'use client';

// IMPORTACIONES
import { useCuenta } from '@/estado/useCuenta'; // Cuenta activa
import { modificar_activo } from '@/servicios/cuenta'; // Escritura del store
import { cargar_revisiones_atleta_bd } from '@/servicios/revisiones_repositorio'; // Supabase
import type { UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
let en_curso: Promise<boolean> | null = null; // Evita dos cargas simultáneas

// FUNCIONES
// Trae las revisiones del atleta con sesión y reemplaza las que viven en este navegador
async function sincronizar_interno(): Promise<boolean>
{
    const estado_val = useCuenta.getState(); // Estado actual
    const atleta_val = estado_val.correo_activo ? estado_val.usuarios[estado_val.correo_activo] : undefined; // Usuario activo

    if (!atleta_val || atleta_val.rol !== 'atleta' || !atleta_val.id)
    {
        return false;
    }

    const videos_val = await cargar_revisiones_atleta_bd(atleta_val.id); // Revisiones de la nube

    if (!videos_val)
    {
        return false;
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        const locales_val = copia_val.datos.videos.filter((video_val) => !video_val.ruta && !videos_val.some((nube_val) => nube_val.id === video_val.id)); // Videos viejos que solo viven en este navegador

        copia_val.datos.videos = [...videos_val, ...locales_val];
    });

    return true;
}

// Punto de entrada: una sola carga a la vez por pestaña
export function sincronizar_revisiones(): Promise<boolean>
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
