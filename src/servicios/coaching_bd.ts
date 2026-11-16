'use client';

// IMPORTACIONES
import { useCuenta } from '@/estado/useCuenta'; // Cuentas en el dispositivo
import { modificar_activo } from '@/servicios/cuenta'; // Escritura del usuario activo
import { obtener_supabase } from '@/servicios/supabase'; // Cliente de Supabase
import { cargar_sesiones_bd } from '@/servicios/entrenamiento_repositorio'; // Sesiones de fuerza
import { cargar_carreras_bd } from '@/servicios/running_repositorio'; // Carreras
import { calcular_records, calcular_ultima_vez } from '@/lib/calculos_entrenamiento'; // Récords y última vez
import { carrera_a_historial } from '@/lib/calculos_running'; // Carrera → sesión del historial
import { desde_valor_bd } from '@/lib/cuenta'; // Enums de la BD
import { disciplinas, niveles, objetivos } from '@/datos/plantillas_rutina'; // Opciones del perfil
import type { Mensaje, NotaCoach, UsuarioAtleta, UsuarioCoach } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface FilaMensaje
{
    id: string;
    vinculo_id: string;
    autor_id: string;
    texto: string;
    leido_en: string | null;
    creado_en: string;
}

interface FilaNota
{
    id: string;
    coach_id: string;
    ejercicio: string | null;
    texto: string;
    creado_en: string;
}

// Perfil de un atleta vinculado tal como lo devuelve PostgREST
interface FilaPerfilAtleta
{
    nombre: string;
    creado_en: string;
    perfiles_atleta: {
        nivel: string | null;
        objetivo: string | null;
        estatura_cm: number | string | null;
        perfiles_disciplinas: { disciplina: string; es_principal: boolean }[];
        registros_peso: { peso_kg: number | string; fecha: string }[];
    } | null;
}

// VARIABLES
const dominio_vinculado = '@vinculo.virtus'; // Llave de los atletas reales en el store del coach (el coach no ve su correo)

// FUNCIONES
// Id de quien tiene la sesión, o null
async function usuario_id_actual()
{
    const { data, error } = await obtener_supabase().auth.getUser(); // Usuario de Supabase Auth

    return error || !data.user ? null : data.user.id;
}

// Fecha "AAAA-MM-DD" local de un timestamp
function fecha_de(timestamp_val: string)
{
    const fecha_val = new Date(timestamp_val); // Momento

    return `${fecha_val.getFullYear()}-${String(fecha_val.getMonth() + 1).padStart(2, '0')}-${String(fecha_val.getDate()).padStart(2, '0')}`;
}

// Nombres de varios perfiles (la RLS solo deja ver los del otro extremo de un vínculo pendiente o activo)
async function nombres_de(ids_val: string[]): Promise<Map<string, string>>
{
    if (!ids_val.length)
    {
        return new Map();
    }

    const { data } = await obtener_supabase().from('perfiles').select('id, nombre').in('id', [...new Set(ids_val)]); // Perfiles visibles

    return new Map((data ?? []).map((perfil_val) => [perfil_val.id, perfil_val.nombre]));
}

// Fila de mensaje → mensaje de la app
function mensaje_desde_bd(fila_val: FilaMensaje, autor_val: string): Mensaje
{
    return { id: fila_val.id, fecha: fecha_de(fila_val.creado_en), de: autor_val, texto: fila_val.texto, visto: Boolean(fila_val.leido_en) };
}

// Fila de nota → nota de la app
function nota_desde_bd(fila_val: FilaNota, coach_val: string): NotaCoach
{
    return { id: fila_val.id, fecha: fecha_de(fila_val.creado_en), coach: coach_val, ejercicio: fila_val.ejercicio, texto: fila_val.texto };
}

// ¿Es un atleta real vinculado (y no uno de ejemplo)?
export function es_atleta_vinculado(atleta_val: UsuarioAtleta)
{
    return Boolean(atleta_val.id_bd && atleta_val.vinculo_id);
}

