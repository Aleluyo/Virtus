// IMPORTACIONES
import { create } from 'zustand'; // Store global
import { createJSONStorage, persist } from 'zustand/middleware'; // Persistencia en localStorage
import { notificar } from '@/estado/useNotificacion'; // Aviso si el almacenamiento se llena
import type { Usuario } from '@/tipos/dominio'; // Tipo de usuario

// TIPOS
interface EstadoCuenta
{
    usuarios: Record<string, Usuario>;
    correo_activo: string | null;
    hidratado: boolean;
}

// VARIABLES
// Guarda en localStorage y avisa si el navegador ya no tiene espacio (save() de legacy).
// window.localStorage lanza en el servidor y persist trabaja sin almacenamiento en el prerender (Node 25 trae su propio localStorage).
const almacenamiento_seguro = createJSONStorage<Pick<EstadoCuenta, 'usuarios' | 'correo_activo'>>(() =>
{
    const local_val = window.localStorage; // Almacenamiento del navegador

    return {
        getItem: (nombre_val) => local_val.getItem(nombre_val),
        removeItem: (nombre_val) => local_val.removeItem(nombre_val),
        setItem: (nombre_val, valor_val) =>
        {
            try
            {
                local_val.setItem(nombre_val, valor_val);
            }
            catch
            {
                notificar('No se pudo guardar: almacenamiento lleno', 'aviso');
            }
        },
    };
});

// COMPONENTE PRINCIPAL
// Cuentas registradas y sesión activa (virtus.users y virtus.session de legacy).
// shortcut: las contraseñas ya las valida Supabase Auth, pero perfiles e historial siguen en el navegador y no se borran al cerrar sesión; se migran a Supabase en la siguiente etapa.
export const useCuenta = create<EstadoCuenta>()(
    persist(
        (): EstadoCuenta => ({
            usuarios: {},
            correo_activo: null,
            hidratado: false,
        }),
        {
            name: 'virtus.cuentas',
            storage: almacenamiento_seguro,
            partialize: (estado) => ({ usuarios: estado.usuarios, correo_activo: estado.correo_activo }),
        }
    )
);

// Marca el fin de la carga desde localStorage. Va fuera de persist porque localStorage es síncrono:
// la hidratación ocurre dentro de create(), cuando useCuenta todavía no existe.
// En el servidor no hay almacenamiento y persist no agrega su API.
if (typeof window !== 'undefined')
{
    useCuenta.persist.onFinishHydration(() => useCuenta.setState({ hidratado: true }));

    if (useCuenta.persist.hasHydrated())
    {
        useCuenta.setState({ hidratado: true });
    }
}
