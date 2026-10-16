// IMPORTACIONES
import { formatear_fecha } from '@/lib/fechas'; // Fecha corta
import { formatear_numero } from '@/lib/formato'; // Formato de números
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import type { SesionHistorial } from '@/tipos/dominio'; // Sesión del historial

// TIPOS
interface PropsFilaHistorial
{
    sesion: SesionHistorial;
}

// COMPONENTE PRINCIPAL
// Fila del historial: fecha, título con detalle y valor principal (histRow de legacy)
export default function FilaHistorial({ sesion }: PropsFilaHistorial)
{
    let valor_val = formatear_tiempo(sesion.tiempo_seg ?? 0); // Valor de la derecha (HYROX)
    let detalle_val = `${sesion.duracion_min} min${sesion.pulso ? ` · ${sesion.pulso} lpm` : ''}`; // Detalle bajo el título

    // Fuerza: volumen y series
    if (sesion.tipo === 'Fuerza')
    {
        valor_val = `${formatear_numero(sesion.volumen ?? 0)} kg`;
        detalle_val = `${sesion.series} series · ${sesion.duracion_min} min`;
    }
    else if (sesion.tipo === 'Running')
    {
        valor_val = `${formatear_numero(sesion.km ?? 0, 1)} km`;
        detalle_val = `${formatear_tiempo(sesion.tiempo_seg ?? 0)} · ${formatear_tiempo((sesion.tiempo_seg ?? 0) / (sesion.km || 1))} /km${sesion.pulso ? ` · ${sesion.pulso} lpm` : ''}`;
    }

    return (
        <li>
            <span className="d">{formatear_fecha(sesion.fecha)}</span>
            <span className="t"><b>{sesion.titulo}</b><span>{sesion.tipo} · {detalle_val}</span></span>
            <span className="v">{valor_val}<small>Sensaciones {sesion.sensaciones}/10</small></span>
        </li>
    );
}
