// IMPORTACIONES
import { maquinas, type Maquina } from '@/datos/maquinas'; // Catálogo y forma de la máquina de entrenamiento

// TIPOS
export interface ResultadoEscanerIA
{
    reconocida: boolean;
    origen?: 'catalogo' | 'ia_dinamica';
    indice_maquina: number | null;
    maquina?: Maquina | null;
    nombre_detectado?: string | null;
    confianza: number;
    error?: string;
}

// FUNCIONES
// Resuelve la máquina del resultado: la que generó la IA fuera del catálogo o la del catálogo por su índice
export function maquina_del_resultado(resultado_val: ResultadoEscanerIA): Maquina | null
{
    if (resultado_val.maquina)
    {
        return resultado_val.maquina;
    }

    return resultado_val.indice_maquina !== null ? maquinas[resultado_val.indice_maquina] ?? null : null;
}

// Reduce la foto a 768 px de lado mayor en JPEG: una foto de celular (3–8 MB) tarda en subir y en procesarse
async function reducir_foto(archivo_val: File): Promise<Blob>
{
    try
    {
        const imagen_val = await createImageBitmap(archivo_val); // Foto decodificada (respeta la orientación EXIF)
        const escala_val = Math.min(1, 768 / Math.max(imagen_val.width, imagen_val.height)); // Nunca se agranda
        const lienzo_val = document.createElement('canvas'); // Lienzo de salida

        lienzo_val.width = Math.round(imagen_val.width * escala_val);
        lienzo_val.height = Math.round(imagen_val.height * escala_val);
        lienzo_val.getContext('2d')?.drawImage(imagen_val, 0, 0, lienzo_val.width, lienzo_val.height);
        imagen_val.close();

        const reducida_val = await new Promise<Blob | null>((resolver_val) => lienzo_val.toBlob(resolver_val, 'image/jpeg', 0.8)); // JPEG comprimido

        return reducida_val ?? archivo_val;
    }
    catch
    {
        // Si el navegador no puede decodificarla, se manda la original
        return archivo_val;
    }
}

// Envía la foto al endpoint de backend para identificar la máquina con Gemini Flash
export async function identificar_maquina_con_ia(archivo_val: File): Promise<ResultadoEscanerIA>
{
    const cuerpo_formulario = new FormData(); // Contenedor del archivo

    cuerpo_formulario.append('foto', await reducir_foto(archivo_val), 'foto.jpg');

    const respuesta_val = await fetch('/api/escaner', {
        method: 'POST',
        body: cuerpo_formulario,
    });

    if (!respuesta_val.ok)
    {
        const datos_error = (await respuesta_val.json().catch(() => ({}))) as Partial<ResultadoEscanerIA>;

        return {
            reconocida: false,
            indice_maquina: null,
            confianza: 0,
            error: datos_error.error || 'No se pudo comunicar con el servicio de IA.',
        };
    }

    const resultado_val = (await respuesta_val.json()) as ResultadoEscanerIA;

    return resultado_val;
}
