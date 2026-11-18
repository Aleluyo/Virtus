'use client';

// IMPORTACIONES
import { useEffect, useState } from 'react'; // URL firmadas en los componentes
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { useCuenta } from '@/estado/useCuenta'; // Cuenta activa
import { imagen_a_data_url, modificar_activo } from '@/servicios/cuenta'; // Escritura del store e imágenes
import { obtener_supabase } from '@/servicios/supabase'; // Cliente de Supabase
import { atleta_id_actual } from '@/servicios/running_repositorio'; // Atleta con sesión
import { borrar_archivos_fotos_bd, borrar_foto_bd, cargar_fotos_bd, insertar_foto_bd, subir_archivo_foto_bd, urls_firmadas_fotos_bd } from '@/servicios/fotos_repositorio'; // Supabase
import { validar_archivo_imagen } from '@/servicios/perfil'; // Formato y tamaño
import { normalizar_angulo } from '@/lib/calculos_avance'; // Ángulos viejos
import { crear_uuid } from '@/lib/numeros'; // Ids de Supabase
import type { AnguloFoto, FotoProgreso, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const ancho_foto = 1080; // Ancho máximo: nítida en el comparador y ligera (~150 KB)
const calidad_foto = 0.82; // Calidad JPEG
const margen_firma = 5 * 60 * 1000; // Se vuelve a firmar 5 minutos antes de que caduque
const duracion_firma = 60 * 60 * 1000; // Una hora, igual que en el repositorio
const aviso_carga = 'No se pudieron cargar tus fotos de avance desde la nube.';
const urls_locales = new Map<string, string>(); // Foto recién subida en esta pestaña: id → data URL
const urls_firmadas = new Map<string, { url: string; vence: number }>(); // Ruta → URL firmada
let en_curso: Promise<boolean> | null = null; // Evita dos cargas simultáneas

// Al cambiar de cuenta se olvidan las fotos de la anterior
useCuenta.subscribe((estado_val, previo_val) =>
{
    if (estado_val.correo_activo !== previo_val.correo_activo)
    {
        urls_locales.clear();
        urls_firmadas.clear();
    }
});

// FUNCIONES
// Data URL a archivo binario para Storage
async function data_url_a_blob(data_url: string): Promise<Blob>
{
    return (await fetch(data_url)).blob();
}

// Sube imagen y fila; si la fila falla, borra el archivo. Devuelve la foto guardada o null
async function subir_foto_bd(atleta_id: string, data_url: string, fecha_val: string, angulo_val: AnguloFoto, nota_val?: string): Promise<FotoProgreso | null>
{
    const id_val = crear_uuid(); // Id de la fila y nombre del archivo
    const ruta_val = await subir_archivo_foto_bd(atleta_id, id_val, await data_url_a_blob(data_url)); // Archivo en Storage

    if (!ruta_val)
    {
        return null;
    }

    const foto_val: FotoProgreso = { id: id_val, fecha: fecha_val, angulo: angulo_val, ruta: ruta_val, ...(nota_val ? { nota: nota_val } : {}) }; // Foto nueva

    if (!(await insertar_foto_bd({ id: id_val, atleta_id, fecha: fecha_val, foto: foto_val })))
    {
        await borrar_archivos_fotos_bd([ruta_val]);

        return null;
    }

    urls_locales.set(id_val, data_url);

    return foto_val;
}

// Carga las fotos de Supabase; antes sube las que solo vivían en este navegador (data URL de la versión anterior)
async function sincronizar_interno(): Promise<boolean>
{
    const estado_val = useCuenta.getState(); // Estado actual
    const correo_val = estado_val.correo_activo; // Sesión de la app
    const atleta_val = correo_val ? estado_val.usuarios[correo_val] : undefined; // Usuario activo

    if (!correo_val || atleta_val?.rol !== 'atleta' || atleta_val.demo)
    {
        return false;
    }

    const atleta_id = atleta_val.id ?? await atleta_id_actual(); // Dueño de las filas

    if (!atleta_id)
    {
        return false;
    }

    const nube_val = await cargar_fotos_bd([atleta_id]); // Fotos guardadas

    if (!nube_val)
    {
        notificar(aviso_carga, 'aviso');

        return false;
    }

    const fotos_nube = nube_val.get(atleta_id) ?? []; // Fotos del atleta
    const ocupados_val = new Set(fotos_nube.map((foto_val) => `${foto_val.fecha}|${foto_val.angulo}`)); // Ángulo y día ya guardados
    const pendientes_val: FotoProgreso[] = []; // Locales que no se pudieron subir

    // Fotos viejas de este navegador: se suben una vez, sin pisar lo que ya hay en la nube
    for (const local_val of atleta_val.datos.fotos.filter((foto_val) => !foto_val.ruta && foto_val.src?.startsWith('data:')))
    {
        const angulo_val = normalizar_angulo(local_val.angulo); // "Lateral" pasa a perfil derecho
        const clave_val = `${local_val.fecha}|${angulo_val}`; // Ángulo y día

        if (ocupados_val.has(clave_val))
        {
            continue;
        }

        const subida_val = await subir_foto_bd(atleta_id, local_val.src as string, local_val.fecha, angulo_val, local_val.nota); // Foto ya en la nube

        if (subida_val)
        {
            fotos_nube.push(subida_val);
            ocupados_val.add(clave_val);
        }
        else
        {
            pendientes_val.push({ ...local_val, angulo: angulo_val });
        }
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.fotos = [...fotos_nube, ...pendientes_val];
    });

    return true;
}

