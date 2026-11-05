'use client';

// IMPORTACIONES
import { useEffect, useState } from 'react'; // Avisos fijos al abrir y marcado de leídos
import Link from 'next/link'; // Navegación interna
import { useRouter } from 'next/navigation'; // Ir al registro
import Boton from '@/componentes/ui/Boton'; // Botones de la marca
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import Tarjeta from '@/componentes/ui/Tarjeta'; // Tarjeta
import { RejillaKpi } from '@/componentes/ui/Kpi'; // Rejilla de indicadores
import ResumenSesion from '@/componentes/entrenamiento/ResumenSesion'; // Indicadores de una sesión
import { FormularioBloque, FormularioSalida } from '@/componentes/entrenamiento/FormulariosRapidos'; // Running y HYROX rápidos
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { iniciar_borrador, marcar_mensajes_vistos, useBorradorActual, useBorradorGuardado } from '@/servicios/entrenamiento'; // Sesión de fuerza
import { calc_racha, clave_por_defecto, dia_plan, hizo_sesion, plan_de, resumen_sesion } from '@/lib/calculos_entrenamiento'; // Lógica de entrenamiento
import { clave_fecha, formatear_fecha, formatear_fecha_larga, lunes_de, sumar_dias } from '@/lib/fechas'; // Fechas
import { formatear_kg, plural } from '@/lib/formato'; // Formato de texto
import type { Mensaje, UsuarioAtleta, VideoTecnica } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsAvisos
{
    mensajes: Mensaje[];
    videos: VideoTecnica[];
}

// VARIABLES
const letras_semana = ['L', 'M', 'M', 'J', 'V', 'S', 'D']; // Iniciales de lunes a domingo

// FUNCIONES
// Mensajes del coach y revisiones nuevas (avisosHTML de legacy)
function Avisos({ mensajes, videos }: PropsAvisos)
{
    if (!mensajes.length && !videos.length)
    {
        return null;
    }

    return (
        <section className="card aviso" aria-label="Avisos">
            <p className="card-t">Avisos</p>
            <ul className="avisos">
                {mensajes.map((mensaje_val) => <li key={mensaje_val.id}><b>Mensaje de {mensaje_val.de}</b><span>{mensaje_val.texto}</span></li>)}
                {videos.map((video_val) => (
                    <li key={video_val.id}>
                        <b>Tu coach revisó «{video_val.ejercicio}»</b>
                        <span>{video_val.calificacion ? `Calificación ${video_val.calificacion}/5. ` : ''}{video_val.retroalimentacion ? video_val.retroalimentacion : plural(video_val.comentarios.length, 'comentario', 'comentarios') + '.'} También te lo enviamos por correo.</span>
                    </li>
                ))}
            </ul>
            {videos.length ? <Boton variante="contorno" chico href="/atleta/coach">Ver retroalimentación</Boton> : null}
        </section>
    );
}

// Círculos de lunes a domingo: hecho, hoy y descanso (weekMini de legacy)
function SemanaMini({ atleta, hoy }: { atleta: UsuarioAtleta; hoy: Date })
{
    const lunes_val = lunes_de(hoy); // Inicio de semana
    const plan_val = plan_de(atleta.disciplina); // Plan semanal
    const clave_hoy = clave_fecha(hoy); // Hoy

    return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', gap: 6 }}>
            {letras_semana.map((letra_val, indice_val) =>
            {
                const clave_val = clave_fecha(sumar_dias(lunes_val, indice_val)); // Día
                const hecho_val = hizo_sesion(atleta.datos.historial, clave_val); // Entrenó
                const es_hoy = clave_val === clave_hoy; // Es hoy
                const descanso_val = plan_val[indice_val][0] === 'descanso'; // Descanso del plan

                return (
                    <div key={indice_val} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, fontSize: 13, color: es_hoy ? 'var(--color-texto)' : 'var(--color-texto-tenue)', fontWeight: es_hoy ? 600 : 400 }}>
                        <span style={{ width: '100%', maxWidth: 34, aspectRatio: 1, borderRadius: '50%', border: `2px solid ${hecho_val || es_hoy ? 'var(--color-acento)' : 'var(--color-borde)'}`, background: hecho_val ? 'var(--color-acento)' : 'transparent', borderStyle: descanso_val && !hecho_val ? 'dashed' : 'solid' }} />
                        {letra_val}
                    </div>
                );
            })}
        </div>
    );
}

