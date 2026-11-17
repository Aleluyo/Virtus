'use client';

// IMPORTACIONES
import { useState } from 'react'; // Texto del mensaje y envío en curso
import Link from 'next/link'; // Navegación interna
import { useSearchParams } from 'next/navigation'; // ?pestana= y ?s=
import clsx from 'clsx'; // Composición de clases condicionales
import GrupoChips from '@/componentes/ui/GrupoChips'; // Filtro de ángulo
import FilaVideo from '@/componentes/coaching/FilaVideo'; // Video con retroalimentación
import PestanaHyrox from '@/componentes/coaching/PestanaHyrox'; // HYROX del cliente
import PestanaRunning from '@/componentes/coaching/PestanaRunning'; // Running del cliente
import { useInterfazCoach } from '@/estado/useInterfazCoach'; // Ángulo elegido
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { cumplimiento_atleta, eliminar_nota_coach, enviar_mensaje, guardar_nota_coach, href_ficha } from '@/servicios/coach'; // Datos del coach
import { etiqueta_cumplimiento, resultado_ejercicio, sesiones_fuerza } from '@/lib/calculos_entrenamiento'; // Cumplimiento
import { dias_entre, fecha_de_clave, formatear_fecha } from '@/lib/fechas'; // Fechas
import { formatear_kg, formatear_numero } from '@/lib/formato'; // Formato de números
import type { UsuarioAtleta, UsuarioCoach } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsPestana
{
    atleta: UsuarioAtleta;
}

interface PropsPestanaRutina extends PropsPestana
{
    coach: UsuarioCoach;
    hoy: Date;
    sesion_elegida: string | null;
}

interface PropsNotasCoach extends PropsPestana
{
    coach: UsuarioCoach;
    ejercicios: string[];
}

interface PropsPestanaMensajes extends PropsPestana
{
    coach: UsuarioCoach;
}

interface PropsFichaAtleta
{
    atleta: UsuarioAtleta;
    coach: UsuarioCoach;
    hoy: Date;
}

// VARIABLES
// Pestañas de la ficha: [clave, texto]; Mensajes viene de la sección aparte de legacy (D5)
const pestanas_ficha = [['fotos', 'Fotos de Progreso'], ['rutina', 'Rutina y Pesos'], ['video', 'Vídeo y Feedback'], ['mensajes', 'Mensajes']] as const;
const pestana_running = ['running', 'Running'] as const; // Solo para quien corre
const pestana_hyrox = ['hyrox', 'HYROX'] as const; // Solo para quien hace HYROX o ya registró simulacros
const angulos_filtro = ['Todas', 'Frontal', 'Lateral', 'Espalda']; // Filtro de fotos

// FUNCIONES
// Fotos de progreso filtradas por ángulo (fichaFotos de legacy)
function PestanaFotos({ atleta }: PropsPestana)
{
    const angulo_val = useInterfazCoach((estado) => estado.filtro_angulo); // Ángulo elegido
    const fotos_val = atleta.datos.fotos
        .slice()
        .sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha))
        .filter((foto_val) => angulo_val === 'Todas' || foto_val.angulo === angulo_val); // Fotos visibles

    return (
        <>
            <p className="card-t">Progreso (fotos)</p>
            <div style={{ marginBottom: 16 }}><GrupoChips chico opciones={angulos_filtro} valor={angulo_val} etiqueta_aria="Filtrar por ángulo" al_cambiar={(valor_nuevo) => useInterfazCoach.setState({ filtro_angulo: valor_nuevo })} /></div>
            {fotos_val.length ? (
                <div className="photos">
                    {fotos_val.map((foto_val) => (
                        <figure key={foto_val.id}>
                            {/* Data URL local o imagen de ejemplo; next/image no aporta nada aquí */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={foto_val.src} alt={`Foto ${foto_val.angulo.toLowerCase()} de ${atleta.nombre}`} />
                            <figcaption>{foto_val.angulo} ({formatear_fecha(foto_val.fecha)})</figcaption>
                        </figure>
                    ))}
                </div>
            ) : <p className="empty">Este cliente aún no ha subido fotos de progreso.</p>}
        </>
    );
}

