'use client';

// IMPORTACIONES
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { imagen_a_data_url, modificar_activo } from '@/servicios/cuenta'; // Escritura e imágenes
import { obtener_supabase } from '@/servicios/supabase'; // Cliente de Supabase
import { atleta_id_actual } from '@/servicios/running_repositorio'; // Dueño de las filas
import { clave_fecha, obtener_hoy } from '@/lib/fechas'; // Fechas
import { formatear_numero } from '@/lib/formato'; // Formato de números
import type { AnguloFoto, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const tipos_imagen = ['image/jpeg', 'image/png', 'image/webp']; // Formatos aceptados

// FUNCIONES
// Error de formato o tamaño (máximo 10 MB) de una imagen, o cadena vacía
export function validar_archivo_imagen(archivo_val: File)
{
    if (!tipos_imagen.includes(archivo_val.type))
    {
        return 'Formato no válido. Sube una imagen JPG, PNG o WEBP.';
    }

    if (archivo_val.size > 10 * 1048576)
    {
        return `La imagen pesa ${formatear_numero(archivo_val.size / 1048576, 1)} MB. El máximo es 10 MB.`;
    }

    return '';
}

// Guarda en Supabase el pesaje del día (uno por día: se sobrescribe) y la estatura; devuelve si salió bien
async function guardar_medidas_bd(peso_val: number | null, estatura_val: number, fecha_val: string)
{
    const atleta_id = await atleta_id_actual(); // Dueño de las filas
    const supabase = obtener_supabase(); // Cliente

    if (!atleta_id)
    {
        return false;
    }

    if (peso_val && (await supabase.from('registros_peso').upsert({ atleta_id, fecha: fecha_val, peso_kg: peso_val }, { onConflict: 'atleta_id,fecha' })).error)
    {
        return false;
    }

    return !(await supabase.from('perfiles_atleta').update({ estatura_cm: estatura_val }).eq('id', atleta_id)).error;
}

// Registra peso (opcional) y estatura en el dispositivo y en Supabase; el pesaje de hoy se sobrescribe
export async function registrar_medidas(peso_val: number | null, estatura_val: number)
{
    const hoy_clave = clave_fecha(obtener_hoy()); // Hoy

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        // Peso nuevo y su pesaje
        if (peso_val)
        {
            const pesaje_val = copia_val.datos.pesos.find((item_val) => item_val.fecha === hoy_clave); // Pesaje de hoy

            copia_val.peso = peso_val;

            if (pesaje_val)
            {
                pesaje_val.kg = peso_val;
            }
            else
            {
                copia_val.datos.pesos.push({ fecha: hoy_clave, kg: peso_val });
            }
        }

        copia_val.estatura = estatura_val;
    });

    if (!(await guardar_medidas_bd(peso_val, estatura_val, hoy_clave)))
    {
        notificar('Medidas guardadas en este dispositivo, pero no en la nube. Revisa tu conexión e inténtalo de nuevo.', 'aviso');

        return;
    }

    notificar('Medidas registradas');
}

// Sube una foto de progreso reducida a 480 px de ancho
export async function subir_foto_progreso(archivo_val: File, angulo_val: AnguloFoto)
{
    const src_val = await imagen_a_data_url(archivo_val, 'ancho', 480, 0.72); // Foto procesada

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.fotos.push({ id: 'p' + Date.now(), fecha: clave_fecha(obtener_hoy()), angulo: angulo_val, src: src_val });
    });
    notificar('Foto guardada');
}

// Quita una foto de progreso
export function quitar_foto_progreso(id_foto: string)
{
    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.fotos = copia_val.datos.fotos.filter((foto_val) => foto_val.id !== id_foto);
    });
}
