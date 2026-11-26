'use client';

// IMPORTACIONES
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { useSesionEntrenamiento } from '@/estado/useSesionEntrenamiento'; // Borradores de fuerza
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { disciplinas, especialidades, niveles, objetivos, splits_virtus } from '@/datos/plantillas_rutina'; // Opciones del perfil y catálogo de splits
import { crear_datos_vacios } from '@/servicios/datos_demo'; // Datos de una cuenta nueva
import { obtener_supabase } from '@/servicios/supabase'; // Cliente de Supabase
import { borrar_archivos_fotos_bd, rutas_carpeta_fotos_bd } from '@/servicios/fotos_repositorio'; // Fotos de avance en Storage
import { olvidar_importado, ya_importado } from '@/servicios/sincronizacion_comun'; // Marcas de datos locales ya subidos
import { a_valor_bd, desde_valor_bd, validar_contrasena, valor_de_opcion } from '@/lib/cuenta'; // Reglas y enums de la cuenta
import { clave_fecha } from '@/lib/fechas'; // Fechas
import { crear_uuid } from '@/lib/numeros'; // Nombre único de la foto de perfil
import type { AuthError, User } from '@supabase/supabase-js'; // Error y usuario de Supabase Auth
import type { ClaveImportado } from '@/servicios/sincronizacion_comun'; // Módulos con importación de datos locales
import type { Enums } from '@/tipos/supabase'; // Enums generados de la base de datos
import type { Disciplina, Especialidad, ModoRutina, Nivel, Objetivo, Rol, Usuario, UsuarioAtleta, UsuarioCoach } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
export interface DatosRegistroBase
{
    nombre: string;
    correo: string;
    contrasena: string;
}

export interface DatosRegistroAtleta extends DatosRegistroBase
{
    disciplina: Disciplina;
    nivel: Nivel;
    objetivo: Objetivo;
    rutina: ModoRutina;
    peso: number;
    estatura: number;
}

export interface DatosRegistroCoach extends DatosRegistroBase
{
    especialidad: Especialidad;
}

export interface ErrorCampo
{
    campo: string;
    mensaje: string;
}

// Resultado de iniciar sesión o crear cuenta
export type ResultadoAcceso =
    | { estado: 'ok'; usuario: Usuario }
    | { estado: 'confirmar_correo' }
    | { estado: 'error'; error: ErrorCampo };

// Datos del onboarding que viajan en user_metadata al registrarse (valores de enum de la BD).
// Se aplican al perfil en cuanto hay sesión: al registrarse o, si se pide confirmar el correo, en el primer login.
interface MetadatosRegistro
{
    nombre?: string;
    rol?: Rol;
    disciplina?: string;
    nivel?: string;
    objetivo?: string;
    rutina?: ModoRutina;
    split?: string; // Split de la plantilla de VIRTUS
    peso?: number;
    estatura?: number;
    especialidad?: string;
}

// Fila de perfiles con sus subtipos, tal como la devuelve el select anidado de cargar_usuario
interface FilaPerfil
{
    nombre: string;
    rol: Rol;
    creado_en: string;
    avatar_ruta: string | null;
    perfiles_atleta: {
        nivel: string | null;
        objetivo: string | null;
        estatura_cm: number | null;
        perfiles_disciplinas: { disciplina: string; es_principal: boolean }[];
        registros_peso: { peso_kg: number; fecha: string }[];
    } | null;
    perfiles_coach: { especialidad: string | null } | null;
}

// VARIABLES
// Mensaje cuando no hay conexión o Supabase no responde
const error_conexion: ErrorCampo = { campo: '', mensaje: 'No se pudo conectar. Revisa tu conexión e intenta de nuevo.' };

// Bucket público de fotos de perfil: <user_id>/<uuid>.jpg
const bucket_avatares = 'avatares';

// FUNCIONES
// ¿Ya cargó el store desde localStorage?
export function useCuentaHidratada()
{
    return useCuenta((estado) => estado.hidratado);
}

// Usuario con sesión abierta, o null
export function useUsuarioActivo(): Usuario | null
{
    return useCuenta((estado) => (estado.correo_activo ? estado.usuarios[estado.correo_activo] ?? null : null));
}

// Atleta con sesión abierta, o null si no hay o es coach
export function useAtletaActivo(): UsuarioAtleta | null
{
    const usuario_val = useUsuarioActivo(); // Usuario activo

    return usuario_val?.rol === 'atleta' ? usuario_val : null;
}