// Indicaciones del coach para el atleta: por ejercicio o generales; el atleta las ve al registrar
function NotasCoach({ atleta, coach, ejercicios }: PropsNotasCoach)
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
            <p className="muted small" style={{ margin: '0 0 14px' }}>Las ve junto al ejercicio cuando registra su sesión. La general aparece en todos los ejercicios.</p>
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
                    <span>Ejercicio</span>
                    <span className="select-wrap">
                        <select className="input" value={ejercicio_val} onChange={(evento_val) => set_ejercicio_val(evento_val.target.value)}>
                            <option value="">General (todo el entrenamiento)</option>
                            {ejercicios.map((nombre_val) => <option key={nombre_val} value={nombre_val}>{nombre_val}</option>)}
                        </select>
                    </span>
                </label>
                <textarea className="input reg-notes" rows={2} maxLength={300} placeholder="Baja 2.5 kg y cuida la profundidad…" aria-label="Indicación" value={texto_val} onChange={(evento) => { set_error_val(''); set_texto_val(evento.target.value); }} />
                <p className="form-msg" role="status" aria-live="polite">{error_val}</p>
                <button className="btn btn-primary" type="submit" disabled={ocupado_val} style={{ width: 'max-content' }}>{ocupado_val ? 'Guardando…' : 'Guardar nota'}</button>
            </form>
        </section>
    );
}

// Rutina de una de las últimas 4 sesiones con el cumplimiento por ejercicio (fichaRutina de legacy)
function PestanaRutina({ atleta, coach, hoy, sesion_elegida }: PropsPestanaRutina)
{
    const sesiones_val = sesiones_fuerza(atleta.datos.historial); // Sesiones con detalle
    const nombres_val = [...new Set([...sesiones_val.flatMap((sesion_val) => sesion_val.ejercicios?.map((ejercicio_val) => ejercicio_val.nombre) ?? []), ...atleta.datos.rutinas.flatMap((rutina_val) => rutina_val.ejercicios.map((ejercicio_val) => ejercicio_val.nombre))])].sort((a_val, b_val) => a_val.localeCompare(b_val, 'es')); // Ejercicios que hace

    if (!sesiones_val.length)
    {
        return (
            <>
                <p className="empty">Aún no hay sesiones con detalle de series.</p>
                <NotasCoach atleta={atleta} coach={coach} ejercicios={nombres_val} />
            </>
        );
    }

    const recientes_val = sesiones_val.slice(-4).reverse(); // Últimas 4, recientes primero
    const actual_val = recientes_val.find((sesion_val) => sesion_val.fecha === sesion_elegida) ?? recientes_val[0]; // Sesión mostrada
    const porcentaje_val = cumplimiento_atleta(atleta, hoy); // Cumplimiento 4 semanas
    const [texto_cumplimiento, destacada_val] = etiqueta_cumplimiento(porcentaje_val); // Etiqueta

    // Pesos usados en las últimas 4 sesiones de un ejercicio ("60 → 62.5")
    function tendencia(nombre_val: string)
    {
        return sesiones_val
            .flatMap((sesion_val) => sesion_val.ejercicios?.filter((ejercicio_val) => ejercicio_val.nombre === nombre_val).slice(0, 1) ?? [])
            .slice(-4)
            .map((ejercicio_val) =>
            {
                const usado_val = resultado_ejercicio(ejercicio_val).peso_usado; // Peso usado

                return formatear_numero(usado_val, usado_val % 1 ? 1 : 0);
            })
            .join(' → ');
    }

    return (
        <>
            <div className="row between wrap" style={{ marginBottom: 16, gap: 16 }}>
                <p className="card-t" style={{ margin: 0 }}>Rutina actual y pesos</p>
                <div className="row"><span className={clsx('tag', destacada_val && 'neon')}>Cumplimiento 4 semanas: {porcentaje_val != null ? `${porcentaje_val}%` : '—'} · {texto_cumplimiento}</span></div>
            </div>
            <div className="chips sm" role="group" aria-label="Sesión" style={{ marginBottom: 12 }}>
                {recientes_val.map((sesion_val) => <Link key={sesion_val.fecha + sesion_val.titulo} className={clsx('chip-a', sesion_val === actual_val && 'on')} href={href_ficha(atleta, 'rutina', '&s=' + sesion_val.fecha)}>{formatear_fecha(sesion_val.fecha)} · {sesion_val.titulo}</Link>)}
            </div>
            <ul className="rut-list">
                {(actual_val.ejercicios ?? []).map((ejercicio_val) =>
                {
                    const resultado_val = resultado_ejercicio(ejercicio_val); // Cumplimiento del ejercicio
                    const tendencia_val = tendencia(ejercicio_val.nombre); // Pesos recientes
                    let estado_val = 'Parcial'; // Logrado, No logrado o Parcial

                    if (resultado_val.logrado)
                    {
                        estado_val = 'Logrado';
                    }
                    else if (resultado_val.peso_usado < resultado_val.peso_asignado)
                    {
                        estado_val = 'No logrado';
                    }

                    return (
                        <li key={ejercicio_val.nombre}>
                            <div className="rl-t"><span><b>{ejercicio_val.nombre}:</b> Objetivo {formatear_kg(resultado_val.peso_asignado)} / Marcó: {formatear_kg(resultado_val.peso_usado)}</span><span className={clsx('tag', resultado_val.logrado && 'neon')}>{estado_val}</span></div>
                            <div className="rl-s muted small">
                                {resultado_val.series_cumplidas} de {resultado_val.series} series cumplidas ({ejercicio_val.reps_objetivo || ejercicio_val.reps} reps)
                                {ejercicio_val.nota ? <> · <span style={{ color: 'var(--color-texto)' }}>Comentario: {ejercicio_val.nota}</span></> : null}
                                {tendencia_val ? ` · Últimas sesiones: ${tendencia_val} kg` : ''}
                            </div>
                        </li>
                    );
                })}
            </ul>
            <NotasCoach atleta={atleta} coach={coach} ejercicios={nombres_val} />
        </>
    );
}

