// IMPORTACIONES
import { create } from 'zustand'; // Store global
import { createJSONStorage, persist } from 'zustand/middleware'; // Persistencia en localStorage
import type { Borrador } from '@/tipos/dominio'; // Sesión de fuerza en curso

// TIPOS
interface EstadoSesionEntrenamiento
{
    borradores: Record<string, Borrador>;
    temporal: Borrador | null;
    abiertos: number[] | null;
    enfocado: number;
}

// COMPONENTE PRINCIPAL
// Sesión de fuerza en curso por cuenta. El borrador guardado sobrevive al cierre de la pestaña;
// el temporal (aún sin cambios) y el estado del acordeón solo viven en memoria, como tmp y regOpen de legacy.
export const useSesionEntrenamiento = create<EstadoSesionEntrenamiento>()(
    persist(
        (): EstadoSesionEntrenamiento => ({
            borradores: {},
            temporal: null,
            abiertos: null,
            enfocado: 0,
        }),
        {
            name: 'virtus.sesion-entrenamiento',
            storage: createJSONStorage(() => window.localStorage), // Sin almacenamiento en el servidor
            partialize: (estado) => ({ borradores: estado.borradores }),
        }
    )
);
