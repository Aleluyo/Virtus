// IMPORTACIONES
import BarrasMini from '@/componentes/graficas/BarrasMini'; // Peso por sesión
import { estimar_1rm } from '@/lib/calculos_entrenamiento'; // 1RM estimado
import { formatear_fecha } from '@/lib/fechas'; // Fecha corta
import { formatear_kg, formatear_numero, iniciales } from '@/lib/formato'; // Formato de texto
import { ordenar_notas_coach } from '@/servicios/coach'; // Notas recientes primero
import type { EjercicioBorrador, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsTarjetasLaterales
{
    atleta: UsuarioAtleta;
    ejercicio: EjercicioBorrador | undefined;
}

// FUNCIONES
// Registros previos de un ejercicio, del más antiguo al más reciente (exHistory de legacy)
function historial_ejercicio(atleta_val: UsuarioAtleta, nombre_val: string)
{
    return atleta_val.datos.historial
        .filter((sesion_val) => sesion_val.ejercicios?.some((ejercicio_val) => ejercicio_val.nombre === nombre_val))
        .sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha))
        .map((sesion_val) => ({ fecha: sesion_val.fecha, ...sesion_val.ejercicios!.find((ejercicio_val) => ejercicio_val.nombre === nombre_val)! }));
}

// COMPONENTE PRINCIPAL
// Progreso y nota del coach del ejercicio enfocado (sideCards de legacy); la última vez ya va bajo cada ejercicio
export default function TarjetasLaterales({ atleta, ejercicio }: PropsTarjetasLaterales)
{
    if (!ejercicio)
    {
        return null;
    }

    const historial_val = historial_ejercicio(atleta, ejercicio.nombre); // Sesiones con este ejercicio
    const puntos_val = historial_val.slice(-6); // Últimas 6
    const record_val = atleta.datos.records.find((record_item) => record_item.nombre === ejercicio.nombre); // Mejor marca
    const recientes_val = historial_val.slice(-3).reverse(); // Últimas 3, recientes primero
    const video_val = atleta.datos.videos
        .filter((video_item) => video_item.estado === 'Calificado' && video_item.ejercicio === ejercicio.nombre)
        .sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha))[0]; // Revisión de video más reciente
    const notas_val = ordenar_notas_coach(atleta.datos.notas_coach ?? []); // Indicaciones, recientes primero
    const nota_ejercicio = notas_val.find((nota_item) => nota_item.ejercicio === ejercicio.nombre); // Indicación de este ejercicio
    const nota_general = notas_val.find((nota_item) => nota_item.ejercicio === null); // Indicación para todo el entrenamiento
    const comentario_video = video_val?.comentarios[0] ? `[${video_val.comentarios[0][0]}] ${video_val.comentarios[0][1]}` : video_val?.retroalimentacion ?? ''; // Primer comentario del video
    const lineas_val: [string, string, string][] = []; // [id, coach, texto] de cada nota

    if (nota_ejercicio)
    {
        lineas_val.push([nota_ejercicio.id, nota_ejercicio.coach, nota_ejercicio.texto]);
    }

    if (video_val && comentario_video)
    {
        lineas_val.push([video_val.id, video_val.coach || 'Coach', `Video: ${comentario_video}`]);
    }

    if (nota_general)
    {
        lineas_val.push([nota_general.id, nota_general.coach, `General: ${nota_general.texto}`]);
    }

    const con_progreso = puntos_val.length >= 2 || Boolean(record_val) || recientes_val.length > 1; // Hay algo que mostrar

    // Sin historial ni notas: no se muestran tarjetas vacías
    if (!con_progreso && !lineas_val.length)
    {
        return null;
    }

    return (
        <>
            {con_progreso ? (
                <section className="card">
                    <p className="card-t">Progreso · {ejercicio.nombre}</p>
                    {puntos_val.length >= 2 ? <BarrasMini valores={puntos_val.map((punto_val) => punto_val.peso)} etiqueta_aria="Peso por sesión" /> : null}
                    {record_val ? (
                        <p className="muted small" style={{ margin: '8px 0 0' }}>
                            Mejor marca: <b style={{ color: 'var(--color-texto)' }}>{formatear_kg(record_val.valor)}{record_val.reps ? ` × ${record_val.reps}` : ''}</b>{record_val.reps && record_val.reps > 1 ? ` · 1RM estimado ${formatear_kg(estimar_1rm(record_val.valor, record_val.reps))}` : ''}
                        </p>
                    ) : null}
                    {recientes_val.length > 1 ? (
                        <ul className="weights" style={{ marginTop: 12 }}>
                            {recientes_val.map((punto_val) => <li key={punto_val.fecha}><span>{formatear_fecha(punto_val.fecha)}</span><span>{punto_val.series_hechas} × {punto_val.reps} · {formatear_numero(punto_val.peso, punto_val.peso % 1 ? 1 : 0)} kg</span></li>)}
                        </ul>
                    ) : null}
                </section>
            ) : null}
            {lineas_val.length ? (
                <section className="card">
                    <p className="card-t">Nota del coach</p>
                    <div className="stack" style={{ gap: 12 }}>
                        {lineas_val.map(([id_val, coach_val, texto_val]) => (
                            <div key={id_val} className="row" style={{ alignItems: 'flex-start' }}>
                                <span className="avatar">{iniciales(coach_val)}</span>
                                <div>
                                    <b style={{ fontSize: 14 }}>{coach_val}</b>
                                    <p className="muted small" style={{ margin: '4px 0 0', lineHeight: 1.45 }}>{texto_val}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            ) : null}
        </>
    );
}