// Punto de entrada: una sola carga a la vez por pestaña
export function sincronizar_avance(): Promise<boolean>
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

// Guarda la foto de un ángulo y día; si ya había una, la reemplaza. Devuelve un error visible o cadena vacía
export async function guardar_foto_avance(atleta: UsuarioAtleta, archivo_val: File, angulo_val: AnguloFoto, fecha_val: string): Promise<string>
{
    const error_val = validar_archivo_imagen(archivo_val); // Formato y tamaño

    if (error_val)
    {
        return error_val;
    }

    let data_url: string; // Imagen reducida

    try
    {
        data_url = await imagen_a_data_url(archivo_val, 'ancho', ancho_foto, calidad_foto);
    }
    catch
    {
        return 'No se pudo leer la imagen.';
    }

    const previa_val = atleta.datos.fotos.find((foto_val) => foto_val.fecha === fecha_val && foto_val.angulo === angulo_val); // Foto que se reemplaza

    // Atleta de ejemplo: todo queda en este navegador
    if (!atleta.id || atleta.demo)
    {
        modificar_activo<UsuarioAtleta>((copia_val) =>
        {
            copia_val.datos.fotos = [...copia_val.datos.fotos.filter((foto_val) => foto_val.id !== previa_val?.id), { id: crear_uuid(), fecha: fecha_val, angulo: angulo_val, src: data_url }];
        });
        notificar('Foto guardada');

        return '';
    }

    // Primero se quita la anterior: el índice único no deja dos del mismo ángulo y día
    if (previa_val?.ruta && !(await borrar_foto_bd(previa_val.id, previa_val.ruta)))
    {
        return 'No se pudo reemplazar la foto anterior. Revisa tu conexión.';
    }

    const foto_val = await subir_foto_bd(atleta.id, data_url, fecha_val, angulo_val); // Foto nueva en la nube

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.fotos = [...copia_val.datos.fotos.filter((item_val) => item_val.id !== previa_val?.id), ...(foto_val ? [foto_val] : [])];
    });

    if (!foto_val)
    {
        return 'No se pudo guardar la foto en la nube. Revisa tu conexión e inténtalo de nuevo.';
    }

    notificar('Foto guardada');

    return '';
}

