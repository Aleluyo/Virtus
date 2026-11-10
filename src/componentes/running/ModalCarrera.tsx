'use client';

// IMPORTACIONES
import Link from 'next/link'; // Navegación interna
import BotonConfirmar from '@/componentes/ui/BotonConfirmar'; // Borrar en dos pasos
import KpiDashboard from '@/componentes/running/KpiDashboard'; // Indicador del dashboard
import ModalDashboard from '@/componentes/running/ModalDashboard'; // Modal del dashboard
import { IconoBorrar, IconoEditar } from '@/componentes/running/Iconos'; // Íconos
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { eliminar_carrera } from '@/servicios/running'; // Borrado de carreras
import { calc_velocidad, texto_ritmo } from '@/lib/calculos_running'; // Ritmo y velocidad
import { fecha_de_clave, formatear_fecha_larga } from '@/lib/fechas'; // Fechas
import { capitalizar, formatear_numero } from '@/lib/formato'; // Formato de texto
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import type { Carrera } from '@/tipos/dominio'; // Carrera

// TIPOS
interface PropsModalCarrera
{
    carrera: Carrera;
    al_cerrar: () => void;
}

// COMPONENTE PRINCIPAL
// Detalle de una carrera con eliminar y editar (openRun de legacy)
export default function ModalCarrera({ carrera, al_cerrar }: PropsModalCarrera)
{
    // Elimina la carrera y cierra
    async function borrar()
    {
        if (!(await eliminar_carrera(carrera.id)))
        {
            return;
        }

        al_cerrar();
        notificar('Carrera eliminada');
    }

    return (
        <ModalDashboard
            antetitulo={capitalizar(formatear_fecha_larga(fecha_de_clave(carrera.fecha)))}
            titulo={carrera.titulo}
            ancho
            al_cerrar={al_cerrar}
            pie={(
                <>
                    <BotonConfirmar className="btn btn-danger btn-sm left" al_confirmar={borrar}><IconoBorrar />Eliminar</BotonConfirmar>
                    <button type="button" className="btn btn-ghost btn-sm" data-cerrar>Cerrar</button>
                    <Link className="btn btn-primary btn-sm" href={`/atleta/running/registrar?editar=${carrera.id}`} onClick={al_cerrar}><IconoEditar />Editar</Link>
                </>
            )}
        >
            <div className="badges-row">
                <span className="badge good">{carrera.tipo}</span>
                {carrera.calorias_auto ? <span className="badge neutral">Calorías estimadas</span> : null}
                {carrera.sensaciones ? <span className="badge neutral">Sensaciones {carrera.sensaciones}/10</span> : null}
            </div>
            <div className="stats three">
                <KpiDashboard interno etiqueta="Distancia" valor={<>{formatear_numero(carrera.km, 2)}<small>km</small></>} />
                <KpiDashboard interno etiqueta="Tiempo" valor={formatear_tiempo(carrera.tiempo_seg)} />
                <KpiDashboard interno etiqueta="Ritmo" valor={<>{texto_ritmo(carrera.tiempo_seg, carrera.km)}<small>/km</small></>} />
                <KpiDashboard interno etiqueta="Velocidad" valor={<>{formatear_numero(calc_velocidad(carrera.km, carrera.tiempo_seg), 1)}<small>km/h</small></>} />
                <KpiDashboard interno etiqueta="Calorías" valor={<>{carrera.calorias_auto ? '≈ ' : ''}{formatear_numero(carrera.calorias)}<small>kcal</small></>} />
                <KpiDashboard interno etiqueta="Pulso medio" valor={carrera.pulso ? <>{carrera.pulso}<small>lpm</small></> : '—'} />
            </div>
            {carrera.notas ? <div><p className="card-t" style={{ marginBottom: 8 }}>Notas</p><p className="notes-box">{carrera.notas}</p></div> : null}
        </ModalDashboard>
    );
}