// Videos del atleta con su retroalimentación (fichaVideo de legacy)
function PestanaVideo({ atleta }: PropsPestana)
{
    const videos_val = atleta.datos.videos.slice().sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha)); // Recientes primero

    return (
        <>
            <p className="card-t">Vídeos y feedback</p>
            {videos_val.length
                ? <div className="stack" style={{ gap: 14 }}>{videos_val.map((video_val) => <FilaVideo key={video_val.id} atleta={atleta} video={video_val} />)}</div>
                : <p className="empty">Este cliente aún no ha enviado videos.</p>}
        </>
    );
}

// Mensajes del coach al atleta; los ve en Hoy (cmensajes y sendMessage de legacy)
function PestanaMensajes({ atleta, coach }: PropsPestanaMensajes)
{
    const [texto_val, set_texto_val] = useState(''); // Mensaje nuevo
    const [error_val, set_error_val] = useState(''); // Error visible
    const [enviando_val, set_enviando_val] = useState(false); // Esperando a Supabase: evita el doble envío
    const mensajes_val = atleta.datos.mensajes.filter((mensaje_val) => mensaje_val.de === coach.nombre).sort((a_val, b_val) => a_val.fecha.localeCompare(b_val.fecha)); // Hilo con este coach

    // Valida y envía el mensaje
    async function manejar_enviar(evento_val: React.FormEvent<HTMLFormElement>)
    {
        evento_val.preventDefault();

        if (texto_val.trim().length < 2)
        {
            set_error_val('Escribe el mensaje.');

            return;
        }

        if (enviando_val)
        {
            return;
        }

        set_enviando_val(true);

        const enviado_val = await enviar_mensaje(atleta, coach.nombre, texto_val.trim()); // ¿Se guardó en Supabase?

        set_enviando_val(false);

        if (!enviado_val)
        {
            return;
        }

        set_texto_val('');
        set_error_val('');
        notificar(`Mensaje enviado a ${atleta.nombre.split(' ')[0]}`);
    }

    return (
        <>
            <p className="card-t">Para {atleta.nombre}</p>
            <p className="muted small" style={{ margin: '0 0 14px' }}>Escribe un mensaje breve. Lo verá en su dashboard.</p>
            <ul className="thread">
                {mensajes_val.length
                    ? mensajes_val.map((mensaje_val) => <li key={mensaje_val.id}><span>{mensaje_val.texto}</span><small>{formatear_fecha(mensaje_val.fecha)}</small></li>)
                    : <li className="muted">Aún no le has escrito.</li>}
            </ul>
            <form className="log-form" noValidate onSubmit={manejar_enviar}>
                <textarea className="input reg-notes" rows={3} maxLength={300} placeholder="Escribe un mensaje breve…" aria-label="Mensaje" value={texto_val} onChange={(evento) => set_texto_val(evento.target.value)} />
                <p className="form-msg" role="status" aria-live="polite">{error_val}</p>
                <button className="btn btn-primary" type="submit" disabled={enviando_val} style={{ width: 'max-content' }}>{enviando_val ? 'Enviando…' : 'Enviar mensaje'}</button>
            </form>
        </>
    );
}

