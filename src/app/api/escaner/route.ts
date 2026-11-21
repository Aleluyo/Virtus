// IMPORTACIONES
import { NextResponse, type NextRequest } from 'next/server'; // Respuestas y peticiones del App Router
import { maquinas, type EjercicioMaquina, type Maquina } from '@/datos/maquinas'; // Catálogo de máquinas de hipertrofia
import { implementos, patrones_movimiento } from '@/datos/figuras_maquinas'; // Movimientos e implementos que sabe animar la figura
import { crear_supabase_servidor } from '@/servicios/supabase_servidor'; // Sesión del usuario desde las cookies
import { registrar_peticion } from '@/lib/limite_peticiones'; // Límite de escaneos por ventana de tiempo

// TIPOS
interface RespuestaGemini
{
    candidates?: Array<{
        content?: {
            parts?: Array<{
                text?: string;
            }>;
        };
    }>;
}

interface AnalisisGemini
{
    es_maquina: boolean;
    nombre_maquina: string;
    nombre_libre?: string;
    confianza: number;
    grupo_muscular?: string;
    musculos?: string[];
    ejercicios?: EjercicioMaquina[];
    pasos?: string[];
    errores?: string[];
    seguridad?: string[];
}

// VARIABLES
export const maxDuration = 30; // Vercel: dos intentos de 8 s caben con holgura

let modelo_activo_cacheado: string | null = null; // Último modelo que respondió: se prueba primero en la siguiente foto
// Flash-Lite es el más rápido y barato; 3.8 Flash es el respaldo y la segunda opinión
const modelos_gemini = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
const nombres_catalogo = maquinas.map((maquina_val) => maquina_val.nombre); // Nombres oficiales
const tipos_permitidos = ['image/jpeg', 'image/png', 'image/webp']; // Los mismos que acepta el bucket de escaneos
const tamano_maximo_bytes = 5 * 1024 * 1024; // 5 MB: la foto ya llega reducida a 768 px (unos 100 KB)
// shortcut: el conteo vive en la memoria de cada instancia del servidor y se reinicia con ella; pasarlo a Supabase o a un KV si se abusa
const escaneos_por_usuario = new Map<string, number[]>(); // Marcas de tiempo de los escaneos recientes de cada usuario

// Prompt del sistema para Gemini Flash
const prompt_sistema = `Eres un experto biomecánico y de equipamiento de gimnasio para la aplicación VIRTUS (sección de hipertrofia).
Analiza la fotografía adjunta y determina si muestra una máquina o equipamiento de gimnasio.

La foto puede venir desde cualquier ángulo (frente, lado, atrás, arriba), con la máquina vacía o en uso, y con mala luz.
No te guíes por el color, la marca ni la apariencia general: razona con la mecánica del movimiento
(dirección del empuje o del tirón, trayectoria, posición del cuerpo, dónde se apoya el cuerpo y tipo de carga).

NUESTRO CATÁLOGO DE REFERENCIA (nombre oficial: rasgos que la distinguen):
- Prensa de piernas 45°: el usuario va recostado y empuja con los pies una plataforma montada en un carro con discos que sube por rieles inclinados a 45°.
- Jalón al pecho: sentado con rodillos sobre los muslos; barra larga colgada de una polea alta que se tira verticalmente hacia el pecho.
- Press de pecho en máquina: sentado con respaldo vertical; manijas a la altura del pecho que se empujan horizontalmente hacia el frente.
- Aperturas en contractora: sentado con respaldo vertical; brazos o almohadillas que giran en arco y se cierran frente al pecho (pec deck).
- Remo sentado en polea: banco largo y bajo con apoyo para los pies; cable de polea baja que se tira horizontalmente hacia el abdomen.
- Extensión de cuádriceps: sentado; rodillo delante de los tobillos y la rodilla se extiende levantando la pierna hacia el frente.
- Curl femoral sentado: sentado con un rodillo sobre los muslos y otro detrás de los tobillos que se empuja hacia abajo y atrás.
- Press de hombro en máquina: sentado con respaldo vertical; manijas a la altura de los hombros que se empujan verticalmente hacia arriba.
- Abductores en máquina: sentado con almohadillas en las rodillas; las piernas se abren o cierran lateralmente.
- Máquina Smith: barra guiada por rieles verticales fijos con ganchos de seguridad y carga con discos.

CONFUSIONES FRECUENTES (son "otra", no del catálogo):
- Sentadilla hack: el usuario va de pie con la espalda contra un respaldo inclinado y hombreras; el carro se mueve con el cuerpo, no con los pies.
- Prensa horizontal: asiento vertical y plataforma vertical; el empuje es horizontal y suele cargar con placas.
- Curl femoral tumbado: el usuario va boca abajo, no sentado.
- Rack o jaula con barra libre: la barra no está unida a rieles.

REGLAS DE IDENTIFICACIÓN:
1. Llena primero "rasgos_visuales" (máximo 30 palabras): inclinación del respaldo, trayectoria del movimiento, tipo de carga (discos, placas o polea) y posición del cuerpo.
2. Con esos rasgos, si coincide con una máquina del catálogo, pon su nombre exacto en "nombre_maquina".
3. Si es CUALQUIER OTRA máquina o estación de gimnasio, pon "otra" en "nombre_maquina" y su nombre común en español en "nombre_libre".
4. Si la foto NO muestra equipamiento de gimnasio (personas, selfie, comida, ropa, paisajes, etc.), pon "es_maquina": false y "nombre_maquina": "otra".
5. "confianza" es un número entre 0.0 y 1.0. Si dudas entre dos máquinas o la foto no deja ver la mecánica, usa menos de 0.6.
6. Si la máquina está en el catálogo, responde solo "rasgos_visuales", "es_maquina", "nombre_maquina" y "confianza" (la app ya tiene sus datos).
7. Solo si NO está en el catálogo, proporciona además:
   - "grupo_muscular": Tren superior, Tren inferior, Pecho, Espalda, Hombro, Brazos o Core.
   - "musculos": lista de 2 a 4 músculos que trabaja principalmente (ej. ["Cuádriceps", "Glúteo mayor"]).
   - "ejercicios": lista de 2 o 3 ejercicios posibles en esa máquina, con "nombre", "series" (entero), "reps" (ej. "8–12" o "10–12"), "musculo" de foco,
     "patron" (movimiento base que más se parece) e "implemento" (maquina, polea, barra, mancuerna o peso_corporal).
     Patrones: empuje_piernas (prensa), sentadilla (hack, Smith, zancada), bisagra_cadera (peso muerto, hip thrust),
     extension_rodilla, flexion_rodilla (curl femoral), abduccion (abductores o aductores), gemelos, empuje_horizontal (press de pecho, banca, fondos),
     empuje_vertical (press de hombro), aperturas (contractora, cruce de poleas), tiron_vertical (jalón, dominada), tiron_horizontal (remo),
     curl_biceps, extension_triceps, elevacion_lateral, abdominales.
   - "pasos": 3 a 5 indicaciones breves de ajuste, postura y recorrido concéntrico/excéntrico.
   - "errores": 2 o 3 errores comunes típicos a evitar.
   - "seguridad": 1 o 2 consejos de seguridad indispensables.`;

