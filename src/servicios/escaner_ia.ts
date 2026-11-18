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

// Envía la foto al endpoint de backend para identificar la máquina con Gemini Flash
export async function identificar_maquina_con_ia(archivo_val: File): Promise<ResultadoEscanerIA>
{
    const cuerpo_formulario = new FormData(); // Contenedor del archivo

    cuerpo_formulario.append('foto', archivo_val);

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