// COMPONENTE PRINCIPAL
// Ficha del atleta con pestañas Fotos, Rutina, Vídeo y Mensajes (ficha de legacy)
export default function FichaAtleta({ atleta, coach, hoy }: PropsFichaAtleta)
{
    const parametros_val = useSearchParams(); // Pestaña y sesión
    const pestana_param = parametros_val.get('pestana'); // Pestaña pedida
    const con_hyrox = atleta.disciplina === 'HYROX' || atleta.datos.simulacros.length > 0; // HYROX como disciplina principal o con registros
    const pestanas_val = [pestanas_ficha[0], ...(atleta.disciplina === 'Running' ? [pestana_running] : []), ...(con_hyrox ? [pestana_hyrox] : []), ...pestanas_ficha.slice(1)]; // Running y HYROX suman su pestaña
    const pestana_val = pestanas_val.some(([clave_val]) => clave_val === pestana_param) ? pestana_param : 'fotos'; // Pestaña activa
    const mes_val = Math.max(1, Math.floor(dias_entre(fecha_de_clave(atleta.creado), hoy) / 30) + 1); // Mes del plan

    return (
        <section className="card ficha" aria-label={`Ficha de ${atleta.nombre}`}>
            <div className="row between wrap" style={{ gap: 12 }}>
                <h2 className="ficha-h">Cliente: {atleta.nombre} <small>(Plan: {atleta.disciplina} · Mes {mes_val})</small></h2>
                <Link className="btn btn-ghost btn-sm" href="/coach/atletas">← Todos los clientes</Link>
            </div>
            <nav className="ftabs" aria-label="Secciones del cliente">
                {pestanas_val.map(([clave_val, texto_val]) => (
                    <Link key={clave_val} className={clsx('ftab', clave_val === pestana_val && 'on')} href={href_ficha(atleta, clave_val)} aria-current={clave_val === pestana_val ? 'page' : undefined}>{texto_val}</Link>
                ))}
            </nav>
            <div className="ficha-body">
                {pestana_val === 'fotos' ? <PestanaFotos atleta={atleta} /> : null}
                {pestana_val === 'running' ? <PestanaRunning atleta={atleta} hoy={hoy} /> : null}
                {pestana_val === 'hyrox' ? <PestanaHyrox atleta={atleta} hoy={hoy} /> : null}
                {pestana_val === 'rutina' ? <PestanaRutina atleta={atleta} coach={coach} hoy={hoy} sesion_elegida={parametros_val.get('s')} /> : null}
                {pestana_val === 'video' ? <PestanaVideo atleta={atleta} /> : null}
                {pestana_val === 'mensajes' ? <PestanaMensajes atleta={atleta} coach={coach} /> : null}
            </div>
        </section>
    );
}
