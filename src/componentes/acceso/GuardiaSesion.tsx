'use client';

// IMPORTACIONES
import { useEffect } from 'react'; // Redirecciones y sincronía entre pestañas
import { useRouter } from 'next/navigation'; // Navegación del cliente
import { useCuenta } from '@/estado/useCuenta'; // Store de cuentas
import { asegurar_atletas_demo, useCuentaHidratada, useUsuarioActivo } from '@/servicios/cuenta'; // Sesión activa
import type { Rol } from '@/tipos/dominio'; // Roles

// TIPOS
interface PropsGuardiaSesion
{
    rol: Rol;
    children: React.ReactNode;
}

// VARIABLES
// Área de inicio de cada rol
const inicio_rol: Record<Rol, string> = {
    atleta: '/atleta/hoy',
    coach: '/coach/bandeja',
};

// COMPONENTE PRINCIPAL
// Sin sesión manda a /acceso; con otro rol manda a su área. Mientras carga localStorage no muestra nada.
// shortcut: la protección vive solo en el cliente; con Supabase se agrega middleware y RLS en el servidor.
export default function GuardiaSesion({ rol, children }: PropsGuardiaSesion)
{
    const router = useRouter(); // Navegación
    const hidratado_val = useCuentaHidratada(); // Store cargado
    const usuario_val = useUsuarioActivo(); // Sesión actual
    const permitido_val = hidratado_val && usuario_val?.rol === rol; // Puede ver esta área

    // Redirige cuando ya se sabe quién es
    useEffect(() =>
    {
        if (!hidratado_val)
        {
            return;
        }

        if (!usuario_val)
        {
            router.replace('/acceso');

            return;
        }

        if (usuario_val.rol !== rol)
        {
            router.replace(inicio_rol[usuario_val.rol]);

            return;
        }

        // Un coach siempre tiene sus clientes de ejemplo
        if (usuario_val.rol === 'coach')
        {
            asegurar_atletas_demo();
        }
    }, [hidratado_val, usuario_val, rol, router]);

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
