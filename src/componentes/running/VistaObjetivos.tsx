'use client';

// IMPORTACIONES
import { useState } from 'react'; // Modal abierto
import clsx from 'clsx'; // Composición de clases condicionales
import BotonConfirmar from '@/componentes/ui/BotonConfirmar'; // Eliminar en dos pasos
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import Medidor from '@/componentes/ui/Medidor'; // Barra de avance
import KpiDashboard from '@/componentes/running/KpiDashboard'; // Indicador
import ModalNuevaMeta from '@/componentes/running/ModalNuevaMeta'; // Nueva meta
import { IconoBorrar, IconoEditar, IconoMas, IconoMedalla } from '@/componentes/running/Iconos'; // Íconos
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { eliminar_meta } from '@/servicios/running'; // Metas
import { calc_logros, etiqueta_meta, progreso_meta, rachas_semanales } from '@/lib/calculos_running'; // Lógica de running
import { formatear_fecha } from '@/lib/fechas'; // Fechas
import { formatear_numero } from '@/lib/formato'; // Formato de números
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import type { Carrera, MetaCarrera } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsTarjetaMeta
{
    meta: MetaCarrera;
    carreras: Carrera[];
    hoy: Date;
    al_editar: () => void;
}

// VARIABLES
// Nombre de cada tipo de meta en su insignia
const nombres_clase = { km: 'Kilómetros', carreras: 'Carreras', tiempo: 'Tiempo' };

// FUNCIONES
// Tarjeta de una meta con su avance, días restantes y detalle (card() de legacy)
function TarjetaMeta({ meta, carreras, hoy, al_editar }: PropsTarjetaMeta)
{
    const progreso_val = progreso_meta(meta, carreras, hoy); // Avance
    let detalle_val = ''; // Texto bajo la barra
    let restante_val = 'Sin fecha límite'; // Días que quedan

    // Meta de tiempo: compara con la mejor marca
    if (meta.clase === 'tiempo')
    {
        const mejor_val = progreso_val.mejor; // Mejor marca

        if (!mejor_val)
        {
            detalle_val = 'Aún no corres esa distancia.';
        }
        else if (progreso_val.cumplida)
        {
            detalle_val = `Lo lograste: ${formatear_tiempo(mejor_val.estimado_seg)} el ${formatear_fecha(mejor_val.carrera.fecha)}.`;
        }
        else
        {
            detalle_val = `Tu mejor: ${formatear_tiempo(mejor_val.estimado_seg)} · te faltan ${formatear_tiempo(mejor_val.estimado_seg - meta.objetivo)}.`;
        }
    }
    else
    {
        const unidad_val = meta.clase === 'km' ? 'km' : 'carreras'; // Unidad
        const actual_txt = meta.clase === 'km' ? formatear_numero(progreso_val.actual ?? 0, 1) : progreso_val.actual; // Avance en texto
        const faltan_txt = meta.clase === 'km' ? formatear_numero(progreso_val.faltan ?? 0, 1) : progreso_val.faltan; // Faltante en texto

        detalle_val = progreso_val.cumplida
            ? `¡Cumplida! Llevas ${actual_txt} ${unidad_val}.`
            : `Llevas ${actual_txt} de ${formatear_numero(meta.objetivo, meta.objetivo % 1 ? 1 : 0)} ${unidad_val} · faltan ${faltan_txt}.`;
        restante_val = `Quedan ${progreso_val.dias_restantes} día${progreso_val.dias_restantes === 1 ? '' : 's'}`;
    }

    return (
        <article className={clsx('goal', progreso_val.cumplida && 'done')}>
            <div className="card-head" style={{ margin: 0 }}>
                <span className={clsx('badge', progreso_val.cumplida ? 'good' : 'neutral')}>{progreso_val.cumplida ? 'Cumplida' : nombres_clase[meta.clase]}</span>
                <div className="row" style={{ gap: 6 }}>
                    <button type="button" className="ibtn" aria-label={`Editar meta ${etiqueta_meta(meta)}`} onClick={al_editar}><IconoEditar /></button>
                    <BotonConfirmar className="ibtn" aria-label={`Eliminar meta ${etiqueta_meta(meta)}`} al_confirmar={() => eliminar_meta(meta.id)}><IconoBorrar /></BotonConfirmar>
                </div>
            </div>
            <h3>{etiqueta_meta(meta)}</h3>
            <div className="goal-pct"><b>{Math.floor(progreso_val.porcentaje)}%</b><span>{restante_val}</span></div>
            <Medidor porcentaje={progreso_val.porcentaje} etiqueta_aria="Cumplimiento" />
            <p className="small muted">{detalle_val}</p>
        </article>
    );
}

