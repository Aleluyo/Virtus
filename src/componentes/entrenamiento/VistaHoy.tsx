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
import { editar_sesion, marcar_mensajes_vistos, registrar_dia, useBorradorActual, useBorradorGuardado } from '@/servicios/entrenamiento'; // Sesión de fuerza
import { calc_racha, dia_plan_atleta, falta_split_virtus, hizo_sesion, plan_atleta, resumen_sesion, sin_splits_propios } from '@/lib/calculos_entrenamiento'; // Lógica de entrenamiento
import { clave_fecha, dia_semana, formatear_fecha, formatear_fecha_larga, lunes_de, sumar_dias } from '@/lib/fechas'; // Fechas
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
    const plan_val = plan_atleta(atleta); // Plan semanal (plantilla o splits propios)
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
                        <span style={{ width: '100%', maxWidth: 34, aspectRatio: 1, borderRadius: '50%', borderWidth: 2, borderColor: hecho_val || es_hoy ? 'var(--color-acento)' : 'var(--color-borde)', background: hecho_val ? 'var(--color-acento)' : 'transparent', borderStyle: descanso_val && !hecho_val ? 'dashed' : 'solid' }} />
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

    const [tipo_val, titulo_val, detalle_val] = dia_plan_atleta(atleta_val, hoy_val); // Lo que toca hoy
    const racha_val = calc_racha(atleta_val.datos.historial, plan_atleta(atleta_val), hoy_val); // Días seguidos
    const antetitulo_val = `Hoy · ${formatear_fecha_larga(hoy_val)}`; // "Hoy · jueves, 15 de octubre"
    const propias_val = atleta_val.rutina === 'propia'; // Usa splits propios
    const con_plan = !propias_val || Boolean(atleta_val.datos.plan_semanal); // Hay un plan que dice qué toca hoy
    const avisos_nodo = <Avisos mensajes={avisos_val.mensajes} videos={avisos_val.videos} />; // Tarjeta de avisos
    const clave_hoy = clave_fecha(hoy_val); // Hoy

    // Ya registró hoy y no hay borrador
    if (!guardado_val && hizo_sesion(atleta_val.datos.historial, clave_hoy))
    {
        const sesion_val = atleta_val.datos.historial.filter((sesion_item) => sesion_item.fecha === clave_hoy).pop(); // Última sesión de hoy

        return (
            <>
                <EncabezadoVista antetitulo={antetitulo_val} titulo="Sesión registrada." entradilla={`${sesion_val?.titulo} · ${sesion_val?.duracion_min} min. Racha actual: ${plural(racha_val, 'día', 'días')}.`} />
                {avisos_nodo}
                <div className="card">
                    <p className="card-t">Resumen</p>
                    {sesion_val ? <RejillaKpi columnas={3}><ResumenSesion sesion={sesion_val} /></RejillaKpi> : null}
                    <div className="row wrap" style={{ marginTop: 20 }}>
                        {sesion_val?.tipo === 'Fuerza' && sesion_val.ejercicios ? <Boton chico onClick={() => { editar_sesion(sesion_val, atleta_val); router.push('/atleta/registro'); }}>Editar entrenamiento</Boton> : null}
                        <Boton variante="contorno" chico href="/atleta/historial">Ver detalle en historial</Boton>
                        <Boton variante="fantasma" chico href="/atleta/plan">Ver plan de la semana</Boton>
                    </div>
                </div>
            </>
        );
    }

    // Usa la plantilla de VIRTUS pero aún no elige un split de su nivel: no hay predeterminado
    if (!guardado_val && falta_split_virtus(atleta_val))
    {
        return (
            <>
                <EncabezadoVista antetitulo={antetitulo_val} titulo="Elige tu split." entradilla={`VIRTUS tiene varios splits para tu nivel (${atleta_val.nivel}). Elige el que quieras usar y aquí verás lo que toca cada día.`} />
                {avisos_nodo}
                <Tarjeta como="div" titulo="Tu sesión">
                    <p className="muted" style={{ margin: '0 0 20px', lineHeight: 1.5 }}>Revisa la semana y los ejercicios de cada split antes de elegirlo.</p>
                    <Boton href="/atleta/plan">Elegir mi split</Boton>
                </Tarjeta>
            </>
        );
    }

    // Eligió personalizar pero aún no arma ningún split: no hay nada que registrar todavía
    if (!guardado_val && sin_splits_propios(atleta_val))
    {
        return (
            <>
                <EncabezadoVista antetitulo={antetitulo_val} titulo="Arma tu plan personalizado." entradilla="Elegiste personalizar tu plan, pero aún no creas tus splits. Cuando los armes, aquí verás lo que toca cada día." />
                {avisos_nodo}
                <Tarjeta como="div" titulo="Tu sesión">
                    <p className="muted" style={{ margin: '0 0 20px', lineHeight: 1.5 }}>Crea tus splits (Upper, Lower, Push, Pull, Legs, Full Body…) con sus ejercicios y asígnalos a los días de la semana.</p>
                    <Boton href="/atleta/plan">Personalizar mi plan</Boton>
                </Tarjeta>
            </>
        );
    }

    // Día de descanso del plan
    if (!guardado_val && con_plan && tipo_val === 'descanso')
    {
        const plan_val = plan_atleta(atleta_val); // Semana del plan
        const dias_hasta = [1, 2, 3, 4, 5, 6, 7].find((dias_val) => plan_val[(dia_semana(hoy_val) + dias_val) % 7][0] !== 'descanso'); // Días al siguiente entrenamiento
        const proximo_dia = dias_hasta ? plan_val[(dia_semana(hoy_val) + dias_hasta) % 7] : null; // Lo que toca ese día
        const proximo_val = proximo_dia && dias_hasta ? { titulo: proximo_dia[1], detalle: proximo_dia[2], cuando: dias_hasta === 1 ? 'Mañana' : formatear_fecha_larga(sumar_dias(hoy_val, dias_hasta)) } : null; // Próximo entrenamiento

        return (
            <>
                <EncabezadoVista antetitulo={antetitulo_val} titulo="Hoy toca descanso." entradilla={`${detalle_val}. El músculo crece cuando descansas.`} />
                <div className="hoy-grid">
                    <section className="card">
                        <p className="card-t">Tu próximo entrenamiento</p>
                        {proximo_val ? (
                            <>
                                <h2 className="next-t" style={{ margin: '0 0 6px' }}>{proximo_val.titulo}</h2>
                                <p className="muted small" style={{ margin: '0 0 20px' }}>{proximo_val.cuando} · {proximo_val.detalle}</p>
                            </>
                        ) : <p className="muted small" style={{ margin: '0 0 20px' }}>Tu plan no tiene más entrenamientos esta semana.</p>}
                        <div className="row wrap" style={{ gap: 12 }}>
                            <Boton variante="contorno" chico href="/atleta/plan">Ver mi plan</Boton>
                            <Boton variante="fantasma" chico onClick={() => { registrar_dia(atleta_val, hoy_val); router.push('/atleta/registro'); }}>¿Entrenaste igual? Registrar</Boton>
                        </div>
                    </section>
                    <div className="stack">
                        {avisos_nodo}
                        <div className="card">
                            <p className="card-t">Esta semana</p>
                            <SemanaMini atleta={atleta_val} hoy={hoy_val} />
                            <p className="muted small" style={{ marginTop: 16 }}>Racha actual: <b style={{ color: 'var(--color-texto)' }}>{plural(racha_val, 'día', 'días')}</b></p>
                        </div>
                    </div>
                </div>
            </>
        );
    }

    // Día de running del plan
    if (!guardado_val && con_plan && tipo_val === 'running')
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
    if (!guardado_val && con_plan && tipo_val === 'hyrox')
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
    const sin_rutinas = propias_val && !atleta_val.datos.rutinas.length; // Splits propios sin crear
    const con_previos = Object.keys(atleta_val.datos.ultima_vez).length > 0; // Ya registró alguna sesión de fuerza
    let entradilla_val = `${con_plan ? detalle_val + ' · ' : ''}Registra tu entrenamiento al terminar. Cada ejercicio viene con ${con_previos ? 'tu última vez o la carga de tu plan' : 'la carga sugerida por tu plan'}.`; // Texto bajo el título

    if (guardado_val)
    {
        entradilla_val = `Tienes un borrador del ${formatear_fecha(borrador_val.fecha)}. Sigue donde lo dejaste.`;
    }
    else if (propias_val && !atleta_val.datos.plan_semanal)
    {
        entradilla_val = 'Usas tu plan personalizado, pero aún no eliges qué toca cada día. Arma tu semana en Plan; mientras tanto puedes registrar el que quieras.';
    }
    else if (sin_rutinas)
    {
        entradilla_val = `${detalle_val}. Aún no armas sus ejercicios: agrégalos al registrar y se guardarán para la próxima vez.`;
    }

    return (
        <>
            <EncabezadoVista antetitulo={antetitulo_val} titulo={con_plan || guardado_val ? borrador_val.titulo : 'Tu sesión de hoy.'} entradilla={entradilla_val} />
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
                        <p className="muted small" style={{ marginTop: 16 }}>Racha actual: <b style={{ color: 'var(--color-texto)' }}>{plural(racha_val, 'día', 'días')}</b></p>
                        <p className="muted small" style={{ margin: '8px 0 0' }}>Plan activo: <b style={{ color: 'var(--color-texto)' }}>{propias_val ? 'Personalizado' : 'Plantilla de VIRTUS'}</b> · <Link href="/atleta/plan">Cambiar</Link></p>
                    </div>
                </div>
            </div>
        </>
    );
}
