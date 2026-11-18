'use client';

// IMPORTACIONES
import { useState } from 'react'; // Formulario de la nota
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { eliminar_nota_coach, guardar_nota_coach } from '@/servicios/coach'; // Notas en Supabase
import { formatear_fecha } from '@/lib/fechas'; // Fechas
import type { UsuarioAtleta, UsuarioCoach } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsNotasCoach
{
    atleta: UsuarioAtleta;
    coach: UsuarioCoach;
    ejercicios: string[];
    etiqueta?: string; // "Ejercicio" o "Estación"
    ayuda?: string; // Dónde ve el atleta las notas
    ejemplo?: string; // Texto de ejemplo del campo
}

// COMPONENTE PRINCIPAL
// Indicaciones del coach para el atleta: por ejercicio (o estación de HYROX) o generales, guardadas en Supabase
export default function NotasCoach({ atleta, coach, ejercicios, etiqueta = 'Ejercicio', ayuda = 'Las ve junto al ejercicio cuando registra su sesión. La general aparece en todos los ejercicios.', ejemplo = 'Baja 2.5 kg y cuida la profundidad…' }: PropsNotasCoach)
{
    const [ejercicio_val, set_ejercicio_val] = useState(''); // '' = general
    const [texto_val, set_texto_val] = useState(''); // Indicación nueva
    const [error_val, set_error_val] = useState(''); // Error visible
    const [ocupado_val, set_ocupado_val] = useState(false); // Guardando o borrando: evita el doble clic
    const notas_val = (atleta.datos.notas_coach ?? []).filter((nota_val) => nota_val.coach === coach.nombre).reverse().sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha)); // Notas de este coach, la más reciente primero

    // Valida y guarda la indicación
    async function manejar_enviar(evento_val: React.FormEvent<HTMLFormElement>)
    {
        evento_val.preventDefault();

        if (texto_val.trim().length < 2)
        {
            set_error_val('Escribe la indicación.');

            return;
        }

        if (ocupado_val)
        {
            return;
        }

        set_ocupado_val(true);

        const guardada_val = await guardar_nota_coach(atleta, coach.nombre, ejercicio_val || null, texto_val.trim()); // ¿Se guardó en Supabase?

        set_ocupado_val(false);

        if (!guardada_val)
        {
            return;
        }

        set_texto_val('');
        set_error_val('');
        notificar(`Nota guardada para ${atleta.nombre.split(' ')[0]}`);
    }

    // Borra una nota una sola vez aunque se pulse dos veces
    async function borrar(id_nota: string)
    {
        if (ocupado_val)
        {
            return;
        }

        set_ocupado_val(true);
        await eliminar_nota_coach(atleta.correo, id_nota);
        set_ocupado_val(false);
    }

    return (
        <section style={{ marginTop: 28 }} aria-labelledby="notas-coach">
            <p className="card-t" id="notas-coach">Notas para el atleta</p>
            <p className="muted small" style={{ margin: '0 0 14px' }}>{ayuda}</p>
            {notas_val.length ? (
                <ul className="thread">
                    {notas_val.map((nota_val) => (
                        <li key={nota_val.id}>
                            <span><b>{nota_val.ejercicio ?? 'General'}:</b> {nota_val.texto}</span>
                            <small>{formatear_fecha(nota_val.fecha)} · <button type="button" className="link-btn small" disabled={ocupado_val} onClick={() => borrar(nota_val.id)} aria-label={`Borrar nota de ${nota_val.ejercicio ?? 'General'}`}>Borrar</button></small>
                        </li>
                    ))}
                </ul>
            ) : null}
            <form className="log-form" noValidate onSubmit={manejar_enviar}>
                <label className="field">
                    <span>{etiqueta}</span>
                    <span className="select-wrap">
                        <select className="input" value={ejercicio_val} onChange={(evento_val) => set_ejercicio_val(evento_val.target.value)}>
                            <option value="">General (todo el entrenamiento)</option>
                            {ejercicios.map((nombre_val) => <option key={nombre_val} value={nombre_val}>{nombre_val}</option>)}
                        </select>
                    </span>
                </label>
                <textarea className="input reg-notes" rows={2} maxLength={300} placeholder={ejemplo} aria-label="Indicación" value={texto_val} onChange={(evento) => { set_error_val(''); set_texto_val(evento.target.value); }} />
                <p className="form-msg" role="status" aria-live="polite">{error_val}</p>
                <button className="btn btn-primary" type="submit" disabled={ocupado_val} style={{ width: 'max-content' }}>{ocupado_val ? 'Guardando…' : 'Guardar nota'}</button>
            </form>
        </section>
    );
}