// COMPONENTE PRINCIPAL
// Objetivos y desafíos: metas, rachas semanales y logros (VIEWS.objetivos de legacy)
export default function VistaObjetivos()
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const hoy_val = useHoy(); // Fecha de referencia
    const [modal_abierto, set_modal_abierto] = useState(false); // Modal de nueva meta
    const [meta_editando, set_meta_editando] = useState<MetaCarrera | null>(null); // Meta que se edita

    if (!atleta_val)
    {
        return null;
    }

    const carreras_val = atleta_val.datos.carreras; // Carreras del atleta
    const metas_val = atleta_val.datos.metas_carrera; // Metas del atleta
    const rachas_val = rachas_semanales(carreras_val, hoy_val); // Semanas activas
    const logros_val = calc_logros(carreras_val, metas_val, hoy_val); // Logros
    const desbloqueados_val = logros_val.filter((logro_val) => logro_val[2]).length; // Logros obtenidos
    const cumplidas_val = metas_val.filter((meta_val) => progreso_meta(meta_val, carreras_val, hoy_val).cumplida).length; // Metas cumplidas

    return (
        <section id="objetivos">
            <EncabezadoVista
                antetitulo="Running · Motivación"
                titulo="Objetivos y desafíos"
                entradilla="Crea metas, mira cuánto te falta y desbloquea logros."
                derecha={<button type="button" className="btn btn-primary" onClick={() => set_modal_abierto(true)}><IconoMas />Nueva meta</button>}
            />
            <div className="stats">
                <KpiDashboard etiqueta="Metas activas" valor={metas_val.length} nota={`${cumplidas_val} cumplida${cumplidas_val === 1 ? '' : 's'}`} estilo_nota={cumplidas_val ? 'good' : ''} />
                <KpiDashboard etiqueta="Racha actual" valor={<>{rachas_val.actual}<small>sem.</small></>} nota={rachas_val.semana_activa ? 'Esta semana ya cuenta' : 'Corre esta semana para seguir'} estilo_nota={rachas_val.semana_activa ? 'good' : ''} />
                <KpiDashboard etiqueta="Mejor racha" valor={<>{rachas_val.mejor}<small>sem.</small></>} nota="Semanas activas seguidas" />
                <KpiDashboard etiqueta="Logros" valor={<>{desbloqueados_val}<small>/ {logros_val.length}</small></>} nota="Desbloqueados" />
            </div>
            <div style={{ marginTop: 16 }} className="goals">
                {metas_val.length
                    ? metas_val.map((meta_val) => <TarjetaMeta key={meta_val.id} meta={meta_val} carreras={carreras_val} hoy={hoy_val} al_editar={() => set_meta_editando(meta_val)} />)
                    : <p className="small muted">Aún no tienes metas. Crea la primera.</p>}
            </div>
            <div className="main-grid">
                <div className="card">
                    <p className="card-t">Logros</p>
                    <div className="achv">
                        {logros_val.map(([nombre_val, descripcion_val, obtenido_val, avance_val]) => (
                            <div key={nombre_val} className={clsx('ach', obtenido_val && 'on')}>
                                <span className="ic"><IconoMedalla /></span>
                                <b>{nombre_val}</b>
                                <span>{descripcion_val}</span>
                                <em>{obtenido_val ? 'Desbloqueado' : avance_val}</em>
                            </div>
                        ))}
                    </div>
                </div>
                <div className="card">
                    <p className="card-t">Semanas activas · últimas 12</p>
                    <div className="streak">
                        <div><b>{rachas_val.actual}</b><span>seguidas</span></div>
                        <div><b>{rachas_val.mejor}</b><span>tu mejor racha</span></div>
                    </div>
                    <div className="weeks12" aria-label="Últimas 12 semanas">
                        {rachas_val.tira.map((semana_val) => (
                            <i
                                key={semana_val.lunes.getTime()}
                                className={clsx(semana_val.activa && 'on', semana_val.actual && 'now')}
                                title={`Semana del ${semana_val.lunes.getDate()} ${semana_val.lunes.toLocaleDateString('es-MX', { month: 'short' }).replace('.', '')}: ${semana_val.suma.cantidad} carreras · ${formatear_numero(semana_val.suma.km, 1)} km`}
                            />
                        ))}
                    </div>
                    <div className="card-head small muted" style={{ margin: '8px 0 0' }}><span>Hace 12 semanas</span><span>Esta semana</span></div>
                </div>
            </div>
            {modal_abierto ? <ModalNuevaMeta al_cerrar={() => set_modal_abierto(false)} /> : null}
            {meta_editando ? <ModalNuevaMeta meta={meta_editando} al_cerrar={() => set_meta_editando(null)} /> : null}
        </section>
    );
}