// Coach con sesión abierta, o null
export function useCoachActivo(): UsuarioCoach | null
{
    const usuario_val = useUsuarioActivo(); // Usuario activo

    return usuario_val?.rol === 'coach' ? usuario_val : null;
}

// Todas las cuentas registradas (para la vista del coach)
export function useUsuarios()
{
    return useCuenta((estado) => estado.usuarios);
}

// Aplica un cambio a una copia del usuario y la guarda (persist() de legacy)
export function modificar_usuario<T extends Usuario>(correo_val: string, mutador_val: (usuario_val: T) => void)
{
    useCuenta.setState((estado) =>
    {
        const original_val = estado.usuarios[correo_val]; // Usuario a modificar

        if (!original_val)
        {
            return estado;
        }

        const copia_val = structuredClone(original_val) as T; // Copia editable

        mutador_val(copia_val);

        return { usuarios: { ...estado.usuarios, [correo_val]: copia_val } };
    });
}

// Modifica al usuario con sesión abierta
export function modificar_activo<T extends Usuario>(mutador_val: (usuario_val: T) => void)
{
    const correo_val = useCuenta.getState().correo_activo; // Sesión actual

    if (correo_val)
    {
        modificar_usuario<T>(correo_val, mutador_val);
    }
}

// Traduce un error de Supabase Auth a un mensaje en español y al campo que hay que marcar
function traducir_error_auth(error_val: AuthError): ErrorCampo
{
    switch (error_val.code)
    {
        case 'invalid_credentials':
            return { campo: 'credenciales', mensaje: 'El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo.' };
        case 'email_not_confirmed':
            return { campo: '', mensaje: 'Confirma tu correo con el enlace que te enviamos y vuelve a intentar.' };
        case 'user_already_exists':
        case 'email_exists':
            return { campo: 'correo', mensaje: 'Ya existe una cuenta con ese correo.' };
        case 'email_address_invalid':
            return { campo: 'correo', mensaje: 'Ese correo no se puede usar. Prueba con otro.' };
        case 'weak_password':
            return { campo: 'contrasena', mensaje: 'La contraseña no cumple los requisitos de seguridad.' };
        case 'over_email_send_rate_limit':
        case 'over_request_rate_limit':
            return { campo: '', mensaje: 'Demasiados intentos. Espera unos minutos y vuelve a intentar.' };
        default:
            return { campo: '', mensaje: 'No se pudo completar. Intenta de nuevo.' };
    }
}

