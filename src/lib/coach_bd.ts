// IMPORTACIONES
import { disciplinas, niveles, objetivos } from '@/datos/plantillas_rutina'; // Opciones del perfil
import { desde_valor_bd } from '@/lib/cuenta'; // Enums de la BD a su texto visible
import { carrera_a_historial } from '@/lib/calculos_running'; // Sesión del historial de una carrera
import { combinar_historial_fuerza } from '@/lib/entrenamiento_bd'; // Historial local pendiente + nube
import { clave_fecha } from '@/lib/fechas'; // Fechas
import type { FilaRutina, FilaSesion } from '@/lib/entrenamiento_bd'; // Filas de Supabase de fuerza
import type { FilaCarrera } from '@/lib/running_bd'; // Fila de Supabase de carreras
import type { Carrera, DatosAtleta, Disciplina, Nivel, Objetivo, RegistroPeso, SesionHistorial, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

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
// navegador y las carreras, de la más antigua a la más reciente
export function historial_desde_nube(local_val: SesionHistorial[], sesiones_val: SesionHistorial[], carreras_val: Carrera[]): SesionHistorial[]
{
    const fuerza_local = local_val.filter((sesion_val) => sesion_val.tipo === 'Fuerza'); // Lo local que la nube no reemplaza
    const historial_val = [...combinar_historial_fuerza(fuerza_local, sesiones_val), ...carreras_val.map(carrera_a_historial)]; // Fuerza + Running

    return historial_val.sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha));
}
