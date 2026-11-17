'use client';

// IMPORTACIONES
import BotonConfirmar from '@/componentes/ui/BotonConfirmar'; // Eliminar en dos pasos
import { IconoBorrar, IconoEditar } from '@/componentes/running/Iconos'; // Íconos
import { eliminar_simulacro } from '@/servicios/hyrox'; // Borrado de simulacros
import { distribucion_tiempo, es_completo, estaciones_hechas, tiempo_total } from '@/lib/calculos_hyrox'; // Lógica de HYROX
import { formatear_fecha_anio } from '@/lib/fechas'; // Fechas
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import type { Simulacro } from '@/tipos/dominio'; // Simulacro

// TIPOS
interface PropsTablaSimulacros
{
    simulacros: Simulacro[];
    record: Simulacro | null;
    al_editar: (simulacro_val: Simulacro) => void;
}

// COMPONENTE PRINCIPAL
// Simulacros y bloques parciales de la categoría, del más reciente al más antiguo, con editar y eliminar
export default function TablaSimulacros({ simulacros, record, al_editar }: PropsTablaSimulacros)
{
    return (
        <div style={{ marginTop: 20 }}>
            <div className="sec-head"><h2>Simulacros y bloques registrados</h2></div>
            <div className="table-wrap">
                <table>
                    <thead>
                        <tr><th>Fecha</th><th className="num">Tiempo total</th><th className="num">Carrera</th><th className="num">Estaciones</th><th className="num">Roxzone</th><th>Notas</th><th className="num"><span className="sr">Acciones</span></th></tr>
                    </thead>
                    <tbody>
                        {simulacros.length ? simulacros.map((simulacro_val) =>
                        {
                            const { carrera, estaciones, roxzone } = distribucion_tiempo(simulacro_val); // Totales por bloque
                            const fecha_txt = formatear_fecha_anio(simulacro_val.fecha); // Fecha visible

                            return (
                                <tr key={simulacro_val.id}>
                                    <td>{fecha_txt}{simulacro_val.id === record?.id ? <span className="badge good" style={{ marginLeft: 8 }}>PR</span> : null}{es_completo(simulacro_val) ? null : <span className="badge neutral" style={{ marginLeft: 8 }}>Parcial · {estaciones_hechas(simulacro_val)}/8</span>}{simulacro_val.rama === 'Mujeres' ? <span className="badge neutral" style={{ marginLeft: 8 }}>Mujeres</span> : null}</td>
                                    <td className="num"><b>{formatear_tiempo(tiempo_total(simulacro_val))}</b></td>
                                    <td className="num">{carrera ? formatear_tiempo(carrera) : '—'}</td>
                                    <td className="num">{formatear_tiempo(estaciones)}</td>
                                    <td className="num">{roxzone ? formatear_tiempo(roxzone) : '—'}</td>
                                    <td className="notas muted">{simulacro_val.notas || '—'}</td>
                                    <td className="acts">
                                        <button type="button" className="ibtn" aria-label={`Editar registro del ${fecha_txt}`} onClick={() => al_editar(simulacro_val)}><IconoEditar /></button>
                                        <BotonConfirmar className="ibtn" aria-label={`Eliminar registro del ${fecha_txt}`} al_confirmar={() => { void eliminar_simulacro(simulacro_val.id); }}><IconoBorrar /></BotonConfirmar>
                                    </td>
                                </tr>
                            );
                        }) : (
                            <tr><td colSpan={7} className="empty">Aún no registras simulacros ni bloques en esta categoría.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
