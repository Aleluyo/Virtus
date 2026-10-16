// IMPORTACIONES
import { create } from 'zustand'; // Store global sin persistencia

// TIPOS
interface EstadoInterfazRunning
{
    periodo_acumulado: 'semana' | 'mes' | 'anio';
    mes_calendario: string | null;
    busqueda: string;
    periodo_bitacora: string;
    tipo_bitacora: string;
    orden: string;
    direccion: number;
    mes_a: string | null;
    mes_b: string | null;
}

// COMPONENTE PRINCIPAL
// Filtros y selecciones del dashboard Running que se conservan al cambiar de sección (ui de legacy)
export const useInterfazRunning = create<EstadoInterfazRunning>(() => ({
    periodo_acumulado: 'semana',
    mes_calendario: null,
    busqueda: '',
    periodo_bitacora: 'todo',
    tipo_bitacora: 'Todos',
    orden: 'fecha',
    direccion: -1,
    mes_a: null,
    mes_b: null,
}));
