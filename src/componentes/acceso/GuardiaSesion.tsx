'use client';

// IMPORTACIONES
import { useEffect, useRef, useState } from 'react'; // Redirecciones, sincronía entre pestañas y sesión verificada
import { useRouter } from 'next/navigation'; // Navegación del cliente
import { useCuenta } from '@/estado/useCuenta'; // Store de cuentas
import { cerrar_sesion, useCuentaHidratada, useUsuarioActivo, verificar_sesion } from '@/servicios/cuenta'; // Sesión activa
import { sincronizar_running } from '@/servicios/running_sincronizacion'; // Carga de Running desde Supabase
import { sincronizar_hyrox } from '@/servicios/hyrox_sincronizacion'; // Carga de simulacros HYROX desde Supabase
import { sincronizar_fuerza } from '@/servicios/entrenamiento_sincronizacion'; // Carga de fuerza (sesiones, splits y plan) desde Supabase
import { sincronizar_coach } from '@/servicios/coach_sincronizacion'; // Carga de atletas vinculados desde Supabase
import { sincronizar_revisiones } from '@/servicios/revisiones_sincronizacion'; // Carga de videos revisados desde Supabase
import { sincronizar_avance } from '@/servicios/avance'; // Carga de fotos de avance desde Supabase
import { inicio_rol } from '@/lib/cuenta'; // Área de inicio de cada rol (la misma que usa proxy)
import type { Rol } from '@/tipos/dominio'; // Roles

// TIPOS
interface PropsGuardiaSesion
{
    rol: Rol;
    children: React.ReactNode;
}

// COMPONENTE PRINCIPAL
// Sin sesión manda a /acceso; con otro rol manda a su área. Mientras carga localStorage y se confirma
// la sesión de Supabase no muestra nada.
// Solo es UX: proxy ya redirige en el servidor según el rol del JWT y la RLS protege los datos en Supabase.
export default function GuardiaSesion({ rol, children }: PropsGuardiaSesion)
{
    const router = useRouter(); // Navegación
    const hidratado_val = useCuentaHidratada(); // Store cargado
    const usuario_val = useUsuarioActivo(); // Sesión actual
    const [verificada_val, set_verificada_val] = useState(false); // Supabase confirmó la sesión
    const permitido_val = hidratado_val && verificada_val && usuario_val?.rol === rol; // Puede ver esta área
    const correo_activo = usuario_val?.correo; // Cambia solo al entrar o salir
    const hubo_sesion = useRef(false); // Hubo usuario en esta visita: si desaparece, salió (cerrar sesión, borrar cuenta o sesión vencida)

    // Redirige cuando ya se sabe quién es. Es la única que manda a /acceso: si además lo hiciera quien cierra la sesión,
    // las dos navegaciones compiten y Safari corta una ("Failed to fetch RSC payload")
    useEffect(() =>
    {
        if (!hidratado_val)
        {
            return;
        }

        // Sin la cuenta en este navegador también se cierra la de Supabase: con su cookie, proxy devolvería /acceso al área y se haría un ciclo
        if (!usuario_val)
        {
            // ?siguiente= solo si llegó sin sesión a una página privada; quien sale a propósito vuelve al acceso limpio
            const destino_val = hubo_sesion.current ? '/acceso' : '/acceso?siguiente=' + encodeURIComponent(window.location.pathname + window.location.search); // Página de acceso

            cerrar_sesion().then(() => router.replace(destino_val));

            return;
        }

        hubo_sesion.current = true;

        if (usuario_val.rol !== rol)
        {
            router.replace(inicio_rol[usuario_val.rol]);
        }
    }, [hidratado_val, usuario_val, rol, router]);

    // La sesión local solo vale si Supabase también la tiene abierta (token vencido o cuenta anterior a Supabase)
    useEffect(() =>
    {
        if (!hidratado_val || !correo_activo)
        {
            return;
        }

        let vigente_val = true; // Evita actuar si el componente ya se desmontó

        verificar_sesion().then(async (valida_val) =>
        {
            if (!vigente_val)
            {
                return;
            }

            if (valida_val)
            {
                set_verificada_val(true);
                await Promise.all([sincronizar_running(), sincronizar_hyrox(), sincronizar_fuerza(), sincronizar_coach(), sincronizar_revisiones(), sincronizar_avance()]);

                return;
            }

            await cerrar_sesion(); // Al quedar sin usuario, el efecto de arriba manda a /acceso
        });

        return () =>
        {
            vigente_val = false;
        };
    }, [hidratado_val, correo_activo, router]);

    // Si otra pestaña cambia los datos, se vuelven a leer (evento storage de legacy)
    useEffect(() =>
    {
        // Relee solo la clave de cuentas
        function manejar_almacenamiento(evento_val: StorageEvent)
        {
            if (evento_val.key === 'virtus.cuentas')
            {
                useCuenta.persist.rehydrate();
            }
        }

        window.addEventListener('storage', manejar_almacenamiento);

        return () => window.removeEventListener('storage', manejar_almacenamiento);
    }, []);

    return permitido_val ? children : null;
}
