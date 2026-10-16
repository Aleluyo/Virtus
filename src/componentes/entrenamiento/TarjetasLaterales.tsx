// IMPORTACIONES
import BarrasMini from '@/componentes/graficas/BarrasMini'; // Peso por sesión
import { texto_ultima_vez } from '@/lib/calculos_entrenamiento'; // "3 × 10 · 80 kg"
import { formatear_fecha } from '@/lib/fechas'; // Fecha corta
import { formatear_kg, formatear_numero, iniciales } from '@/lib/formato'; // Formato de texto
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
// Progreso, última vez y nota del coach del ejercicio enfocado (sideCards de legacy)
export default function TarjetasLaterales({ atleta, ejercicio }: PropsTarjetasLaterales)
{
    if (!ejercicio)
    {
        return (
            <section className="card">
                <p className="card-t">Progreso</p>
                <p className="muted small" style={{ margin: 0 }}>Añade un ejercicio para ver su progreso.</p>
            </section>
        );
    }

    const historial_val = historial_ejercicio(atleta, ejercicio.nombre); // Sesiones con este ejercicio
    const puntos_val = historial_val.slice(-6); // Últimas 6
    const record_val = atleta.datos.records.find((record_item) => record_item.nombre === ejercicio.nombre); // Mejor marca
    const ultima_val = atleta.datos.ultima_vez[ejercicio.nombre]; // Última vez
    const recientes_val = historial_val.slice(-3).reverse(); // Últimas 3, recientes primero
    const nota_val = atleta.datos.videos
        .filter((video_val) => video_val.estado === 'Calificado' && video_val.ejercicio === ejercicio.nombre)
        .sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha))[0]; // Revisión más reciente
    const nombre_coach = nota_val?.coach || 'Coach'; // Quién revisó
    const comentario_val = nota_val?.comentarios[0] ? `[${nota_val.comentarios[0][0]}] ${nota_val.comentarios[0][1]}` : nota_val?.retroalimentacion ?? ''; // Primer comentario

    return (
        <>
            <section className="card">
                <p className="card-t">Progreso · {ejercicio.nombre}</p>
                {puntos_val.length >= 2
                    ? <BarrasMini valores={puntos_val.map((punto_val) => punto_val.peso)} etiqueta_aria="Peso por sesión" />
                    : <p className="muted small" style={{ margin: '0 0 8px' }}>Registra al menos dos sesiones con este ejercicio para ver tu curva.</p>}
                <p className="muted small" style={{ margin: '8px 0 0' }}>
                    {record_val ? <>Mejor marca: <b style={{ color: 'var(--color-texto)' }}>{formatear_kg(record_val.valor)}</b></> : 'Aún sin marca registrada.'}
                </p>
            </section>
            <section className="card">
                <p className="card-t">La última vez</p>
                {ultima_val ? (
                    <>
                        <p style={{ margin: '0 0 6px', fontWeight: 600 }}>{texto_ultima_vez(ultima_val)}</p>
                        {ultima_val.fecha ? <p className="muted small" style={{ margin: '0 0 10px' }}>{formatear_fecha(ultima_val.fecha)}</p> : null}
                    </>
                ) : <p className="muted small" style={{ margin: '0 0 10px' }}>Sin registros previos.</p>}
                {recientes_val.length ? (
                    <ul className="weights">
                        {recientes_val.map((punto_val) => <li key={punto_val.fecha}><span>{formatear_fecha(punto_val.fecha)}</span><span>{punto_val.series_hechas} × {punto_val.reps} · {formatear_numero(punto_val.peso, punto_val.peso % 1 ? 1 : 0)} kg</span></li>)}
                    </ul>
                ) : null}
            </section>
            <section className="card">
                <p className="card-t">Nota del coach</p>
                {nota_val ? (
                    <div className="row" style={{ alignItems: 'flex-start' }}>
                        <span className="avatar">{iniciales(nombre_coach)}</span>
                        <div>
                            <b style={{ fontSize: 14 }}>{nombre_coach}</b>
                            <p className="muted small" style={{ margin: '4px 0 0', lineHeight: 1.45 }}>{comentario_val}</p>
                        </div>
                    </div>
                ) : <p className="muted small" style={{ margin: 0 }}>Sin notas del coach para este ejercicio.</p>}
            </section>
        </>
    );
}