// Primera vez con sesión: guarda el onboarding del registro. El rol y el subtipo ya los creó la BD al registrarse.
export async function completar_perfil(usuario_auth: User)
{
    const supabase = obtener_supabase(); // Cliente
    const { data: perfil_val, error: error_perfil } = await supabase.from('perfiles').select('rol, onboarding_completado').eq('id', usuario_auth.id).single(); // Rol y estado del onboarding

    if (error_perfil)
    {
        throw error_perfil;
    }

    // El onboarding se aplicó antes
    if (perfil_val.onboarding_completado)
    {
        return;
    }

    const meta_val = usuario_auth.user_metadata as MetadatosRegistro; // Datos del registro (los escribe el cliente)

    // Coach: solo su especialidad, si es una de la app
    if (perfil_val.rol === 'coach')
    {
        const especialidad_val = valor_de_opcion<Enums<'especialidad'>>(especialidades, meta_val.especialidad); // Especialidad válida o null

        if (especialidad_val)
        {
            const { error: error_coach } = await supabase.from('perfiles_coach').update({ especialidad: especialidad_val }).eq('id', usuario_auth.id);

            if (error_coach)
            {
                throw error_coach;
            }
        }
    }
    else
    {
        // Atleta: perfil, disciplina principal y primer pesaje. Solo valores válidos, y con upsert para que un reintento no choque.
        const nivel_val = valor_de_opcion<Enums<'nivel'>>(niveles, meta_val.nivel); // Nivel válido o null
        const objetivo_val = valor_de_opcion<Enums<'objetivo'>>(objetivos, meta_val.objetivo); // Objetivo válido o null
        const disciplina_val = valor_de_opcion<Enums<'disciplina'>>(disciplinas, meta_val.disciplina); // Disciplina válida o null
        const peso_val = Number(meta_val.peso); // Peso del registro
        const estatura_val = Number(meta_val.estatura); // Estatura del registro
        const peso_valido = peso_val > 0 && peso_val < 500; // Mismo rango que el check de registros_peso
        const estatura_valida = estatura_val >= 50 && estatura_val <= 260; // Mismo rango que el check de perfiles_atleta
        const perfil_atleta = { ...(nivel_val ? { nivel: nivel_val } : {}), ...(objetivo_val ? { objetivo: objetivo_val } : {}), ...(estatura_valida ? { estatura_cm: estatura_val } : {}) }; // Solo los campos válidos
        const { data: principal_val, error: error_principal } = await supabase.from('perfiles_disciplinas').select('id').eq('atleta_id', usuario_auth.id).eq('es_principal', true).maybeSingle(); // ¿Ya tiene disciplina principal?

        if (error_principal)
        {
            throw error_principal;
        }

        // ignoreDuplicates: un reintento no pisa lo que ya quedó guardado
        const resultados_val = await Promise.all([
            Object.keys(perfil_atleta).length ? supabase.from('perfiles_atleta').update(perfil_atleta).eq('id', usuario_auth.id) : { error: null },
            disciplina_val && !principal_val ? supabase.from('perfiles_disciplinas').upsert({ atleta_id: usuario_auth.id, disciplina: disciplina_val, es_principal: true }, { onConflict: 'atleta_id,disciplina', ignoreDuplicates: true }) : { error: null },
            peso_valido ? supabase.from('registros_peso').upsert({ atleta_id: usuario_auth.id, peso_kg: peso_val }, { onConflict: 'atleta_id,fecha', ignoreDuplicates: true }) : { error: null },
        ]); // Las tres escrituras en paralelo
        const error_atleta = resultados_val.find((resultado_val) => resultado_val.error)?.error; // Primer error, si hubo

        if (error_atleta)
        {
            throw error_atleta;
        }
    }

    // Se marca al final: si una escritura falla, el onboarding se reintenta en el próximo inicio de sesión
    const { error: error_onboarding } = await supabase.from('perfiles').update({ onboarding_completado: true }).eq('id', usuario_auth.id);

    if (error_onboarding)
    {
        throw error_onboarding;
    }
}

// URL pública de una foto de perfil guardada en Storage
function url_avatar(ruta_val: string)
{
    return obtener_supabase().storage.from(bucket_avatares).getPublicUrl(ruta_val).data.publicUrl;
}

// Borra las fotos de perfil del usuario menos la que se conserva (best-effort: un archivo huérfano no rompe nada)
async function borrar_avatares(usuario_id: string, conservar_val?: string)
{
    const almacen_val = obtener_supabase().storage.from(bucket_avatares); // Bucket de avatares
    const { data } = await almacen_val.list(usuario_id); // Archivos de su carpeta
    const rutas_val = (data ?? []).map((archivo_val) => `${usuario_id}/${archivo_val.name}`).filter((ruta_val) => ruta_val !== conservar_val); // Las que sobran

    if (rutas_val.length > 0)
    {
        await almacen_val.remove(rutas_val);
    }
}

// Sube la foto de perfil (data URL JPEG), guarda su ruta en perfiles y borra la anterior.
// Devuelve la URL pública, o null si falló (la foto anterior sigue intacta).
async function subir_avatar(usuario_id: string, data_url: string): Promise<string | null>
{
    const supabase = obtener_supabase(); // Cliente
    const ruta_val = `${usuario_id}/${crear_uuid()}.jpg`; // Nombre nuevo: la URL cambia y el navegador no muestra la foto vieja en caché
    const imagen_val = await (await fetch(data_url)).blob(); // El data URL ya viene recortado a 256 px
    const { error: error_subida } = await supabase.storage.from(bucket_avatares).upload(ruta_val, imagen_val, { contentType: 'image/jpeg', upsert: false });

    if (error_subida)
    {
        return null;
    }

    const { error: error_perfil } = await supabase.from('perfiles').update({ avatar_ruta: ruta_val }).eq('id', usuario_id); // Solo su perfil (RLS)

    if (error_perfil)
    {
        await supabase.storage.from(bucket_avatares).remove([ruta_val]);

        return null;
    }

    await borrar_avatares(usuario_id, ruta_val);

    return url_avatar(ruta_val);
}

