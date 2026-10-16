// IMPORTACIONES
import { create } from 'zustand'; // Store global sin persistencia

// TIPOS
export type TipoNotificacion = 'ok' | 'aviso';

interface EstadoNotificacion
{
    mensaje: string | null;
    tipo: TipoNotificacion;
    contador_val: number;
    mostrar: (mensaje_nuevo: string, tipo_nuevo?: TipoNotificacion) => void;
    ocultar: () => void;
}

// COMPONENTE PRINCIPAL
// Mensaje breve que cualquier pantalla dispara (toast() / showToast() de legacy)
export const useNotificacion = create<EstadoNotificacion>((set) => ({
    mensaje: null,
    tipo: 'ok',
    contador_val: 0,
    mostrar: (mensaje_nuevo, tipo_nuevo = 'ok') => set((estado) => ({ mensaje: mensaje_nuevo, tipo: tipo_nuevo, contador_val: estado.contador_val + 1 })),
    ocultar: () => set({ mensaje: null }),
}));

// Atajo para mostrar una notificación fuera de un componente
export function notificar(mensaje_nuevo: string, tipo_nuevo: TipoNotificacion = 'ok')
{
    useNotificacion.getState().mostrar(mensaje_nuevo, tipo_nuevo);
}
