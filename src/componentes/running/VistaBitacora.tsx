'use client';

// IMPORTACIONES
import { useState } from 'react'; // Modal abierto
import Link from 'next/link'; // Navegación interna
import BotonConfirmar from '@/componentes/ui/BotonConfirmar'; // Eliminar en dos pasos
import CampoFormulario, { Selector } from '@/componentes/ui/CampoFormulario'; // Campos
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import KpiDashboard from '@/componentes/running/KpiDashboard'; // Indicador
import ModalCarrera from '@/componentes/running/ModalCarrera'; // Detalle de carrera
import { IconoBorrar, IconoDescargar, IconoEditar, IconoMas, IconoVer } from '@/componentes/running/Iconos'; // Íconos
import { useInterfazRunning } from '@/estado/useInterfazRunning'; // Filtros
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { descargar_archivo, eliminar_carrera } from '@/servicios/running'; // Carreras y descarga
import { filtrar_bitacora, sumar_carreras, texto_ritmo } from '@/lib/calculos_running'; // Filtros y totales
import { generar_csv_carreras } from '@/lib/csv'; // Exportación
import { clave_fecha, fecha_de_clave, formatear_fecha } from '@/lib/fechas'; // Fechas
import { capitalizar, formatear_numero } from '@/lib/formato'; // Formato de texto
import { formatear_duracion, formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import { periodos_bitacora, tipos_carrera } from '@/datos/running'; // Opciones de filtros

// COMPONENTE PRINCIPAL
// Bitácora: totales, búsqueda, filtros, tabla ordenable, acciones y CSV (VIEWS.bitacora de legacy)
export default function VistaBitacora()
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const hoy_val = useHoy(); // Fecha de referencia
    const interfaz_val = useInterfazRunning(); // Filtros y orden
    const [id_abierta, set_id_abierta] = useState<string | null>(null); // Carrera del modal

    if (!atleta_val)
    {
        return null;
    }

    const carreras_val = atleta_val.datos.carreras; // Todas las carreras
    const filtradas_val = filtrar_bitacora(carreras_val, interfaz_val.busqueda, interfaz_val.periodo_bitacora, interfaz_val.tipo_bitacora, interfaz_val.orden, interfaz_val.direccion, hoy_val); // Carreras visibles
    const suma_val = sumar_carreras(filtradas_val); // Totales visibles
    const total_val = carreras_val.length; // Total sin filtros
    const mas_larga = filtradas_val.reduce((maximo_val, carrera_val) => Math.max(maximo_val, carrera_val.km), 0); // Carrera más larga
    const carrera_abierta = carreras_val.find((carrera_val) => carrera_val.id === id_abierta); // Carrera del modal

    // Cambia el orden: misma columna invierte; nueva columna empieza descendente (ritmo ascendente)
    function ordenar(clave_val: string)
    {
        useInterfazRunning.setState({ direccion: interfaz_val.orden === clave_val ? -interfaz_val.direccion : clave_val === 'ritmo' ? 1 : -1, orden: clave_val });
    }

    // Exporta las carreras filtradas a CSV
    function exportar()
    {
        if (!filtradas_val.length)
        {
            notificar('No hay carreras para exportar', 'aviso');

            return;
        }

        descargar_archivo(generar_csv_carreras(filtradas_val), `virtus-carreras-${clave_fecha(hoy_val)}.csv`, 'text/csv;charset=utf-8');
        notificar(`${filtradas_val.length} carrera${filtradas_val.length === 1 ? '' : 's'} exportada${filtradas_val.length === 1 ? '' : 's'} a CSV`);
    }

    // Encabezado de columna que ordena
    function encabezado_orden(clave: string, texto: string, numerico?: boolean)
    {
        const activo_val = interfaz_val.orden === clave; // Columna actual

        return (
            <th className={numerico ? 'num' : undefined} aria-sort={activo_val ? (interfaz_val.direccion > 0 ? 'ascending' : 'descending') : undefined}>
                <button type="button" onClick={() => ordenar(clave)}>{texto}<i className="arr" aria-hidden="true">{activo_val ? (interfaz_val.direccion > 0 ? '↑' : '↓') : ''}</i></button>
            </th>
        );
    }

    return (
        <section id="bitacora">
            <EncabezadoVista
                antetitulo="Running · Registro"
                titulo="Bitácora de carreras"
                entradilla={<span id="log-count">{filtradas_val.length === total_val ? `${total_val} carrera${total_val === 1 ? '' : 's'} registrada${total_val === 1 ? '' : 's'}. Busca, filtra, ordena, edita o exporta.` : `Mostrando ${filtradas_val.length} de ${total_val} carreras.`}</span>}
                derecha={<div className="actions"><button type="button" className="btn btn-ghost" onClick={exportar}><IconoDescargar />Exportar CSV</button><Link className="btn btn-primary" href="/atleta/running/registrar"><IconoMas />Registrar carrera</Link></div>}
            />
            <div className="stats" id="log-kpis">
                <KpiDashboard etiqueta="Carreras" valor={suma_val.cantidad} nota={filtradas_val.length === total_val ? 'Todo tu historial' : 'Con los filtros actuales'} />
                <KpiDashboard etiqueta="Distancia" valor={<>{formatear_numero(suma_val.km, 1)}<small>km</small></>} nota={`Más larga: ${formatear_numero(mas_larga, 1)} km`} />
                <KpiDashboard etiqueta="Tiempo" valor={suma_val.tiempo_seg ? formatear_duracion(suma_val.tiempo_seg) : '0 min'} nota={suma_val.km ? `Ritmo medio ${texto_ritmo(suma_val.tiempo_seg, suma_val.km)} /km` : '—'} />
                <KpiDashboard etiqueta="Calorías" valor={<>≈ {formatear_numero(suma_val.calorias)}<small>kcal</small></>} nota="Aproximadas" />
            </div>
            <div className="card" style={{ marginTop: 16 }}>
                <div className="toolbar">
                    <CampoFormulario etiqueta="Buscar">
                        <input className="input" type="search" id="log-q" placeholder="Nombre, tipo, nota o fecha (ej. 14 sep)" autoComplete="off" value={interfaz_val.busqueda} onChange={(evento_val) => useInterfazRunning.setState({ busqueda: evento_val.target.value })} />
                    </CampoFormulario>
                    <CampoFormulario etiqueta="Periodo">
                        <Selector id="log-per" value={interfaz_val.periodo_bitacora} onChange={(evento_val) => useInterfazRunning.setState({ periodo_bitacora: evento_val.target.value })}>
                            {periodos_bitacora.map(([clave_val, texto_val]) => <option key={clave_val} value={clave_val}>{texto_val}</option>)}
                        </Selector>
                    </CampoFormulario>
                    <CampoFormulario etiqueta="Tipo">
                        <Selector id="log-type" value={interfaz_val.tipo_bitacora} onChange={(evento_val) => useInterfazRunning.setState({ tipo_bitacora: evento_val.target.value })}>
                            {['Todos', ...tipos_carrera].map((tipo_val) => <option key={tipo_val}>{tipo_val}</option>)}
                        </Selector>
                    </CampoFormulario>
                </div>
                <div className="table-wrap">
                    <table>
                        <caption className="sr">Bitácora de carreras</caption>
                        <thead>
                            <tr>
                                {encabezado_orden('fecha', 'Fecha')}
                                <th>Carrera</th>
                                {encabezado_orden('km', 'Distancia', true)}
                                {encabezado_orden('tiempo', 'Tiempo', true)}
                                {encabezado_orden('ritmo', 'Ritmo', true)}
                                {encabezado_orden('calorias', 'Calorías', true)}
                                <th className="num"><span className="sr">Acciones</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtradas_val.length ? filtradas_val.map((carrera_val) => (
                                <tr key={carrera_val.id}>
                                    <td>{capitalizar(formatear_fecha(carrera_val.fecha))}<small>{fecha_de_clave(carrera_val.fecha).getFullYear()}</small></td>
                                    <td>
                                        <div className="r-name">{carrera_val.titulo}</div>
                                        {carrera_val.titulo !== carrera_val.tipo || carrera_val.notas ? (
                                            <div className="r-sub">
                                                {carrera_val.titulo !== carrera_val.tipo ? <span className="badge neutral">{carrera_val.tipo}</span> : null}
                                                {carrera_val.notas ? <span className="small muted">Con notas</span> : null}
                                            </div>
                                        ) : null}
                                    </td>
                                    <td className="num">{formatear_numero(carrera_val.km, 2)} km</td>
                                    <td className="num">{formatear_tiempo(carrera_val.tiempo_seg)}</td>
                                    <td className="num">{texto_ritmo(carrera_val.tiempo_seg, carrera_val.km)} /km</td>
                                    <td className="num">{carrera_val.calorias_auto ? '≈ ' : ''}{formatear_numero(carrera_val.calorias)} kcal</td>
                                    <td className="acts">
                                        <button type="button" className="ibtn" aria-label={`Ver ${carrera_val.titulo} del ${formatear_fecha(carrera_val.fecha)}`} onClick={() => set_id_abierta(carrera_val.id)}><IconoVer /></button>
                                        <Link className="ibtn" href={`/atleta/running/registrar?editar=${carrera_val.id}`} aria-label={`Editar ${carrera_val.titulo} del ${formatear_fecha(carrera_val.fecha)}`}><IconoEditar /></Link>
                                        <BotonConfirmar className="ibtn" aria-label={`Eliminar ${carrera_val.titulo} del ${formatear_fecha(carrera_val.fecha)}`} al_confirmar={async () => { if (await eliminar_carrera(carrera_val.id)) { notificar('Carrera eliminada'); } }}><IconoBorrar /></BotonConfirmar>
                                    </td>
                                </tr>
                            )) : (
                                <tr><td colSpan={7} className="empty">{total_val ? 'No hay carreras con estos filtros.' : <>Aún no registras carreras. <Link href="/atleta/running/registrar" className="lime">Registra la primera</Link>.</>}</td></tr>
                            )}
                        </tbody>
                        {filtradas_val.length ? (
                            <tfoot>
                                <tr>
                                    <td colSpan={2}>{filtradas_val.length} carrera{filtradas_val.length === 1 ? '' : 's'}</td>
                                    <td className="num"><b>{formatear_numero(suma_val.km, 2)} km</b></td>
                                    <td className="num"><b>{formatear_duracion(suma_val.tiempo_seg)}</b></td>
                                    <td className="num">{texto_ritmo(suma_val.tiempo_seg, suma_val.km)} /km</td>
                                    <td className="num">≈ {formatear_numero(suma_val.calorias)} kcal</td>
                                    <td />
                                </tr>
                            </tfoot>
                        ) : null}
                    </table>
                </div>
            </div>
            {carrera_abierta ? <ModalCarrera carrera={carrera_abierta} al_cerrar={() => set_id_abierta(null)} /> : null}
        </section>
    );
}