// ATLETA
// Carga los mensajes y las notas de su coach desde Supabase al dispositivo del atleta
export async function sincronizar_coaching_atleta(): Promise<boolean>
{
    const usuario_id = await usuario_id_actual(); // Atleta
    const supabase = obtener_supabase(); // Cliente
    const activo_val = useCuenta.getState().correo_activo; // Sesión de la app

    if (!usuario_id || !activo_val || useCuenta.getState().usuarios[activo_val]?.rol !== 'atleta')
    {
        return false;
    }

    const { data: vinculos_val, error: error_vinculos } = await supabase.from('vinculos').select('id, coach_id').eq('atleta_id', usuario_id); // Todos sus vínculos (también los terminados, por su historial de mensajes)

    if (error_vinculos)
    {
        return false;
    }

    const ids_vinculo = vinculos_val.map((vinculo_val) => vinculo_val.id); // Vínculos del atleta
    const coach_de = new Map(vinculos_val.map((vinculo_val) => [vinculo_val.id, vinculo_val.coach_id])); // Vínculo → coach
    const { data: mensajes_val, error: error_mensajes } = ids_vinculo.length
        ? await supabase.from('mensajes').select('id, vinculo_id, autor_id, texto, leido_en, creado_en').in('vinculo_id', ids_vinculo).neq('autor_id', usuario_id).order('creado_en', { ascending: true })
        : { data: [] as FilaMensaje[], error: null }; // Mensajes recibidos
    const { data: notas_val, error: error_notas } = await supabase.from('notas_coach').select('id, coach_id, ejercicio, texto, creado_en').eq('atleta_id', usuario_id).order('creado_en', { ascending: true }); // Indicaciones recibidas

    if (error_mensajes || error_notas)
    {
        return false;
    }

    const nombres_val = await nombres_de(vinculos_val.map((vinculo_val) => vinculo_val.coach_id)); // Nombres de sus coaches

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.mensajes = (mensajes_val ?? []).map((fila_val) => mensaje_desde_bd(fila_val, nombres_val.get(coach_de.get(fila_val.vinculo_id) ?? '') || 'Tu coach'));
        copia_val.datos.notas_coach = (notas_val ?? []).map((fila_val) => nota_desde_bd(fila_val, nombres_val.get(fila_val.coach_id) || 'Tu coach'));
    });

    return true;
}

// Marca como leídos en Supabase los mensajes recibidos (la RLS solo deja cambiar leido_en de los recibidos)
export async function marcar_mensajes_leidos_bd(ids_val: string[]): Promise<boolean>
{
    if (!ids_val.length)
    {
        return true;
    }

    const { error } = await obtener_supabase().from('mensajes').update({ leido_en: new Date().toISOString() }).in('id', ids_val); // Leídos ahora

    return !error;
}

// COACH
// Perfil, sesiones, carreras, mensajes y notas de un atleta vinculado, armado como lo usa el módulo de coach
async function cargar_atleta_vinculado(atleta_id: string, vinculo_id: string, coach_id: string, nombre_coach: string): Promise<UsuarioAtleta | null>
{
    const supabase = obtener_supabase(); // Cliente
    const { data: perfil_val, error: error_perfil } = await supabase
        .from('perfiles')
        .select('nombre, creado_en, perfiles_atleta(nivel, objetivo, estatura_cm, perfiles_disciplinas(disciplina, es_principal), registros_peso(peso_kg, fecha))')
        .eq('id', atleta_id)
        .single<FilaPerfilAtleta>(); // La RLS deja leerlo mientras el vínculo esté activo
    const sesiones_val = await cargar_sesiones_bd(atleta_id); // Sesiones de fuerza
    const carreras_val = await cargar_carreras_bd(atleta_id); // Carreras
    const { data: mensajes_val } = await supabase.from('mensajes').select('id, vinculo_id, autor_id, texto, leido_en, creado_en').eq('vinculo_id', vinculo_id).eq('autor_id', coach_id).order('creado_en', { ascending: true }); // Lo que el coach le escribió
    const { data: notas_val } = await supabase.from('notas_coach').select('id, coach_id, ejercicio, texto, creado_en').eq('atleta_id', atleta_id).eq('coach_id', coach_id).order('creado_en', { ascending: true }); // Notas del coach

    if (error_perfil || !sesiones_val || !carreras_val)
    {
        return null;
    }

    const datos_atleta = perfil_val.perfiles_atleta; // Subtipo atleta
    const principal_val = datos_atleta?.perfiles_disciplinas.find((disciplina_val) => disciplina_val.es_principal); // Disciplina principal
    const pesos_val = (datos_atleta?.registros_peso ?? []).map((registro_val) => ({ fecha: registro_val.fecha, kg: Number(registro_val.peso_kg) })).sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha)); // Pesajes
    const historial_val = [...sesiones_val, ...carreras_val.map(carrera_a_historial)]; // Fuerza y running

    return {
        rol: 'atleta',
        nombre: perfil_val.nombre || 'Atleta',
        correo: atleta_id + dominio_vinculado,
        hash: null,
        foto: null,
        creado: fecha_de(perfil_val.creado_en),
        id_bd: atleta_id,
        vinculo_id,
        disciplina: desde_valor_bd(disciplinas, principal_val?.disciplina, 'Hipertrofia'),
        nivel: desde_valor_bd(niveles, datos_atleta?.nivel, 'Intermedio'),
        objetivo: desde_valor_bd(objetivos, datos_atleta?.objetivo, 'Volumen'),
        rutina: 'plantilla',
        peso: pesos_val.length ? pesos_val[pesos_val.length - 1].kg : 0,
        estatura: Number(datos_atleta?.estatura_cm) || 0,
        datos: {
            historial: historial_val,
            carreras: carreras_val,
            simulacros: [],
            records: calcular_records(historial_val, []),
            videos: [],
            pesos: pesos_val,
            fotos: [],
            mensajes: (mensajes_val ?? []).map((fila_val) => mensaje_desde_bd(fila_val, nombre_coach)),
            ultima_vez: calcular_ultima_vez(historial_val, {}),
            rutinas: [],
            notas_coach: (notas_val ?? []).map((fila_val) => nota_desde_bd(fila_val, nombre_coach)),
            plan_carreras: [],
            metas_carrera: [],
        },
    };
}