// Lee el perfil de Supabase y lo convierte al usuario que usa la app
async function cargar_usuario(usuario_auth: User): Promise<Usuario>
{
    const { data: fila_val, error: error_val } = await obtener_supabase()
        .from('perfiles')
        .select('nombre, rol, creado_en, avatar_ruta, perfiles_atleta(nivel, objetivo, estatura_cm, perfiles_disciplinas(disciplina, es_principal), registros_peso(peso_kg, fecha)), perfiles_coach(especialidad)')
        .eq('id', usuario_auth.id)
        .single<FilaPerfil>(); // Perfil con sus subtipos

    if (error_val)
    {
        throw error_val;
    }

    const meta_val = usuario_auth.user_metadata as MetadatosRegistro; // Datos que no viven en tablas (modo de rutina)
    const base_val = { id: usuario_auth.id, nombre: fila_val.nombre, correo: usuario_auth.email ?? '', hash: null, foto: fila_val.avatar_ruta ? url_avatar(fila_val.avatar_ruta) : null, creado: clave_fecha(new Date(fila_val.creado_en)) }; // Campos comunes

    // Coach
    if (fila_val.rol === 'coach')
    {
        return { ...base_val, rol: 'coach', especialidad: desde_valor_bd(especialidades, fila_val.perfiles_coach?.especialidad, 'Fuerza') };
    }

    const atleta_val = fila_val.perfiles_atleta; // Datos del atleta
    const principal_val = atleta_val?.perfiles_disciplinas.find((disciplina_val) => disciplina_val.es_principal); // Disciplina principal
    const ultimo_peso = atleta_val?.registros_peso.toSorted((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha))[0]; // Peso más reciente
    const perfil_val = {
        ...base_val,
        rol: 'atleta' as const,
        disciplina: desde_valor_bd<Disciplina>(disciplinas, principal_val?.disciplina, 'Hipertrofia'),
        nivel: desde_valor_bd<Nivel>(niveles, atleta_val?.nivel, 'Intermedio'),
        objetivo: desde_valor_bd<Objetivo>(objetivos, atleta_val?.objetivo, 'Volumen'),
        rutina: meta_val.rutina === 'propia' ? 'propia' as const : 'plantilla' as const,
        split: splits_virtus.some((split_val) => split_val.id === meta_val.split) ? meta_val.split : undefined, // Sin elegir: no hay predeterminado
        peso: ultimo_peso?.peso_kg ?? 0,
        estatura: atleta_val?.estatura_cm ?? 0,
    }; // Perfil sin datos

    const pesos_val = (atleta_val?.registros_peso ?? []).map((registro_val) => ({ fecha: registro_val.fecha, kg: registro_val.peso_kg })); // Pesajes guardados en Supabase

    // El historial empieza vacío: lo llenan después las sincronizaciones de cada módulo desde Supabase (GuardiaSesion)
    return { ...perfil_val, datos: crear_datos_vacios(perfil_val, pesos_val) };
}

// Abre la sesión; los datos del coach y de sus atletas llegan después desde Supabase (startSession de legacy)
function abrir_sesion(usuario_val: Usuario)
{
    useCuenta.setState({ correo_activo: usuario_val.correo });
}

// Perfil de Supabase sobre la copia del navegador: disciplina, nivel, objetivo, modo de plan, medidas, nombre y foto mandan
// desde la nube (una copia vieja, por ejemplo de una cuenta anterior con el mismo correo, mostraría otro módulo);
// del navegador se conservan los datos de entrenamiento y la foto solo si la nube aún no tiene una.
function combinar_perfil(local_val: Usuario | undefined, remoto_val: Usuario): Usuario
{
    if (!local_val || local_val.rol !== remoto_val.rol)
    {
        return remoto_val;
    }

    const base_val = { ...local_val, ...remoto_val, hash: null, foto: remoto_val.foto ?? local_val.foto }; // Perfil remoto; la foto local solo si la nube no tiene

    // Los pesajes vienen de registros_peso; el resto de los datos de entrenamiento los sincroniza cada módulo
    return remoto_val.rol === 'atleta' ? { ...base_val, datos: { ...(local_val as UsuarioAtleta).datos, pesos: remoto_val.datos.pesos } } as UsuarioAtleta : base_val as Usuario;
}

