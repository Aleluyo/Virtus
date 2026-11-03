'use client';

// IMPORTACIONES
import Link from 'next/link'; // Navegación interna
import clsx from 'clsx'; // Composición de clases condicionales
import { carreras_entre, sumar_carreras } from '@/lib/calculos_running'; // Totales del mes
import { dia_plan } from '@/lib/calculos_entrenamiento'; // Plan del día
import { clave_fecha, dia_semana, fecha_de_clave, formatear_fecha, lunes_de, sumar_dias } from '@/lib/fechas'; // Fechas
import { capitalizar, formatear_numero } from '@/lib/formato'; // Formato de texto
import type { UsuarioAtleta } from '@/tipos/dominio'; // Atleta

// TIPOS
interface PropsCalendarioCarreras
{
    atleta: UsuarioAtleta;
    hoy: Date;
    mes_clave: string | null;
    al_cambiar_mes: (clave_mes: string) => void;
    al_ver: (id_carrera: string) => void;
    al_ver_dia: (clave_val: string) => void;
    al_programar: (clave_val: string) => void;
    al_registrar_dia: (clave_val: string) => void;
}

// VARIABLES
const letras_semana = ['L', 'M', 'M', 'J', 'V', 'S', 'D']; // Encabezado del calendario

// COMPONENTE PRINCIPAL
// Mes con las carreras hechas, programadas y del plan; días pasados registran y futuros programan (calHTML de legacy)
export default function CalendarioCarreras({ atleta, hoy, mes_clave, al_cambiar_mes, al_ver, al_ver_dia, al_programar, al_registrar_dia }: PropsCalendarioCarreras)
{
    const mes_val = mes_clave ? fecha_de_clave(mes_clave) : new Date(hoy.getFullYear(), hoy.getMonth(), 1); // Primer día del mes visible
    const fin_val = new Date(mes_val.getFullYear(), mes_val.getMonth() + 1, 1); // Primer día del mes siguiente
    const inicio_val = lunes_de(mes_val); // Primer lunes de la cuadrícula
    const celdas_val = Math.ceil((dia_semana(mes_val) + new Date(mes_val.getFullYear(), mes_val.getMonth() + 1, 0).getDate()) / 7) * 7; // Celdas de la cuadrícula
    const clave_hoy = clave_fecha(hoy); // Hoy
    const es_maximo = (mes_val.getFullYear() - hoy.getFullYear()) * 12 + mes_val.getMonth() - hoy.getMonth() >= 3; // Hasta 3 meses adelante
    const suma_val = sumar_carreras(carreras_entre(atleta.datos.carreras, mes_val, fin_val)); // Totales del mes
    const programadas_val = atleta.datos.plan_carreras.filter((programada_val) => { const fecha_val = fecha_de_clave(programada_val.fecha); return fecha_val >= mes_val && fecha_val < fin_val && programada_val.fecha >= clave_hoy && !atleta.datos.carreras.some((carrera_val) => carrera_val.fecha === programada_val.fecha); }).length; // Programadas pendientes

    // Mueve el calendario un mes
    function mover(meses_val: number)
    {
        al_cambiar_mes(clave_fecha(new Date(mes_val.getFullYear(), mes_val.getMonth() + meses_val, 1)));
    }

    return (
        <>
            <div className="card-head">
                <p className="card-t">{capitalizar(mes_val.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }))}</p>
                <div className="row" style={{ gap: 6 }}>
                    <button type="button" className="ibtn" aria-label="Mes anterior" onClick={() => mover(-1)}>‹</button>
                    <button type="button" className="ibtn" aria-label="Mes siguiente" disabled={es_maximo} onClick={() => mover(1)}>›</button>
                </div>
            </div>
            <div className="cal">
                {letras_semana.map((letra_val, indice_val) => <span key={indice_val} className="cal-h" aria-hidden="true">{letra_val}</span>)}
                {Array.from({ length: celdas_val }, (_, indice_val) =>
                {
                    const fecha_val = sumar_dias(inicio_val, indice_val); // Día de la celda
                    const clave_val = clave_fecha(fecha_val); // Clave del día
                    const es_hoy = clave_val === clave_hoy; // Es hoy
                    const corridas_val = atleta.datos.carreras.filter((carrera_val) => carrera_val.fecha === clave_val); // Carreras de ese día

                    // Fuera del mes
                    if (fecha_val.getMonth() !== mes_val.getMonth())
                    {
                        return <span key={indice_val} className="cal-d out" />;
                    }

                    // Día con carrera
                    if (corridas_val.length)
                    {
                        const km_val = corridas_val.reduce((suma_km, carrera_val) => suma_km + carrera_val.km, 0); // Km del día
                        const texto_aria = corridas_val.length === 1 ? `${formatear_fecha(clave_val)}: ${formatear_numero(km_val, 1)} km. Ver carrera` : `${formatear_fecha(clave_val)}: ${corridas_val.length} carreras. Ver carreras`; // Texto accesible

                        return (
                            <button key={indice_val} type="button" className={clsx('cal-d run', es_hoy && 'today')} aria-label={texto_aria} onClick={() => (corridas_val.length === 1 ? al_ver(corridas_val[0].id) : al_ver_dia(clave_val))}>
                                <span>{fecha_val.getDate()}</span><small>{formatear_numero(km_val, 1)}</small>
                            </button>
                        );
                    }

                    // Día pasado sin carrera
                    if (clave_val < clave_hoy)
                    {
                        return (
                            <button key={indice_val} type="button" className="cal-d" aria-label={`Registrar una carrera del ${formatear_fecha(clave_val)}`} onClick={() => al_registrar_dia(clave_val)}>
                                <span>{fecha_val.getDate()}</span>
                            </button>
                        );
                    }

                    const programada_val = atleta.datos.plan_carreras.find((item_val) => item_val.fecha === clave_val); // Carrera propia
                    const dia_val = dia_plan(atleta.disciplina, fecha_val); // Plan del día
                    const del_plan = !programada_val && dia_val[0] === 'running'; // Carrera del plan
                    let etiqueta_val = `Programar carrera el ${formatear_fecha(clave_val)}`; // Texto accesible

                    if (programada_val)
                    {
                        etiqueta_val = `${formatear_fecha(clave_val)}: ${programada_val.titulo} programada. Editar`;
                    }
                    else if (del_plan)
                    {
                        etiqueta_val = `${formatear_fecha(clave_val)}: ${dia_val[1]} del plan. Programar`;
                    }

                    return (
                        <button key={indice_val} type="button" className={clsx('cal-d', es_hoy && 'today', programada_val ? 'sched' : del_plan && 'plan')} aria-current={es_hoy ? 'date' : undefined} aria-label={etiqueta_val} onClick={() => al_programar(clave_val)}>
                            <span>{fecha_val.getDate()}</span>
                            {programada_val ? <small>{programada_val.km ? formatear_numero(programada_val.km, 1) : programada_val.tipo.slice(0, 3)}</small> : null}
                        </button>
                    );
                })}
            </div>
            <div className="cal-legend">
                <span><i className="lg run" />Corriste</span>
                <span><i className="lg sched" />Programada por ti</span>
                <span><i className="lg plan" />Del plan semanal</span>
                <span className="tot">{suma_val.cantidad} carrera{suma_val.cantidad === 1 ? '' : 's'} · {formatear_numero(suma_val.km, 1)} km{programadas_val ? ` · ${programadas_val} programada${programadas_val === 1 ? '' : 's'}` : ''}</span>
            </div>
            <p className="cal-hint">Toca un día futuro para programar una carrera, o uno pasado para registrarla. Los días punteados vienen de tu <Link href="/atleta/plan">plan semanal de {atleta.disciplina}</Link>.</p>
        </>
    );
}