// Schema de respuesta: rasgos_visuales va primero para que el modelo describa antes de decidir
const esquema_respuesta = {
    type: 'OBJECT',
    properties: {
        rasgos_visuales: { type: 'STRING' },
        es_maquina: { type: 'BOOLEAN' },
        nombre_maquina: { type: 'STRING', enum: [...nombres_catalogo, 'otra'] },
        nombre_libre: { type: 'STRING' },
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
                    patron: { type: 'STRING', enum: patrones_movimiento },
                    implemento: { type: 'STRING', enum: implementos },
                },
                required: ['nombre', 'series', 'reps', 'musculo', 'patron', 'implemento'],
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
    required: ['rasgos_visuales', 'es_maquina', 'nombre_maquina', 'confianza'],
    propertyOrdering: ['rasgos_visuales',
        'es_maquina',
        'nombre_maquina',
        'nombre_libre',
        'confianza',
        'grupo_muscular',
        'musculos',
        'ejercicios',
        'pasos',
        'errores',
        'seguridad'
    ],
};

// FUNCIONES
// Normaliza texto para comparación tolerante (sin acentos, minúsculas)
function normalizar_texto(texto_val: string)
{
    return texto_val.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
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

// Busca el índice de la máquina en el catálogo oficial: primero el nombre exacto del enum, luego con tolerancia
function buscar_indice_catalogo(nombre_val: string)
{
    const indice_enum = nombres_catalogo.indexOf(nombre_val); // El enum devuelve el nombre exacto

    if (indice_enum !== -1 || !nombre_val)
    {
        return indice_enum;
    }

    const buscado = normalizar_texto(nombre_val);

    // Respaldo: coincidencia parcial (subcadena) para nombres libres parecidos a los del catálogo
    return maquinas.findIndex((m) =>
    {
        const nombre_m = normalizar_texto(m.nombre);

        return buscado.includes(nombre_m) || nombre_m.includes(buscado);
    });
}

// Hace un solo intento con un modelo; lanza error si no hay respuesta válida
async function consultar_modelo(clave_api: string, modelo: string, mime_type: string, base64: string)
{
    const respuesta = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        signal: AbortSignal.timeout(8000), // Google a veces deja la petición colgada: se corta y se prueba el siguiente modelo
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
                temperature: 0,
                maxOutputTokens: 1024,
                // 3.8 Flash rechaza 'minimal' (error 400); 'low' es su nivel más bajo
                thinkingConfig: { thinkingLevel: modelo === 'gemini-3.8-flash' ? 'low' : 'minimal' },
                responseMimeType: 'application/json',
                responseSchema: esquema_respuesta,
            },
        }),
    });

    if (!respuesta.ok)
    {
        throw new Error(`Google API (${modelo}) respondió ${respuesta.status}: ${await respuesta.text()}`);
    }

    const datos = (await respuesta.json()) as RespuestaGemini;
    const analisis_val = extraer_json(datos.candidates?.[0]?.content?.parts?.[0]?.text ?? '');

    if (!analisis_val)
    {
        throw new Error(`El modelo ${modelo} no devolvió un JSON válido.`);
    }

    return analisis_val;
}

