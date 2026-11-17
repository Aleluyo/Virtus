// IMPORTACIONES
import { disciplinas, niveles, objetivos } from '@/datos/plantillas_rutina'; // Opciones del perfil
import { desde_valor_bd } from '@/lib/cuenta'; // Enums de la BD a su texto visible
import { carrera_a_historial } from '@/lib/calculos_running'; // Sesión del historial de una carrera
import { combinar_historial_fuerza } from '@/lib/entrenamiento_bd'; // Historial local pendiente + nube
import { bloque_a_historial } from '@/lib/hyrox_bd'; // Bloques HYROX rápidos
import type { FilaBloque } from '@/lib/hyrox_bd'; // Fila de bloques rápidos
import { clave_fecha } from '@/lib/fechas'; // Fechas
import type { FilaRutina, FilaSesion } from '@/lib/entrenamiento_bd'; // Filas de Supabase de fuerza
import type { FilaCarrera } from '@/lib/running_bd'; // Fila de Supabase de carreras
import type { Carrera, DatosAtleta, Disciplina, Mensaje, Nivel, NotaCoach, Objetivo, RegistroPeso, SesionHistorial, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
// Datos de perfiles_atleta con sus disciplinas y pesajes
interface DatosPerfilAtletaCoach
{
    nivel: string | null;
    objetivo: string | null;
    estatura_cm: number | string | null;
    perfiles_disciplinas: { disciplina: string; es_principal: boolean }[];
    registros_peso: { fecha: string; peso_kg: number | string }[];
}

// Perfil del atleta vinculado con sus datos, tal como los devuelve el select anidado
export interface FilaPerfilAtletaCoach
{
    id: string;
    nombre: string;
    creado_en: string;
    perfiles_atleta: DatosPerfilAtletaCoach | null;
}

// Sesión de fuerza con el dueño de la fila
export type FilaSesionCoach = FilaSesion & { atleta_id: string };

// Rutina con el dueño de la fila
export type FilaRutinaCoach = FilaRutina & { propietario_id: string };

// Carrera con el dueño de la fila
export type FilaCarreraCoach = FilaCarrera & { atleta_id: string };

// Mensaje de un vínculo, tal como lo devuelve la tabla mensajes
export interface FilaMensaje
{
    id: string;
    vinculo_id: string;
    autor_id: string;
    texto: string;
    leido_en: string | null;
    creado_en: string;
}

// Nota del coach para un atleta, tal como la devuelve la tabla notas_coach
export interface FilaNotaCoach
{
    id: string;
    vinculo_id: string;
    atleta_id: string;
    coach_id: string;
    ejercicio: string | null;
    texto: string;
    creado_en: string;
}

// Vínculo coach–atleta: lo mínimo para saber de quién es cada mensaje
export interface VinculoAtleta
{
    id: string;
    atleta_id: string;
}

// Mensajes y notas de cada atleta (atleta_id → lista)
export interface ComunicacionCoach
{
    mensajes: Map<string, Mensaje[]>;
    notas: Map<string, NotaCoach[]>;
}

// VARIABLES
const perfil_vacio: DatosPerfilAtletaCoach = { nivel: null, objetivo: null, estatura_cm: null, perfiles_disciplinas: [], registros_peso: [] }; // Perfil sin fila de atleta

// FUNCIONES
// Número de PostgREST (numeric puede llegar como texto) con respaldo si viene vacío o inválido
function a_numero(valor_val: number | string | null | undefined, respaldo_val = 0)
{
    if (valor_val == null || valor_val === '')
    {
        return respaldo_val;
    }

    const numero_val = Number(valor_val); // Texto o número convertido

    return Number.isFinite(numero_val) ? numero_val : respaldo_val;
}

// Datos de un atleta que aún no tiene historial propio en este navegador
function datos_vacios_atleta(): DatosAtleta
{
    return { historial: [], carreras: [], simulacros: [], records: [], videos: [], pesos: [], fotos: [], mensajes: [], ultima_vez: {}, rutinas: [], plan_carreras: [], metas_carrera: [] };
}

// Perfil de Supabase al atleta que consume la vista del coach.
// El correo no está en perfiles, así que el id de Supabase hace de clave en el store y en las rutas.
export function atleta_desde_bd(fila_val: FilaPerfilAtletaCoach): UsuarioAtleta
{
    const datos_val = fila_val.perfiles_atleta ?? perfil_vacio; // Perfil del atleta
    const principal_val = datos_val.perfiles_disciplinas.find((disciplina_val) => disciplina_val.es_principal); // Disciplina principal
    const pesos_val: RegistroPeso[] = [...datos_val.registros_peso]
        .sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha))
        .map((registro_val) => ({ fecha: registro_val.fecha, kg: a_numero(registro_val.peso_kg) })); // Pesajes de la nube
    const ultimo_val = pesos_val[pesos_val.length - 1]; // Peso más reciente

    return {
        id: fila_val.id,
        nombre: fila_val.nombre,
        correo: fila_val.id,
        hash: null,
        foto: null,
        creado: clave_fecha(new Date(fila_val.creado_en)),
        rol: 'atleta',
        cargado_coach: true,
        disciplina: desde_valor_bd<Disciplina>(disciplinas, principal_val?.disciplina, 'Hipertrofia'),
        nivel: desde_valor_bd<Nivel>(niveles, datos_val.nivel, 'Intermedio'),
        objetivo: desde_valor_bd<Objetivo>(objetivos, datos_val.objetivo, 'Volumen'),
        rutina: 'plantilla',
        peso: ultimo_val?.kg ?? 0,
        estatura: a_numero(datos_val.estatura_cm),
        datos: { ...datos_vacios_atleta(), pesos: pesos_val },
    };
}

