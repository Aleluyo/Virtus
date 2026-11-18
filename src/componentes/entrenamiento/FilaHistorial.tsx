'use client';

// IMPORTACIONES
import { useId, useState } from 'react'; // Detalle desplegable
import { formatear_fecha } from '@/lib/fechas'; // Fecha corta
import { formatear_numero } from '@/lib/formato'; // Formato de números
import { volumen_sesion } from '@/lib/calculos_entrenamiento'; // Kilos × reps
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import type { SesionHistorial } from '@/tipos/dominio'; // Sesión del historial

// TIPOS
interface PropsFilaHistorial
{
    sesion: SesionHistorial;
    al_editar?: () => void; // Solo en el historial del atleta
    cambio?: number | null; // % de volumen contra la sesión anterior del mismo split
}

// FUNCIONES
// Kilos con un decimal solo si lo tienen
function kilos(valor_val: number)
{
    return formatear_numero(valor_val, valor_val % 1 ? 1 : 0);
}

// Ejercicios con cada serie, notas y RPE de una sesión de fuerza
function DetalleSesion({ sesion, id }: { sesion: SesionHistorial; id: string })
{
    return (
        <div id={id} style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 4 }}>
            <ul className="weights" style={{ margin: 0 }}>
                {(sesion.ejercicios ?? []).map((ejercicio_val) => (
                    <li key={ejercicio_val.nombre} style={{ alignItems: 'flex-start', gap: 16 }}>
                        <span>
                            <b style={{ color: 'var(--color-texto)' }}>{ejercicio_val.nombre}</b>
                            {ejercicio_val.nota ? <><br /><span className="muted small">Comentario: {ejercicio_val.nota}</span></> : null}
                        </span>
                        <span style={{ textAlign: 'right' }}>
                            {ejercicio_val.series.map((serie_val) => `${kilos(serie_val.peso)} × ${serie_val.reps}`).join(' · ')}
                            <br />
                            <span className="muted small">Objetivo {kilos(ejercicio_val.peso_asignado)} kg × {ejercicio_val.reps_objetivo}</span>
                        </span>
                    </li>
                ))}
            </ul>
            {sesion.notas ? <p className="muted small" style={{ margin: 0 }}><b style={{ color: 'var(--color-texto)' }}>Notas:</b> {sesion.notas}</p> : null}
            {sesion.rpe ? <p className="muted small" style={{ margin: 0 }}>Esfuerzo percibido (RPE): <b style={{ color: 'var(--color-texto)' }}>{sesion.rpe}/10</b></p> : null}
        </div>
    );
}

// COMPONENTE PRINCIPAL
// Fila del historial: fecha, título con detalle y valor principal (histRow de legacy); las sesiones de fuerza se despliegan
export default function FilaHistorial({ sesion, al_editar, cambio }: PropsFilaHistorial)
{
    const [abierta_val, set_abierta_val] = useState(false); // Detalle visible
    const id_detalle = useId(); // Para aria-controls
    const con_detalle = Boolean(sesion.ejercicios?.length); // Sesión de fuerza con series
    let valor_val = formatear_tiempo(sesion.tiempo_seg ?? 0); // Valor de la derecha (HYROX)
    let detalle_val = `${sesion.duracion_min} min${sesion.pulso ? ` · ${sesion.pulso} lpm` : ''}`; // Detalle bajo el título
    let pie_val = `Sensaciones ${sesion.sensaciones}/10`; // Dato pequeño de la derecha

    // Fuerza: ejercicios y series
    if (sesion.tipo === 'Fuerza')
    {
        valor_val = sesion.ejercicios ? `${sesion.ejercicios.length} ejercicio${sesion.ejercicios.length === 1 ? '' : 's'}` : `${sesion.series} series`;
        const volumen_val = volumen_sesion(sesion); // Kilos movidos

        detalle_val = `${sesion.series} series · ${sesion.duracion_min} min${volumen_val ? ` · ${formatear_numero(volumen_val, 0)} kg de volumen` : ''}`;
        pie_val = sesion.rpe ? `Esfuerzo (RPE) ${sesion.rpe}/10` : ''; // En fuerza se muestra el RPE tal cual: las sensaciones salen de 11 − RPE y confunden
    }
    else if (sesion.tipo === 'Running')
    {
        valor_val = `${formatear_numero(sesion.km ?? 0, 1)} km`;
        detalle_val = `${formatear_tiempo(sesion.tiempo_seg ?? 0)} · ${formatear_tiempo((sesion.tiempo_seg ?? 0) / (sesion.km || 1))} /km${sesion.pulso ? ` · ${sesion.pulso} lpm` : ''}`;
    }

    return (
        <li>
            <span className="d">{formatear_fecha(sesion.fecha)}</span>
            <span className="t">
                <b>{sesion.titulo}</b>
                <span>{sesion.tipo === 'Fuerza' ? '' : `${sesion.tipo} · `}{detalle_val}{sesion.pendiente_nube ? ' · Sin subir a la nube' : ''}</span>
                {cambio ? <span className={cambio > 0 ? 'cambio sube' : 'cambio baja'}>{cambio > 0 ? '↑' : '↓'} {Math.abs(cambio)}% de volumen vs. tu {sesion.titulo} anterior</span> : null}
                {con_detalle ? (
                    <span className="row" style={{ gap: 16 }}>
                        <button type="button" className="link-btn small" aria-expanded={abierta_val} aria-controls={id_detalle} onClick={() => set_abierta_val(!abierta_val)}>
                            {abierta_val ? 'Ocultar detalle' : 'Ver detalle'}
                        </button>
                        {al_editar ? <button type="button" className="link-btn small" onClick={al_editar}>Editar</button> : null}
                    </span>
                ) : null}
            </span>
            <span className="v">{valor_val}{pie_val ? <small>{pie_val}</small> : null}</span>
            {con_detalle && abierta_val ? <DetalleSesion sesion={sesion} id={id_detalle} /> : null}
        </li>
    );
}