// Prueba los modelos en orden; si Flash-Lite duda (confianza < 0.6) pide segunda opinión al siguiente
async function consultar_gemini(clave_api: string, mime_type: string, base64: string): Promise<{ analisis: AnalisisGemini | null; error_mensaje?: string }>
{
    const modelos_unicos = Array.from(new Set([modelo_activo_cacheado ?? modelos_gemini[0], ...modelos_gemini])); // El que funcionó la última vez va primero

    let ultimo_error = '';
    let respuesta_dudosa: AnalisisGemini | null = null; // Respuesta de Flash-Lite con poca confianza, por si falla la segunda opinión

    for (const modelo of modelos_unicos)
    {
        try
        {
            const analisis_val = await consultar_modelo(clave_api, modelo, mime_type, base64);

            // La segunda opinión no cambia el caché: Flash-Lite sí respondió y debe seguir primero
            if (!respuesta_dudosa)
            {
                modelo_activo_cacheado = modelo;
            }

            if (modelo === modelos_gemini[0] && analisis_val.confianza < 0.6)
            {
                respuesta_dudosa = analisis_val;
                continue;
            }

            return { analisis: analisis_val };
        }
        catch (err: unknown)
        {
            ultimo_error = err instanceof Error ? err.message : String(err);
        }
    }

    if (respuesta_dudosa)
    {
        return { analisis: respuesta_dudosa };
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

        // Solo un usuario con sesión válida (JWT verificado) puede gastar la cuota de Gemini
        const supabase = await crear_supabase_servidor();
        const { data: datos_sesion } = await supabase.auth.getClaims();
        const usuario_id = datos_sesion?.claims?.sub; // Id del usuario, o undefined sin sesión

        if (!usuario_id)
        {
            return NextResponse.json({
                reconocida: false,
                error: 'Inicia sesión para usar el escáner.',
            }, { status: 401 });
        }

        const datos_formulario = await peticion_val.formData();
        const archivo_val = datos_formulario.get('foto'); // File, o texto si el cliente manipuló el formulario

        if (!(archivo_val instanceof File))
        {
            return NextResponse.json({
                reconocida: false,
                error: 'No se envió ninguna imagen para analizar.',
            }, { status: 400 });
        }

        // El accept del input se puede saltar: el servidor vuelve a validar tipo y tamaño
        if (!tipos_permitidos.includes(archivo_val.type))
        {
            return NextResponse.json({
                reconocida: false,
                error: 'Formato no permitido. Usa una foto JPG, PNG o WebP.',
            }, { status: 415 });
        }

        if (archivo_val.size > tamano_maximo_bytes)
        {
            return NextResponse.json({
                reconocida: false,
                error: 'La imagen supera los 5 MB.',
            }, { status: 413 });
        }

        // Máximo 20 escaneos por hora por usuario
        const marcas_nuevas = registrar_peticion(escaneos_por_usuario.get(usuario_id) ?? [], Date.now(), 20, 60 * 60 * 1000);

        if (!marcas_nuevas)
        {
            return NextResponse.json({
                reconocida: false,
                error: 'Llegaste al límite de 20 escaneos por hora. Intenta más tarde.',
            }, { status: 429 });
        }

        escaneos_por_usuario.set(usuario_id, marcas_nuevas);

        const buffer = await archivo_val.arrayBuffer();
        const base64 = Buffer.from(buffer).toString('base64');
        const mime_type = archivo_val.type; // Ya validado contra tipos_permitidos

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
        // Con "otra" el nombre real viene en nombre_libre
        const nombre_val = analisis_val.nombre_maquina === 'otra'
            ? analisis_val.nombre_libre || 'Máquina de gimnasio'
            : analisis_val.nombre_maquina;
        const indice_catalogo = buscar_indice_catalogo(nombre_val);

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
            nombre: nombre_val,
            uso: `la ${nombre_val.toLowerCase()}`,
            grupo: analisis_val.grupo_muscular || 'Tren superior',
            musculos: analisis_val.musculos && analisis_val.musculos.length > 0 ? analisis_val.musculos : ['Fuerza principal'],
            ejercicios: analisis_val.ejercicios && analisis_val.ejercicios.length > 0
                ? analisis_val.ejercicios
                : [{ nombre: nombre_val, series: 4, reps: '10–12', musculo: 'Principal' }],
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
    catch
    {
        return NextResponse.json({
            reconocida: false,
            error: 'Ocurrió un error inesperado al procesar la imagen con IA.',
        }, { status: 500 });
    }
}