// Con la sesión de Supabase ya abierta: completa el perfil, lo guarda en el navegador y abre la sesión de la app.
// Si este navegador ya tenía al usuario, conserva sus datos y solo actualiza el perfil.
async function entrar_con_sesion(usuario_auth: User): Promise<Usuario>
{
    // Si no se pudo guardar el registro, se entra igual con los datos por defecto y se reintenta en el próximo inicio de sesión
    try
    {
        await completar_perfil(usuario_auth);
    }
    catch
    {
        notificar('No pudimos guardar los datos de tu registro. Lo intentaremos de nuevo la próxima vez que entres.', 'aviso');
    }

    const remoto_val = await cargar_usuario(usuario_auth); // Perfil de Supabase
    // Nombre, id, modo de plan (plantilla o personalizado), disciplina, nivel y medidas mandan desde Supabase:
    // una copia vieja del navegador (por ejemplo, de una cuenta anterior con el mismo correo) no debe imponerlos
    let usuario_val = combinar_perfil(useCuenta.getState().usuarios[remoto_val.correo], remoto_val); // Perfil de la nube con los datos del navegador

    // Foto elegida cuando solo se guardaba en el navegador: se sube una vez para no perderla al cerrar sesión
    if (!remoto_val.foto && usuario_val.foto?.startsWith('data:'))
    {
        usuario_val = { ...usuario_val, foto: await subir_avatar(usuario_auth.id, usuario_val.foto).catch(() => null) ?? usuario_val.foto };
    }

    useCuenta.setState((estado) => ({ usuarios: { ...estado.usuarios, [usuario_val.correo]: usuario_val } }));
    abrir_sesion(usuario_val);

    return usuario_val;
}

// Valida correo y contraseña con Supabase Auth y abre la sesión
export async function iniciar_sesion(correo_val: string, contrasena_val: string): Promise<ResultadoAcceso>
{
    try
    {
        const { data: datos_val, error: error_val } = await obtener_supabase().auth.signInWithPassword({ email: correo_val, password: contrasena_val }); // Sesión nueva

        if (error_val)
        {
            return { estado: 'error', error: traducir_error_auth(error_val) };
        }

        return { estado: 'ok', usuario: await entrar_con_sesion(datos_val.user) };
    }
    catch
    {
        return { estado: 'error', error: error_conexion };
    }
}

// Crea la cuenta en Supabase Auth con el onboarding en user_metadata.
// Sin confirmación de correo hay sesión inmediata y se entra; con confirmación se pide revisar el correo.
async function crear_cuenta(datos_val: DatosRegistroBase, meta_val: MetadatosRegistro): Promise<ResultadoAcceso>
{
    try
    {
        const { data: alta_val, error: error_val } = await obtener_supabase().auth.signUp({ email: datos_val.correo, password: datos_val.contrasena, options: { data: meta_val } }); // Alta

        if (error_val)
        {
            return { estado: 'error', error: traducir_error_auth(error_val) };
        }

        // Con confirmación activa, un correo ya registrado regresa un usuario sin identidades en lugar de un error
        if (alta_val.user?.identities?.length === 0)
        {
            return { estado: 'error', error: { campo: 'correo', mensaje: 'Ya existe una cuenta con ese correo.' } };
        }

        if (!alta_val.session || !alta_val.user)
        {
            return { estado: 'confirmar_correo' };
        }

        return { estado: 'ok', usuario: await entrar_con_sesion(alta_val.user) };
    }
    catch
    {
        return { estado: 'error', error: error_conexion };
    }
}

// Crea la cuenta de un atleta; el trigger de la BD crea su perfil
export function registrar_atleta(datos_val: DatosRegistroAtleta)
{
    return crear_cuenta(datos_val, {
        nombre: datos_val.nombre,
        rol: 'atleta',
        disciplina: a_valor_bd(datos_val.disciplina),
        nivel: a_valor_bd(datos_val.nivel),
        objetivo: a_valor_bd(datos_val.objetivo),
        rutina: datos_val.rutina,
        peso: datos_val.peso,
        estatura: datos_val.estatura,
    });
}

// Crea la cuenta de un coach; el trigger de la BD crea su perfil
export function registrar_coach(datos_val: DatosRegistroCoach)
{
    return crear_cuenta(datos_val, { nombre: datos_val.nombre, rol: 'coach', especialidad: a_valor_bd(datos_val.especialidad) });
}

