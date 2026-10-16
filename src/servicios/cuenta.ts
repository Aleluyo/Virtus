'use client';

// IMPORTACIONES
import { useCuenta } from '@/estado/useCuenta'; // Cuentas y sesión
import { useSesionEntrenamiento } from '@/estado/useSesionEntrenamiento'; // Borradores de fuerza
import { atletas_demo } from '@/datos/atletas_demo'; // Clientes de ejemplo
import { crear_datos_atleta } from '@/servicios/datos_demo'; // Datos iniciales
import { hashear_contrasena } from '@/lib/cuenta'; // Hash de contraseña
import { clave_fecha, obtener_hoy, sumar_dias } from '@/lib/fechas'; // Fechas
import type { Disciplina, Especialidad, ModoRutina, Nivel, Objetivo, Usuario, UsuarioAtleta, UsuarioCoach } from '@/tipos/dominio'; // Tipos de dominio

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

// Crea los clientes de ejemplo si aún no existen (ensureDemoAthletes de legacy)
export function asegurar_atletas_demo()
{
    const hoy_val = obtener_hoy(); // Fecha de referencia
    const usuarios_val = useCuenta.getState().usuarios; // Cuentas actuales
    const nuevos_val: Record<string, UsuarioAtleta> = {}; // Atletas que faltan

    // Solo los que no están registrados
    for (const demo_val of atletas_demo)
    {
        if (usuarios_val[demo_val.correo])
        {
            continue;
        }

        const perfil_val = { ...demo_val, hash: null, rol: 'atleta' as const, demo: true, rutina: 'plantilla' as const, foto: null, creado: clave_fecha(sumar_dias(hoy_val, -60)) }; // Perfil del cliente

        nuevos_val[demo_val.correo] = { ...perfil_val, datos: crear_datos_atleta(perfil_val, hoy_val) };
    }

    if (Object.keys(nuevos_val).length)
    {
        useCuenta.setState((estado) => ({ usuarios: { ...estado.usuarios, ...nuevos_val } }));
    }
}

// ¿Existe una cuenta con ese correo?
export function existe_correo(correo_val: string)
{
    return Boolean(useCuenta.getState().usuarios[correo_val]);
}

// Abre la sesión; los coaches reciben sus clientes de ejemplo (startSession de legacy)
function abrir_sesion(usuario_val: Usuario)
{
    useCuenta.setState({ correo_activo: usuario_val.correo });

    if (usuario_val.rol === 'coach')
    {
        asegurar_atletas_demo();
    }
}

// Valida correo y contraseña y abre la sesión; devuelve el usuario o null si no coinciden
export async function iniciar_sesion(correo_val: string, contrasena_val: string): Promise<Usuario | null>
{
    const usuario_val = useCuenta.getState().usuarios[correo_val]; // Cuenta con ese correo

    if (!usuario_val || usuario_val.hash !== await hashear_contrasena(correo_val, contrasena_val))
    {
        return null;
    }

    abrir_sesion(usuario_val);

    return usuario_val;
}

// Crea la cuenta de un atleta con sus datos iniciales y abre la sesión
export async function registrar_atleta(datos_val: DatosRegistroAtleta)
{
    const hoy_val = obtener_hoy(); // Fecha de alta
    const perfil_val = {
        nombre: datos_val.nombre,
        correo: datos_val.correo,
        hash: await hashear_contrasena(datos_val.correo, datos_val.contrasena),
        rol: 'atleta' as const,
        foto: null,
        creado: clave_fecha(hoy_val),
        disciplina: datos_val.disciplina,
        nivel: datos_val.nivel,
        objetivo: datos_val.objetivo,
        rutina: datos_val.rutina,
        peso: datos_val.peso,
        estatura: datos_val.estatura,
    }; // Perfil sin datos
    const atleta_val: UsuarioAtleta = { ...perfil_val, datos: crear_datos_atleta(perfil_val, hoy_val) }; // Atleta completo

    useCuenta.setState((estado) => ({ usuarios: { ...estado.usuarios, [atleta_val.correo]: atleta_val } }));
    abrir_sesion(atleta_val);

    return atleta_val;
}

// Crea la cuenta de un coach y abre la sesión
export async function registrar_coach(datos_val: DatosRegistroCoach)
{
    const coach_val: UsuarioCoach = {
        nombre: datos_val.nombre,
        correo: datos_val.correo,
        hash: await hashear_contrasena(datos_val.correo, datos_val.contrasena),
        rol: 'coach',
        foto: null,
        creado: clave_fecha(obtener_hoy()),
        especialidad: datos_val.especialidad,
    }; // Coach nuevo

    useCuenta.setState((estado) => ({ usuarios: { ...estado.usuarios, [coach_val.correo]: coach_val } }));
    abrir_sesion(coach_val);

    return coach_val;
}

// Cierra la sesión y olvida el borrador temporal
export function cerrar_sesion()
{
    useCuenta.setState({ correo_activo: null });
    useSesionEntrenamiento.setState({ temporal: null, abiertos: null, enfocado: 0 });
}

// Borra la cuenta activa y todos sus datos de este navegador
export function eliminar_cuenta()
{
    const correo_val = useCuenta.getState().correo_activo; // Cuenta a borrar

    if (!correo_val)
    {
        return;
    }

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
}

// Cambia nombre y, si se pide, la contraseña; los cambios extra van en el mutador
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

    let hash_nuevo: string | null = null; // Hash si cambia la contraseña

    // Cambio de contraseña solo si se llenó alguno de los dos campos
    if (contrasena_actual || contrasena_nueva)
    {
        if (usuario_val.hash !== await hashear_contrasena(usuario_val.correo, contrasena_actual))
        {
            return { campo: 'actual', mensaje: 'La contraseña actual no coincide.' };
        }

        if (contrasena_nueva.length < 8)
        {
            return { campo: 'nueva', mensaje: 'La nueva contraseña necesita al menos 8 caracteres.' };
        }

        hash_nuevo = await hashear_contrasena(usuario_val.correo, contrasena_nueva);
    }

    modificar_activo((copia_val) =>
    {
        copia_val.nombre = nombre_val;

        if (hash_nuevo)
        {
            copia_val.hash = hash_nuevo;
        }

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

// Cambia la foto de perfil (recorte cuadrado de 256 px)
export async function actualizar_foto_perfil(archivo_val: File)
{
    const foto_val = await imagen_a_data_url(archivo_val, 'cuadrada', 256, 0.82); // Foto procesada

    modificar_activo((copia_val) =>
    {
        copia_val.foto = foto_val;
    });
}
