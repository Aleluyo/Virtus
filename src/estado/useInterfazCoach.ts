// IMPORTACIONES
import { create } from 'zustand'; // Store global sin persistencia

// TIPOS
interface EstadoInterfazCoach
{
    busqueda: string;
    filtro_video: string;
    filtro_notificacion: string;
    filtro_angulo: string;
}

// COMPONENTE PRINCIPAL
// Búsqueda y filtros del coach que se conservan al cambiar de sección (cq, cFilter, nFilter y fAngle de legacy)
export const useInterfazCoach = create<EstadoInterfazCoach>(() => ({
    busqueda: '',
    filtro_video: 'Pendientes',
    filtro_notificacion: 'Todas',
    filtro_angulo: 'Todas',
}));