// Carga en el dispositivo del coach a sus atletas vinculados (vínculo activo) y quita a los que ya no lo están.
// Los atletas de ejemplo siguen intactos.
export async function sincronizar_atletas_coach(): Promise<boolean>
{
    const coach_id = await usuario_id_actual(); // Coach
    const activo_val = useCuenta.getState().correo_activo; // Sesión de la app
    const coach_val = activo_val ? useCuenta.getState().usuarios[activo_val] : undefined; // Coach en el store

    if (!coach_id || !coach_val || coach_val.rol !== 'coach')
    {
        return false;
    }

    const { data: vinculos_val, error } = await obtener_supabase().from('vinculos').select('id, atleta_id').eq('coach_id', coach_id).eq('estado', 'activa'); // Atletas activos

    if (error)
    {
        return false;
    }

    const atletas_val = (await Promise.all(vinculos_val.map((vinculo_val) => cargar_atleta_vinculado(vinculo_val.atleta_id, vinculo_val.id, coach_id, (coach_val as UsuarioCoach).nombre)))).filter((atleta_val): atleta_val is UsuarioAtleta => atleta_val !== null); // Atletas armados

    useCuenta.setState((estado) =>
    {
        const usuarios_val = Object.fromEntries(Object.entries(estado.usuarios).filter(([correo_val]) => !correo_val.endsWith(dominio_vinculado))); // Sin los vinculados anteriores

        for (const atleta_val of atletas_val)
        {
            usuarios_val[atleta_val.correo] = atleta_val;
        }

        return { usuarios: usuarios_val };
    });

    return true;
}

// Guarda un mensaje del coach a un atleta vinculado; devuelve el mensaje creado o null
export async function enviar_mensaje_bd(vinculo_id: string, texto_val: string): Promise<{ id: string; creado_en: string } | null>
{
    const autor_id = await usuario_id_actual(); // Coach

    if (!autor_id)
    {
        return null;
    }

    const { data, error } = await obtener_supabase().from('mensajes').insert({ vinculo_id, autor_id, texto: texto_val }).select('id, creado_en').single(); // La RLS exige vínculo activo

    return error ? null : data;
}

// Guarda una nota del coach para un atleta vinculado; devuelve la nota creada o null
export async function guardar_nota_bd(vinculo_id: string, atleta_id: string, ejercicio_val: string | null, texto_val: string): Promise<{ id: string; creado_en: string } | null>
{
    const coach_id = await usuario_id_actual(); // Coach

    if (!coach_id)
    {
        return null;
    }

    const { data, error } = await obtener_supabase().from('notas_coach').insert({ vinculo_id, atleta_id, coach_id, ejercicio: ejercicio_val, texto: texto_val }).select('id, creado_en').single(); // La RLS exige vínculo activo

    return error ? null : data;
}

// Borra una nota del coach
export async function eliminar_nota_bd(id_nota: string): Promise<boolean>
{
    const { error } = await obtener_supabase().from('notas_coach').delete().eq('id', id_nota); // Solo las suyas

    return !error;
}
