// IMPORTACIONES
import Kpi from '@/componentes/ui/Kpi'; // Indicador
import { formatear_numero } from '@/lib/formato'; // Formato de números
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import type { SesionHistorial } from '@/tipos/dominio'; // Sesión del historial

// TIPOS
interface PropsResumenSesion
{
    sesion: SesionHistorial;
}

// COMPONENTE PRINCIPAL
// Tres indicadores según el tipo de sesión (summaryStats de legacy)
export default function ResumenSesion({ sesion }: PropsResumenSesion)
{
    // Fuerza
    if (sesion.tipo === 'Fuerza')
    {
        return (
            <>
                <Kpi etiqueta="Ejercicios" valor={sesion.ejercicios?.length ?? '—'} />
                <Kpi etiqueta="Series" valor={sesion.series} />
                <Kpi etiqueta="Esfuerzo (RPE)" valor={sesion.rpe ?? '—'} unidad={sesion.rpe ? '/10' : undefined} />
            </>
        );
    }

    // Running
    if (sesion.tipo === 'Running')
    {
        return (
            <>
                <Kpi etiqueta="Distancia" valor={formatear_numero(sesion.km ?? 0, 1)} unidad="km" />
                <Kpi etiqueta="Ritmo" valor={formatear_tiempo((sesion.tiempo_seg ?? 0) / (sesion.km || 1))} unidad="/km" />
                <Kpi etiqueta="Pulso" valor={sesion.pulso} unidad="lpm" />
            </>
        );
    }

    return (
        <>
            <Kpi etiqueta="Tiempo" valor={formatear_tiempo(sesion.tiempo_seg ?? 0)} />
            <Kpi etiqueta="Duración" valor={sesion.duracion_min} unidad="min" />
            <Kpi etiqueta="Sensaciones" valor={sesion.sensaciones} unidad="/10" />
        </>
    );
}
