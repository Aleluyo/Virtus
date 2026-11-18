'use client';

// IMPORTACIONES
import { useState } from 'react'; // Marcado de leídos en curso
import { marcar_mensajes_vistos } from '@/servicios/entrenamiento'; // Mensajes leídos en la nube y el dispositivo
import { ultima_nota } from '@/lib/notas_coach'; // Indicación vigente de cada ejercicio
import { formatear_fecha } from '@/lib/fechas'; // Fecha corta
import { plural } from '@/lib/formato'; // Plurales
import type { Mensaje, NotaCoach } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsTarjetaComunicacionCoach
{
    mensajes: Mensaje[];
    notas: NotaCoach[];
    etiqueta_ejercicio: string; // "Ejercicio" o "Estación", para el texto de ayuda
}

// VARIABLES
const maximo_mensajes = 3; // Mensajes visibles además de los nuevos

// COMPONENTE PRINCIPAL
// Lo que el coach le dejó al atleta: mensajes (los nuevos y los últimos) e indicaciones vigentes (la general y la más
// reciente de cada ejercicio o estación). No se muestra si no hay nada.
export default function TarjetaComunicacionCoach({ mensajes, notas, etiqueta_ejercicio }: PropsTarjetaComunicacionCoach)
{
    const [marcando_val, set_marcando_val] = useState(false); // Escritura en Supabase en curso
    const sin_leer = mensajes.filter((mensaje_val) => !mensaje_val.visto); // Nuevos
    const leidos_val = mensajes.filter((mensaje_val) => mensaje_val.visto).reverse(); // Leídos, recientes primero
    const visibles_val = [...sin_leer.slice().reverse(), ...leidos_val].slice(0, Math.max(maximo_mensajes, sin_leer.length)); // Todos los nuevos y hasta completar con leídos
    const ejercicios_val = [...new Set(notas.map((nota_val) => nota_val.ejercicio))]; // Ejercicios con indicación (null = general)
    const indicaciones_val = ejercicios_val.flatMap((ejercicio_val) =>
    {
        const nota_val = ultima_nota(notas, ejercicio_val); // La más reciente de ese ejercicio

        return nota_val ? [nota_val] : [];
    }).sort((a_val, b_val) => (a_val.ejercicio === null ? -1 : b_val.ejercicio === null ? 1 : 0)); // La general primero

    if (!visibles_val.length && !indicaciones_val.length)
    {
        return null;
    }

    // Marca los nuevos como leídos
    async function marcar_leidos()
    {
        set_marcando_val(true);
        await marcar_mensajes_vistos();
        set_marcando_val(false);
    }

    return (
        <section className="card" aria-labelledby="comunicacion-coach">
            <div className="row between wrap" style={{ gap: 12, marginBottom: 12 }}>
                <p className="card-t" id="comunicacion-coach" style={{ margin: 0 }}>Tu coach te dice{sin_leer.length ? ` · ${plural(sin_leer.length, 'mensaje nuevo', 'mensajes nuevos')}` : ''}</p>
                {sin_leer.length ? <button type="button" className="btn btn-ghost btn-sm" disabled={marcando_val} onClick={() => void marcar_leidos()}>{marcando_val ? 'Marcando…' : 'Marcar como leídos'}</button> : null}
            </div>
            {visibles_val.length ? (
                <ul className="thread">
                    {visibles_val.map((mensaje_val) => (
                        <li key={mensaje_val.id}>
                            <span>{mensaje_val.visto ? null : <b>Nuevo · </b>}{mensaje_val.texto}</span>
                            <small>{mensaje_val.de} · {formatear_fecha(mensaje_val.fecha)}</small>
                        </li>
                    ))}
                </ul>
            ) : null}
            {indicaciones_val.length ? (
                <>
                    <p className="muted small" style={{ margin: visibles_val.length ? '16px 0 8px' : '0 0 8px' }}>Indicaciones vigentes por {etiqueta_ejercicio.toLowerCase()}</p>
                    <ul className="thread">
                        {indicaciones_val.map((nota_val) => (
                            <li key={nota_val.id}>
                                <span><b>{nota_val.ejercicio ?? 'General'}:</b> {nota_val.texto}</span>
                                <small>{nota_val.coach} · {formatear_fecha(nota_val.fecha)}</small>
                            </li>
                        ))}
                    </ul>
                </>
            ) : null}
        </section>
    );
}