// Historial del atleta para el coach: las sesiones de fuerza de la nube, las pendientes de subir de este
// navegador, las carreras y los bloques HYROX rápidos, de la más antigua a la más reciente.
// Si la lectura de bloques falló (null) se conservan los que ya estaban en este navegador.
export function historial_desde_nube(local_val: SesionHistorial[], sesiones_val: SesionHistorial[], carreras_val: Carrera[], bloques_val: FilaBloque[] | null = []): SesionHistorial[]
{
    const fuerza_local = local_val.filter((sesion_val) => sesion_val.tipo === 'Fuerza'); // Lo local que la nube no reemplaza
    const hyrox_val = bloques_val ? bloques_val.map(bloque_a_historial) : local_val.filter((sesion_val) => sesion_val.tipo === 'HYROX'); // Bloques rápidos
    const historial_val = [...combinar_historial_fuerza(fuerza_local, sesiones_val), ...carreras_val.map(carrera_a_historial), ...hyrox_val]; // Fuerza + Running + HYROX

    return historial_val.sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha));
}

// Agrega un elemento a la lista de un atleta dentro del mapa
function agregar_a<T>(mapa_val: Map<string, T[]>, atleta_id: string, elemento_val: T)
{
    mapa_val.set(atleta_id, [...(mapa_val.get(atleta_id) ?? []), elemento_val]);
}

// Mensajes y notas de Supabase agrupados por atleta, del más antiguo al más reciente.
// Solo entran los mensajes que escribe el coach: la app no tiene respuestas del atleta.
export function comunicacion_desde_bd(vinculos_val: VinculoAtleta[], mensajes_val: FilaMensaje[], notas_val: FilaNotaCoach[], nombres_val: Map<string, string>): ComunicacionCoach
{
    const atleta_de = new Map(vinculos_val.map((vinculo_val) => [vinculo_val.id, vinculo_val.atleta_id])); // Vínculo → atleta
    const resultado_val: ComunicacionCoach = { mensajes: new Map(), notas: new Map() }; // Listas por atleta
    const por_fecha = <T extends { creado_en: string }>(lista_val: T[]) => [...lista_val].sort((a_val, b_val) => a_val.creado_en.localeCompare(b_val.creado_en)); // Orden de envío

    // Mensajes del coach a cada atleta
    for (const fila_val of por_fecha(mensajes_val))
    {
        const atleta_id = atleta_de.get(fila_val.vinculo_id); // Atleta del vínculo

        if (!atleta_id || fila_val.autor_id === atleta_id)
        {
            continue;
        }

        agregar_a(resultado_val.mensajes, atleta_id, { id: fila_val.id, fecha: clave_fecha(new Date(fila_val.creado_en)), de: nombres_val.get(fila_val.autor_id) ?? 'Tu coach', texto: fila_val.texto, visto: fila_val.leido_en !== null });
    }

    // Notas del coach por ejercicio o generales
    for (const fila_val of por_fecha(notas_val))
    {
        agregar_a(resultado_val.notas, fila_val.atleta_id, { id: fila_val.id, fecha: clave_fecha(new Date(fila_val.creado_en)), coach: nombres_val.get(fila_val.coach_id) ?? 'Tu coach', ejercicio: fila_val.ejercicio, texto: fila_val.texto });
    }

    return resultado_val;
}