// ¿La sesión de Supabase sigue abierta y es del usuario activo? (token vencido, cerrado en otra pestaña, etc.)
export async function verificar_sesion()
{
    try
    {
        const { data: datos_val } = await obtener_supabase().auth.getSession(); // Sesión guardada
        const usuario_auth = datos_val.session?.user; // Usuario de Supabase

        if (!usuario_auth || usuario_auth.email !== useCuenta.getState().correo_activo)
        {
            return false;
        }

        // Al recargar también se refresca el perfil desde Supabase (disciplina, modo de plan…); si la lectura falla
        // se sigue con la copia del navegador en lugar de cerrar la sesión
        try
        {
            const remoto_val = await cargar_usuario(usuario_auth); // Perfil de la nube

            useCuenta.setState((estado) => ({ usuarios: { ...estado.usuarios, [remoto_val.correo]: combinar_perfil(estado.usuarios[remoto_val.correo], remoto_val) } }));
        }
        catch
        {
            // Sin conexión: se usa la copia local
        }

        return true;
    }
    catch
    {
        return false;
    }
}

// ¿Tiene algo que solo existe en este navegador? (sesiones o fotos sin subir, datos de antes de Supabase sin importar)
// Las copias que el coach bajó de sus atletas nunca tienen pendientes: salen de la nube.
function tiene_pendientes(usuario_val: Usuario)
{
    if (usuario_val.foto?.startsWith('data:'))
    {
        return true;
    }

    if (usuario_val.rol !== 'atleta' || usuario_val.cargado_coach)
    {
        return false;
    }

    const datos_val = usuario_val.datos; // Datos del atleta
    const sin_importar = (clave_val: ClaveImportado, hay_datos: boolean) => hay_datos && !ya_importado(clave_val, usuario_val.correo); // Datos locales que su módulo aún no subió

    return datos_val.historial.some((sesion_val) => sesion_val.pendiente_nube)
        || datos_val.fotos.some((foto_val) => !foto_val.ruta && Boolean(foto_val.src?.startsWith('data:')))
        || sin_importar('virtus.fuerza.importado', datos_val.historial.length > 0 || datos_val.rutinas.length > 0)
        || sin_importar('virtus.running.importado', datos_val.carreras.length > 0 || datos_val.plan_carreras.length > 0)
        || sin_importar('virtus.hyrox.importado', datos_val.simulacros.length > 0);
}

// Cierra la sesión en la app y en Supabase, y olvida el borrador temporal.
// Los datos viven en Supabase: la copia del navegador se borra para que otra persona en este equipo no la vea,
// salvo las cuentas con algo pendiente de subir, que se conservan hasta que vuelvan a entrar.
export async function cerrar_sesion()
{
    useCuenta.setState((estado) => ({
        correo_activo: null,
        usuarios: Object.fromEntries(Object.entries(estado.usuarios).filter(([, usuario_val]) => tiene_pendientes(usuario_val))),
    }));
    useSesionEntrenamiento.setState({ temporal: null, abiertos: null, enfocado: 0 });

    try
    {
        await obtener_supabase().auth.signOut();
    }
    catch
    {
        // Sin conexión la sesión local ya quedó cerrada; el token de Supabase vence solo
    }
}

// Elimina la cuenta en Supabase (con todos sus datos, por la cascada de la BD) y lo guardado en este navegador.
// Pide la contraseña para confirmar que es el dueño quien lo hace. Devuelve el error o null.
export async function eliminar_cuenta(contrasena_val: string): Promise<ErrorCampo | null>
{
    const correo_val = useCuenta.getState().correo_activo; // Cuenta a borrar
    const supabase = obtener_supabase(); // Cliente

    if (!correo_val)
    {
        return { campo: '', mensaje: 'No hay una sesión abierta.' };
    }

    if (!contrasena_val)
    {
        return { campo: 'confirmar', mensaje: 'Escribe tu contraseña para confirmar.' };
    }

    try
    {
        // Confirma que es el dueño
        const { data: datos_clave, error: error_clave } = await supabase.auth.signInWithPassword({ email: correo_val, password: contrasena_val });

        if (error_clave)
        {
            return { campo: 'confirmar', mensaje: 'La contraseña no es correcta.' };
        }

        // La cascada borra las filas, pero no los archivos de Storage: fotos de avance y de perfil se quitan antes (best-effort)
        if (datos_clave?.user?.id)
        {
            await borrar_archivos_fotos_bd(await rutas_carpeta_fotos_bd(datos_clave.user.id));
            await borrar_avatares(datos_clave.user.id);
        }

        // Borra el usuario de Supabase Auth; la cascada borra perfil y datos
        const { error: error_borrar } = await supabase.rpc('eliminar_mi_cuenta');

        if (error_borrar)
        {
            return { campo: '', mensaje: 'No se pudo eliminar la cuenta. Inténtalo de nuevo más tarde.' };
        }
    }
    catch
    {
        return { campo: '', mensaje: error_conexion.mensaje };
    }

    // Olvida lo guardado en este navegador
    useCuenta.setState((estado) =>
    {
        const usuarios_val = { ...estado.usuarios }; // Copia sin la cuenta

        delete usuarios_val[correo_val];

        return { usuarios: usuarios_val, correo_activo: null };
    });
    useSesionEntrenamiento.setState((estado) =>
    {
        const borradores_val = { ...estado.borradores }; // Copia sin su borrador

        delete borradores_val[correo_val];

        return { borradores: borradores_val, temporal: null, abiertos: null, enfocado: 0 };
    });

    olvidar_importado(correo_val); // Si alguien vuelve a registrarse con ese correo, empieza de cero

    await supabase.auth.signOut().catch(() => null); // El usuario ya no existe; solo limpia la sesión local

    return null;
}