// COMPONENTE PRINCIPAL
// Hoy: cambia según el plan del día, la sesión registrada y el borrador (VIEWS.hoy de legacy)
export default function VistaHoy()
{
    const router = useRouter(); // Navegación
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const hoy_val = useHoy(); // Fecha de referencia
    const guardado_val = useBorradorGuardado(); // Borrador persistido
    const borrador_val = useBorradorActual(atleta_val, hoy_val); // Borrador visible
    const [avisos_val] = useState(() => ({
        mensajes: atleta_val?.datos.mensajes.filter((mensaje_val) => !mensaje_val.visto) ?? [],
        videos: atleta_val?.datos.videos.filter((video_val) => video_val.estado === 'Calificado' && video_val.visto === false) ?? [],
    })); // Avisos al abrir la vista; se quedan aunque se marquen leídos

    // Los mensajes se marcan leídos al abrir Hoy (BIND.hoy de legacy)
    useEffect(() =>
    {
        if (avisos_val.mensajes.length)
        {
            marcar_mensajes_vistos();
        }
    }, [avisos_val]);

    if (!atleta_val || !borrador_val)
    {
        return null;
    }

    const [tipo_val, titulo_val, detalle_val] = dia_plan(atleta_val.disciplina, hoy_val); // Lo que toca hoy
    const antetitulo_val = `Hoy · ${formatear_fecha_larga(hoy_val)}`; // "Hoy · jueves, 15 de octubre"
    const propias_val = atleta_val.rutina === 'propia'; // Usa rutinas propias
    const avisos_nodo = <Avisos mensajes={avisos_val.mensajes} videos={avisos_val.videos} />; // Tarjeta de avisos
    const clave_hoy = clave_fecha(hoy_val); // Hoy

    // Empieza un borrador y abre el registro
    function nuevo_registro(clave_val: string)
    {
        if (atleta_val)
        {
            iniciar_borrador(clave_val, atleta_val);
            router.push('/atleta/registro');
        }
    }

    // Ya registró hoy y no hay borrador
    if (!guardado_val && hizo_sesion(atleta_val.datos.historial, clave_hoy))
    {
        const sesion_val = atleta_val.datos.historial.filter((sesion_item) => sesion_item.fecha === clave_hoy).pop(); // Última sesión de hoy

        return (
            <>
                <EncabezadoVista antetitulo={antetitulo_val} titulo="Sesión registrada." entradilla={`${sesion_val?.titulo} · ${sesion_val?.duracion_min} min. Racha actual: ${calc_racha(atleta_val.datos.historial, atleta_val.disciplina, hoy_val)} días.`} />
                {avisos_nodo}
                <div className="card">
                    <p className="card-t">Resumen</p>
                    {sesion_val ? <RejillaKpi columnas={3}><ResumenSesion sesion={sesion_val} /></RejillaKpi> : null}
                    <div className="row wrap" style={{ marginTop: 20 }}>
                        <Boton variante="contorno" chico onClick={() => nuevo_registro(clave_por_defecto(atleta_val, hoy_val))}>Registrar otra sesión</Boton>
                        <Boton variante="fantasma" chico href="/atleta/historial">Ver historial</Boton>
                        <Boton variante="fantasma" chico href="/atleta/plan">{propias_val ? 'Ver mis rutinas' : 'Ver plan de la semana'}</Boton>
                    </div>
                </div>
            </>
        );
    }

    // Día de descanso del plan
    if (!guardado_val && !propias_val && tipo_val === 'descanso')
    {
        return (
            <>
                <EncabezadoVista antetitulo={antetitulo_val} titulo="Hoy toca descanso." entradilla={`${detalle_val}. El músculo crece cuando descansas.`} />
                {avisos_nodo}
                <Tarjeta como="div" titulo="¿Entrenaste igual?">
                    <p className="muted" style={{ margin: '0 0 20px', lineHeight: 1.5 }}>Puedes registrar una sesión extra de Upper Body. No cambia tu plan de la semana.</p>
                    <Boton variante="contorno" onClick={() => nuevo_registro('t:Upper Body')}>Registrar sesión</Boton>
                </Tarjeta>
            </>
        );
    }

    // Día de running del plan
    if (!guardado_val && !propias_val && tipo_val === 'running')
    {
        return (
            <>
                <EncabezadoVista antetitulo={antetitulo_val} titulo={titulo_val} entradilla={`${detalle_val} · Registra tu salida al terminar.`} />
                {avisos_nodo}
                <FormularioSalida atleta={atleta_val} hoy={hoy_val} />
            </>
        );
    }

    // Día de HYROX del plan
    if (!guardado_val && !propias_val && tipo_val === 'hyrox')
    {
        return (
            <>
                <EncabezadoVista antetitulo={antetitulo_val} titulo={titulo_val} entradilla={`${detalle_val} · Registra tu bloque al terminar.`} />
                {avisos_nodo}
                <FormularioBloque atleta={atleta_val} hoy={hoy_val} titulo={titulo_val} />
            </>
        );
    }

    const resumen_val = resumen_sesion(borrador_val); // Contadores del borrador
    const sin_rutinas = propias_val && !atleta_val.datos.rutinas.length; // Rutinas propias sin crear
    const con_previos = Object.keys(atleta_val.datos.ultima_vez).length > 0; // Ya registró alguna sesión de fuerza
    let entradilla_val = `${propias_val ? '' : detalle_val + ' · '}Registra tu entrenamiento al terminar. Cada ejercicio viene con ${con_previos ? 'tu última vez' : 'la carga sugerida por tu plan'}.`; // Texto bajo el título

    if (guardado_val)
    {
        entradilla_val = `Tienes un borrador del ${formatear_fecha(borrador_val.fecha)}. Sigue donde lo dejaste.`;
    }
    else if (sin_rutinas)
    {
        entradilla_val = 'Aún no tienes rutinas propias. Créalas en la sección Plan o registra una plantilla.';
    }

    return (
        <>
            <EncabezadoVista antetitulo={antetitulo_val} titulo={propias_val ? 'Tu sesión de hoy.' : borrador_val.titulo} entradilla={entradilla_val} />
            <div className="hoy-grid">
                <section className="card">
                    <p className="card-t">Tu sesión</p>
                    <ul className="preview-list">
                        {borrador_val.ejercicios.length ? borrador_val.ejercicios.map((ejercicio_val) => (
                            <li key={ejercicio_val.nombre}><span>{ejercicio_val.nombre}</span><span>{ejercicio_val.series.length} × {ejercicio_val.reps_objetivo} · {formatear_kg(ejercicio_val.peso_asignado)}</span></li>
                        )) : <li><span>Sin ejercicios</span><span /></li>}
                    </ul>
                    {guardado_val ? <p className="muted small" style={{ margin: '-8px 0 16px' }}>Borrador: {resumen_val.series_hechas} de {resumen_val.series_totales} series registradas.</p> : null}
                    <Link className="btn btn-primary btn-full" href="/atleta/registro">{guardado_val ? 'Continuar registro' : 'Registrar entrenamiento'}</Link>
                </section>
                <div className="stack">
                    {avisos_nodo}
                    <div className="card">
                        <p className="card-t">Esta semana</p>
                        <SemanaMini atleta={atleta_val} hoy={hoy_val} />
                        <p className="muted small" style={{ marginTop: 16 }}>Racha actual: <b style={{ color: 'var(--color-texto)' }}>{calc_racha(atleta_val.datos.historial, atleta_val.disciplina, hoy_val)} días</b></p>
                    </div>
                </div>
            </div>
        </>
    );
}
