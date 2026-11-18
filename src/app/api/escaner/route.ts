// IMPORTACIONES
import { NextResponse, type NextRequest } from 'next/server'; // Respuestas y peticiones del App Router
import { maquinas, type EjercicioMaquina, type Maquina } from '@/datos/maquinas'; // Catálogo de máquinas de hipertrofia

// TIPOS
interface ModeloGemini
{
    name: string;
    supportedGenerationMethods?: string[];
}

interface RespuestaModelos
{
    models?: ModeloGemini[];
    error?: {
        message?: string;
        code?: number;
    };
}

interface RespuestaGemini
{
    candidates?: Array<{
        content?: {
            parts?: Array<{
                text?: string;
            }>;
        };
    }>;
    error?: {
        message?: string;
        code?: number;
        status?: string;
    };
}

interface AnalisisGemini
{
    es_maquina: boolean;
    nombre_maquina: string;
    confianza: number;
    grupo_muscular?: string;
    musculos?: string[];
    ejercicios?: EjercicioMaquina[];
    pasos?: string[];
    errores?: string[];
    seguridad?: string[];
}

// VARIABLES
let modelo_activo_cacheado: string | null = null; // Guarda el modelo detectado para no listar en cada foto
const nombres_catalogo = maquinas.map((maquina_val) => maquina_val.nombre); // Nombres oficiales
const lista_nombres_prompt = nombres_catalogo.map((nombre_val) => `- ${nombre_val}`).join('\n'); // Formato lista

// Prompt del sistema para Gemini Flash
const prompt_sistema = `Eres un experto biomecánico y de equipamiento de gimnasio para la aplicación VIRTUS (sección de hipertrofia).
Analiza la fotografía adjunta y determina si muestra una máquina o equipamiento de gimnasio.

NUESTRO CATÁLOGO DE REFERENCIA (si coincide con alguna de estas máquinas, utiliza exactamente su nombre oficial):
${lista_nombres_prompt}

REGLAS DE IDENTIFICACIÓN:
1. Si la máquina en la foto coincide con alguna del catálogo de referencia, devuelve ese nombre exacto en "nombre_maquina".
2. Si la foto muestra CUALQUIER OTRA máquina o estación de gimnasio (ej. Sentadilla Hack, Prensa horizontal, Hip Thrust, Curl femoral tumbado, Banco Scott de predicador, Polea alta para tríceps, Fondos asistidos, Gemelos de pie, etc.), identifica su nombre común en español en "nombre_maquina".
3. Si la foto NO muestra equipamiento de gimnasio (ej. personas, selfie, comida, ropa, paisajes, etc.), pon "es_maquina": false.
4. "confianza" debe ser un número flotante entre 0.50 y 0.99.
5. Siempre proporciona:
   - "grupo_muscular": Tren superior, Tren inferior, Pecho, Espalda, Hombro, Brazos o Core.
   - "musculos": lista de 2 a 4 músculos que trabaja principalmente (ej. ["Cuádriceps", "Glúteo mayor"]).
   - "ejercicios": lista de 2 o 3 ejercicios posibles en esa máquina, con "nombre", "series" (entero), "reps" (ej. "8–12" o "10–12") y "musculo" de foco.
   - "pasos": 3 a 5 indicaciones breves de ajuste, postura y recorrido concéntrico/excéntrico.
   - "errores": 2 o 3 errores comunes típicos a evitar.
   - "seguridad": 1 o 2 consejos de seguridad indispensables.`;