// Guarda en Supabase la disciplina principal, el nivel y el objetivo que el atleta cambia en Perfil.
// Sin esto, al volver a entrar se cargaban los del registro (completar_perfil los lee de estas tablas).
export async function guardar_perfil_entrenamiento(disciplina_val: Disciplina, nivel_val: Nivel, objetivo_val: Objetivo): Promise<boolean>
{
    const supabase = obtener_supabase(); // Cliente
    const { data, error } = await supabase.auth.getUser(); // Dueño de las filas

    if (error || !data.user)
    {
        return false;
    }

    const atleta_id = data.user.id; // Id del atleta
    const { error: error_perfil } = await supabase.from('perfiles_atleta').update({ nivel: a_valor_bd(nivel_val) as Enums<'nivel'>, objetivo: a_valor_bd(objetivo_val) as Enums<'objetivo'> }).eq('id', atleta_id); // Nivel y objetivo

    if (error_perfil)
    {
        return false;
    }

    // Una sola disciplina principal: se reemplaza la anterior
    const { error: error_borrar } = await supabase.from('perfiles_disciplinas').delete().eq('atleta_id', atleta_id);

    if (error_borrar)
    {
        return false;
    }

    const { error: error_disciplina } = await supabase.from('perfiles_disciplinas').insert({ atleta_id, disciplina: a_valor_bd(disciplina_val) as Enums<'disciplina'>, es_principal: true }); // Disciplina principal

    if (error_disciplina)
    {
        return false;
    }

    // El atleta ya eligió su perfil: un onboarding pendiente no debe pisarlo al volver a entrar
    const { error: error_onboarding } = await supabase.from('perfiles').update({ onboarding_completado: true }).eq('id', atleta_id);

    return !error_onboarding;
}

// Guarda si el atleta usa la plantilla de VIRTUS o personaliza su plan. Vive en los metadatos de Supabase Auth
// (completar_perfil lo lee al entrar), así que primero se escribe allí y luego en el dispositivo.
export async function guardar_modo_rutina(modo_val: ModoRutina): Promise<boolean>
{
    const { error } = await obtener_supabase().auth.updateUser({ data: { rutina: modo_val } }); // Metadatos de la cuenta

    if (error)
    {
        return false;
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.rutina = modo_val;
    });

    return true;
}

// Elige un split del catálogo de VIRTUS y activa la plantilla. Igual que el modo, vive en los metadatos de
// Supabase Auth: se conserva al cerrar la app y al entrar desde otro dispositivo.
export async function guardar_split_virtus(id_val: string): Promise<boolean>
{
    const { error } = await obtener_supabase().auth.updateUser({ data: { rutina: 'plantilla', split: id_val } }); // Metadatos de la cuenta

    if (error)
    {
        return false;
    }

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.rutina = 'plantilla';
        copia_val.split = id_val;
    });

    return true;
}