// Quita una foto (fila y archivo)
export async function quitar_foto_avance(atleta: UsuarioAtleta, foto_val: FotoProgreso): Promise<boolean>
{
    if (foto_val.ruta && !(await borrar_foto_bd(foto_val.id, foto_val.ruta)))
    {
        notificar('No se pudo quitar la foto. Revisa tu conexión.', 'aviso');

        return false;
    }

    urls_locales.delete(foto_val.id);
    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.fotos = copia_val.datos.fotos.filter((item_val) => item_val.id !== foto_val.id);
    });

    return true;
}

// Guarda el pesaje del día de las fotos (uno por día: se sobrescribe)
export async function registrar_pesaje_avance(atleta: UsuarioAtleta, fecha_val: string, kg_val: number): Promise<boolean>
{
    const es_reciente = atleta.datos.pesos.every((pesaje_val) => pesaje_val.fecha <= fecha_val); // Pasa a ser el peso actual

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.pesos = [...copia_val.datos.pesos.filter((pesaje_val) => pesaje_val.fecha !== fecha_val), { fecha: fecha_val, kg: kg_val }];

        if (es_reciente)
        {
            copia_val.peso = kg_val;
        }
    });

    if (!atleta.id || atleta.demo)
    {
        return true;
    }

    const { error } = await obtener_supabase().from('registros_peso').upsert({ atleta_id: atleta.id, fecha: fecha_val, peso_kg: kg_val }, { onConflict: 'atleta_id,fecha' });

    if (error)
    {
        notificar('El peso quedó en este dispositivo, pero no en la nube.', 'aviso');

        return false;
    }

    return true;
}

// URL visibles de las fotos: data URL local, imagen de ejemplo o URL firmada (pedidas juntas)
export function useUrlsFotos(fotos_val: readonly FotoProgreso[]): Record<string, string>
{
    const [version_val, set_version_val] = useState(0); // Fuerza a releer la caché cuando llegan o caducan firmas
    const clave_rutas = fotos_val
        .filter((foto_val) => foto_val.ruta && !urls_locales.has(foto_val.id))
        .map((foto_val) => foto_val.ruta as string)
        .join(','); // Fotos que necesitan URL firmada (dependencia estable del efecto)

    useEffect(() =>
    {
        if (!clave_rutas)
        {
            return;
        }

        const ahora_val = Date.now(); // Para saber qué firmas siguen vigentes
        const rutas_val = clave_rutas.split(','); // Fotos de la nube
        const faltantes_val = rutas_val.filter((ruta_val) => (urls_firmadas.get(ruta_val)?.vence ?? 0) - margen_firma <= ahora_val); // Sin firma o por caducar
        let vigente_val = true; // Evita actualizar un componente desmontado

        // Todas vigentes: se programa la renovación antes de que caduque la primera
        if (!faltantes_val.length)
        {
            const proxima_val = Math.min(...rutas_val.map((ruta_val) => urls_firmadas.get(ruta_val)?.vence ?? ahora_val)) - margen_firma; // Momento de renovar
            const temporizador_val = setTimeout(() => set_version_val((valor_val) => valor_val + 1), Math.max(1000, proxima_val - ahora_val));

            return () => clearTimeout(temporizador_val);
        }

        urls_firmadas_fotos_bd(faltantes_val).then((mapa_val) =>
        {
            const vence_val = Date.now() + duracion_firma; // Caducidad de estas firmas

            mapa_val.forEach((url_val, ruta_val) => urls_firmadas.set(ruta_val, { url: url_val, vence: vence_val }));

            if (vigente_val && mapa_val.size)
            {
                set_version_val((valor_val) => valor_val + 1);
            }
        });

        return () =>
        {
            vigente_val = false;
        };
    }, [clave_rutas, version_val]);

    const urls_val: Record<string, string> = {}; // id → URL

    for (const foto_val of fotos_val)
    {
        const url_val = urls_locales.get(foto_val.id) ?? (foto_val.ruta ? urls_firmadas.get(foto_val.ruta)?.url : undefined) ?? foto_val.src; // Mejor fuente disponible

        if (url_val)
        {
            urls_val[foto_val.id] = url_val;
        }
    }

    return urls_val;
}
