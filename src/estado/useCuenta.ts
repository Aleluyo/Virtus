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
// Guarda en localStorage y avisa si el navegador ya no tiene espacio (save() de legacy)
const almacenamiento_seguro = createJSONStorage<Pick<EstadoCuenta, 'usuarios' | 'correo_activo'>>(() => ({
    getItem: (nombre_val) => localStorage.getItem(nombre_val),
    removeItem: (nombre_val) => localStorage.removeItem(nombre_val),
    setItem: (nombre_val, valor_val) =>
    {
        try
        {
            localStorage.setItem(nombre_val, valor_val);
        }
        catch
        {
            notificar('No se pudo guardar: almacenamiento lleno', 'aviso');
        }
    },
}));

// COMPONENTE PRINCIPAL
// Cuentas registradas y sesión activa (virtus.users y virtus.session de legacy).
// shortcut: todo vive en el navegador y las contraseñas son un SHA-256 sin sal; se reemplaza por Supabase Auth en la siguiente etapa.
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
            onRehydrateStorage: () => () => useCuenta.setState({ hidratado: true }),
        }
    )
);