// Cambia nombre y, si se pide, la contraseña (en Supabase); los cambios extra van en el mutador
export async function guardar_ajustes_cuenta(nombre_val: string, contrasena_actual: string, contrasena_nueva: string, mutador_extra?: (usuario_val: Usuario) => void): Promise<ErrorCampo | null>
{
    const usuario_val = useCuenta.getState().usuarios[useCuenta.getState().correo_activo ?? '']; // Usuario activo

    if (!usuario_val)
    {
        return null;
    }

    if (nombre_val.length < 2)
    {
        return { campo: 'nombre', mensaje: 'Escribe tu nombre.' };
    }

    try
    {
        const supabase = obtener_supabase(); // Cliente

        // Cambio de contraseña solo si se llenó alguno de los dos campos
        if (contrasena_actual || contrasena_nueva)
        {
            const error_regla = validar_contrasena(contrasena_nueva); // Reglas de la nueva

            if (error_regla)
            {
                return { campo: 'nueva', mensaje: error_regla.replace('La contraseña', 'La nueva contraseña') };
            }

            const { error: error_actual } = await supabase.auth.signInWithPassword({ email: usuario_val.correo, password: contrasena_actual }); // Comprueba la actual

            if (error_actual)
            {
                return { campo: 'actual', mensaje: 'La contraseña actual no coincide.' };
            }

            const { error: error_nueva } = await supabase.auth.updateUser({ password: contrasena_nueva }); // Guarda la nueva

            if (error_nueva)
            {
                return { campo: 'nueva', mensaje: traducir_error_auth(error_nueva).mensaje };
            }
        }

        const { data: datos_val } = await supabase.auth.getUser(); // Id del usuario en Supabase

        // Sin usuario el update no encontraría filas y tampoco daría error: el nombre no se guardaría
        if (!datos_val.user)
        {
            return { campo: '', mensaje: 'Tu sesión venció. Vuelve a iniciar sesión.' };
        }

        const { error: error_nombre } = await supabase.from('perfiles').update({ nombre: nombre_val }).eq('id', datos_val.user.id); // Nombre en la BD

        if (error_nombre)
        {
            return { campo: '', mensaje: 'No se pudo guardar. Intenta de nuevo.' };
        }
    }
    catch
    {
        return error_conexion;
    }

    modificar_activo((copia_val) =>
    {
        copia_val.nombre = nombre_val;
        mutador_extra?.(copia_val);
    });

    return null;
}

// Lee una imagen, la recorta al centro y la reduce a un data URL JPEG
export function imagen_a_data_url(archivo_val: File, modo_val: 'cuadrada' | 'ancho', tamano_val: number, calidad_val: number): Promise<string>
{
    return new Promise((resolver_val, rechazar_val) =>
    {
        const imagen_val = new Image(); // Imagen a procesar
        const url_val = URL.createObjectURL(archivo_val); // URL temporal del archivo

        imagen_val.onload = () =>
        {
            const lienzo_val = document.createElement('canvas'); // Canvas de salida
            const contexto_val = lienzo_val.getContext('2d'); // Contexto 2D

            // Foto de perfil: recorte cuadrado al centro
            if (modo_val === 'cuadrada')
            {
                const lado_val = Math.min(imagen_val.width, imagen_val.height); // Lado del recorte

                lienzo_val.width = tamano_val;
                lienzo_val.height = tamano_val;
                contexto_val?.drawImage(imagen_val, (imagen_val.width - lado_val) / 2, (imagen_val.height - lado_val) / 2, lado_val, lado_val, 0, 0, tamano_val, tamano_val);
            }
            else
            {
                const ancho_val = Math.min(tamano_val, imagen_val.width); // Ancho máximo

                lienzo_val.width = ancho_val;
                lienzo_val.height = Math.round(imagen_val.height * ancho_val / imagen_val.width);
                contexto_val?.drawImage(imagen_val, 0, 0, lienzo_val.width, lienzo_val.height);
            }

            URL.revokeObjectURL(url_val);
            resolver_val(lienzo_val.toDataURL('image/jpeg', calidad_val));
        };
        imagen_val.onerror = () =>
        {
            URL.revokeObjectURL(url_val);
            rechazar_val(new Error('imagen ilegible'));
        };
        imagen_val.src = url_val;
    });
}

// Cambia la foto de perfil (recorte cuadrado de 256 px) y la guarda en Supabase.
// Lanza si la imagen no se puede leer; devuelve false si no se pudo subir (la foto anterior se queda).
export async function actualizar_foto_perfil(archivo_val: File): Promise<boolean>
{
    const foto_val = await imagen_a_data_url(archivo_val, 'cuadrada', 256, 0.82); // Foto procesada
    const { usuarios, correo_activo } = useCuenta.getState(); // Cuenta con sesión
    const usuario_id = correo_activo ? usuarios[correo_activo]?.id : undefined; // Dueño de la foto
    const url_val = usuario_id ? await subir_avatar(usuario_id, foto_val).catch(() => null) : null; // URL pública

    if (!url_val)
    {
        return false;
    }

    modificar_activo((copia_val) =>
    {
        copia_val.foto = url_val;
    });

    return true;
}