// FUNCIONES
// Normaliza texto para comparación tolerante (sin acentos, minúsculas)
function normalizar_texto(texto_val: string)
{
    return texto_val.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

// Extrae el objeto JSON de la respuesta (directo o dentro de bloque markdown)
function extraer_json(texto_val: string): AnalisisGemini | null
{
    try
    {
        return JSON.parse(texto_val) as AnalisisGemini;
    }
    catch
    {
        const coincidencia = texto_val.match(/\{[\s\S]*\}/);

        if (coincidencia)
        {
            try
            {
                return JSON.parse(coincidencia[0]) as AnalisisGemini;
            }
            catch
            {
                return null;
            }
        }

        return null;
    }
}

// Busca el índice de la máquina en el catálogo oficial con tolerancia
function buscar_indice_catalogo(nombre_val: string)
{
    if (!nombre_val)
    {
        return -1;
    }

    const buscado = normalizar_texto(nombre_val);

    // Coincidencia exacta
    const indice_exacto = maquinas.findIndex((m) => normalizar_texto(m.nombre) === buscado);

    if (indice_exacto !== -1)
    {
        return indice_exacto;
    }

    // Coincidencia parcial (subcadena)
    return maquinas.findIndex((m) =>
    {
        const nombre_m = normalizar_texto(m.nombre);

        return buscado.includes(nombre_m) || nombre_m.includes(buscado);
    });
}

// Consulta a Google los modelos disponibles para esta clave API y selecciona el flash activo
async function resolver_modelo_activo(clave_api: string): Promise<string>
{
    if (modelo_activo_cacheado)
    {
        return modelo_activo_cacheado;
    }

    try
    {
        const respuesta_modelos = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models?key=${clave_api}`,
            {
                headers: { 'x-goog-api-key': clave_api },
            }
        );

        if (respuesta_modelos.ok)
        {
            const datos = (await respuesta_modelos.json()) as RespuestaModelos;
            const lista = datos.models ?? [];

            // Modelos que soportan generación de contenido
            const generadores = lista.filter((m) => m.supportedGenerationMethods?.includes('generateContent'));

            // Buscar modelo flash prioritario (3.8-flash -> 3.5-flash-lite -> 4-hydrogen -> cualquier flash)
            const flash =
                generadores.find((m) => m.name.includes('gemini-3.8-flash')) ||
                generadores.find((m) => m.name.includes('gemini-3.5-flash')) ||
                generadores.find((m) => m.name.includes('gemini-4-hydrogen')) ||
                generadores.find((m) => m.name.includes('flash') && !m.name.includes('audio') && !m.name.includes('image') && !m.name.includes('lite-preview')) ||
                generadores[0];

            if (flash)
            {
                // Limpiar prefijo "models/" si viene incluido
                modelo_activo_cacheado = flash.name.replace(/^models\//, '');
                console.log('[Escáner IA] Modelo activo seleccionado desde Google:', modelo_activo_cacheado);

                return modelo_activo_cacheado;
            }
        }
        else
        {
            const detalle_listado = await respuesta_modelos.text();

            console.error(`[Escáner IA] Error al listar modelos (status ${respuesta_modelos.status}):`, detalle_listado);
        }
    }
    catch (err: unknown)
    {
        console.error('[Escáner IA] No se pudo listar modelos dinámicamente:', err);
    }

    // Candidato por defecto moderno
    return 'gemini-3.8-flash';
}

// Envía la imagen al modelo Gemini Flash de Google
async function consultar_gemini(clave_api: string, mime_type: string, base64: string): Promise<{ analisis: AnalisisGemini | null; error_mensaje?: string }>
{
    const modelo_principal = await resolver_modelo_activo(clave_api);
    const lista_modelos = [modelo_principal, 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen'];
    const modelos_unicos = Array.from(new Set(lista_modelos));

    let ultimo_error = '';

    for (const modelo of modelos_unicos)
    {
        try
        {
            const url_api = `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${clave_api}`;

            const respuesta = await fetch(url_api, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-goog-api-key': clave_api,
                },
                body: JSON.stringify({
                    contents: [
                        {
                            role: 'user',
                            parts: [
                                { text: prompt_sistema },
                                {
                                    inlineData: {
                                        mimeType: mime_type,
                                        data: base64,
                                    },
                                },
                            ],
                        },
                    ],
                    generationConfig: {
                        responseMimeType: 'application/json',
                        responseSchema: {
                            type: 'OBJECT',
                            properties: {
                                es_maquina: { type: 'BOOLEAN' },
                                nombre_maquina: { type: 'STRING' },
                                confianza: { type: 'NUMBER' },
                                grupo_muscular: { type: 'STRING' },
                                musculos: {
                                    type: 'ARRAY',
                                    items: { type: 'STRING' },
                                },
                                ejercicios: {
                                    type: 'ARRAY',
                                    items: {
                                        type: 'OBJECT',
                                        properties: {
                                            nombre: { type: 'STRING' },
                                            series: { type: 'INTEGER' },
                                            reps: { type: 'STRING' },
                                            musculo: { type: 'STRING' },
                                        },
                                        required: ['nombre', 'series', 'reps', 'musculo'],
                                    },
                                },
                                pasos: {
                                    type: 'ARRAY',
                                    items: { type: 'STRING' },
                                },
                                errores: {
                                    type: 'ARRAY',
                                    items: { type: 'STRING' },
                                },
                                seguridad: {
                                    type: 'ARRAY',
                                    items: { type: 'STRING' },
                                },
                            },
                            required: ['es_maquina', 'nombre_maquina', 'confianza'],
                        },
                    },
                }),
            });

            if (!respuesta.ok)
            {
                const detalle_error = await respuesta.text();

                ultimo_error = `Google API (${modelo}) respondió ${respuesta.status}: ${detalle_error}`;
                console.error('[Escáner IA]', ultimo_error);
                continue;
            }

            const datos = (await respuesta.json()) as RespuestaGemini;
            const texto_val = datos.candidates?.[0]?.content?.parts?.[0]?.text;

            if (!texto_val)
            {
                ultimo_error = `El modelo ${modelo} no devolvió texto de respuesta.`;
                continue;
            }

            const parsed = extraer_json(texto_val);

            if (parsed)
            {
                // Recordar el modelo que funcionó
                modelo_activo_cacheado = modelo;

                return { analisis: parsed };
            }
        }
        catch (err: unknown)
        {
            ultimo_error = err instanceof Error ? err.message : String(err);
            console.error(`[Escáner IA] Excepción con modelo ${modelo}:`, ultimo_error);
        }
    }

    return { analisis: null, error_mensaje: ultimo_error };
}

// COMPONENTE PRINCIPAL
// Endpoint del Escáner IA: analiza la foto con Gemini Flash y la cruza con el catálogo o genera dinámicamente
export async function POST(peticion_val: NextRequest)
{
    try
    {
        const clave_api = process.env.GEMINI_API_KEY?.trim();

        if (!clave_api)
        {
            return NextResponse.json({
                reconocida: false,
                error: 'Falta configurar GEMINI_API_KEY en .env.local',
            }, { status: 500 });
        }

        const datos_formulario = await peticion_val.formData();
        const archivo_val = datos_formulario.get('foto') as File | null;

        if (!archivo_val)
        {
            return NextResponse.json({
                reconocida: false,
                error: 'No se envió ninguna imagen para analizar.',
            }, { status: 400 });
        }

        const buffer = await archivo_val.arrayBuffer();
        const base64 = Buffer.from(buffer).toString('base64');
        const mime_type = archivo_val.type || 'image/jpeg';

        const { analisis: analisis_val, error_mensaje } = await consultar_gemini(clave_api, mime_type, base64);

        if (!analisis_val)
        {
            return NextResponse.json({
                reconocida: false,
                confianza: 0,
                error: error_mensaje || 'No se pudo obtener respuesta del modelo de visión.',
            });
        }

        if (!analisis_val.es_maquina)
        {
            return NextResponse.json({
                reconocida: false,
                confianza: 0,
            });
        }

        const confianza_porcentaje = Math.min(99, Math.max(50, Math.round(analisis_val.confianza * 100)));
        const indice_catalogo = buscar_indice_catalogo(analisis_val.nombre_maquina);

        // Caso 1: Pertenece al catálogo precargado de Virtus
        if (indice_catalogo !== -1)
        {
            return NextResponse.json({
                reconocida: true,
                origen: 'catalogo',
                indice_maquina: indice_catalogo,
                maquina: maquinas[indice_catalogo],
                nombre_detectado: maquinas[indice_catalogo].nombre,
                confianza: confianza_porcentaje,
            });
        }

        // Caso 2: Es una máquina válida fuera del catálogo (generada dinámicamente por la IA)
        const maquina_dinamica: Maquina = {
            nombre: analisis_val.nombre_maquina,
            uso: `la ${analisis_val.nombre_maquina.toLowerCase()}`,
            grupo: analisis_val.grupo_muscular || 'Tren superior',
            musculos: analisis_val.musculos && analisis_val.musculos.length > 0 ? analisis_val.musculos : ['Fuerza principal'],
            ejercicios: analisis_val.ejercicios && analisis_val.ejercicios.length > 0
                ? analisis_val.ejercicios
                : [{ nombre: analisis_val.nombre_maquina, series: 4, reps: '10–12', musculo: 'Principal' }],
            pasos: analisis_val.pasos && analisis_val.pasos.length > 0
                ? analisis_val.pasos
                : ['Ajusta el asiento o apoyo a tu estatura.', 'Mantén la postura firme y realiza el recorrido completo sin bloquear las articulaciones.'],
            errores: analisis_val.errores && analisis_val.errores.length > 0
                ? analisis_val.errores
                : ['Usar balanceo o impulso del cuerpo.', 'Dejar caer el peso en la fase de regreso.'],
            seguridad: analisis_val.seguridad && analisis_val.seguridad.length > 0
                ? analisis_val.seguridad
                : ['Asegura los topes y no cargues más peso del que puedas controlar.'],
        };

        return NextResponse.json({
            reconocida: true,
            origen: 'ia_dinamica',
            indice_maquina: null,
            maquina: maquina_dinamica,
            nombre_detectado: maquina_dinamica.nombre,
            confianza: confianza_porcentaje,
        });
    }
    catch (err: unknown)
    {
        const mensaje = err instanceof Error ? err.message : 'Error inesperado';

        console.error('[Escáner IA] Error general:', mensaje);

        return NextResponse.json({
            reconocida: false,
            error: 'Ocurrió un error inesperado al procesar la imagen con IA.',
        }, { status: 500 });
    }
}
