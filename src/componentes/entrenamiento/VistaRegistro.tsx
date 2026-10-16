'use client';

// IMPORTACIONES
import { useState } from 'react'; // Campos locales
import { useRouter } from 'next/navigation'; // Volver a Hoy al finalizar
import clsx from 'clsx'; // Composición de clases condicionales
import Boton from '@/componentes/ui/Boton'; // Botones de la marca
import CampoFormulario, { Selector } from '@/componentes/ui/CampoFormulario'; // Campos
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import EstadoVacio from '@/componentes/ui/EstadoVacio'; // Lista vacía
import AcordeonEjercicio from '@/componentes/entrenamiento/AcordeonEjercicio'; // Ejercicio con series
import TarjetasLaterales from '@/componentes/entrenamiento/TarjetasLaterales'; // Progreso y última vez
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { cambiar_acordeon, finalizar_borrador, guardar_borrador, useAcordeonRegistro, useBorradorActual } from '@/servicios/entrenamiento'; // Sesión en curso
import { catalogo_ejercicios, construir_ejercicios, crear_ejercicio_borrador, info_split, opciones_sesion, resumen_sesion, series_hechas, texto_ultima_vez, titulo_de_clave } from '@/lib/calculos_entrenamiento'; // Lógica de la sesión
import { clave_fecha, fecha_de_clave, formatear_fecha_larga } from '@/lib/fechas'; // Fechas
import { formatear_numero } from '@/lib/formato'; // Formato de números
import { formatear_hh_mm, parsear_hh_mm } from '@/lib/formato_tiempo'; // Duración
import type { Borrador, EjercicioBorrador } from '@/tipos/dominio'; // Tipos de dominio

// COMPONENTE PRINCIPAL
// Registro de entrenamiento serie por serie; cada cambio se guarda como borrador (VIEWS.registro de legacy)
export default function VistaRegistro()
{
    const router = useRouter(); // Navegación
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const hoy_val = useHoy(); // Fecha de referencia
    const borrador_val = useBorradorActual(atleta_val, hoy_val); // Sesión en curso
    const { abiertos, enfocado } = useAcordeonRegistro(); // Ejercicios abiertos y enfocado
    const [duracion_txt, set_duracion_txt] = useState<string | null>(null); // Duración mientras se escribe
    const [nuevo_ejercicio, set_nuevo_ejercicio] = useState(''); // Ejercicio a añadir
    const [mensaje_val, set_mensaje_val] = useState(''); // Mensaje del formulario

    if (!atleta_val || !borrador_val)
    {
        return null;
    }

    const atleta = atleta_val; // Atleta no nulo
    const borrador = borrador_val; // Borrador no nulo
    const resumen_val = resumen_sesion(borrador); // Contadores
    const split_val = info_split(borrador, atleta.disciplina, atleta.creado, hoy_val); // Encabezado del split
    const opciones_val = opciones_sesion(atleta, hoy_val); // Sesiones disponibles
    const primer_pendiente = borrador.ejercicios.findIndex((ejercicio_val) => series_hechas(ejercicio_val) < ejercicio_val.series.length); // Primer ejercicio incompleto
    const abiertos_val = abiertos ?? [primer_pendiente < 0 ? 0 : primer_pendiente]; // Abiertos al entrar
    const enfocado_val = enfocado >= borrador.ejercicios.length ? 0 : enfocado; // Ejercicio de las tarjetas
    const clave_hoy = clave_fecha(hoy_val); // Hoy
    const fecha_vista = borrador.fecha === clave_hoy ? hoy_val : fecha_de_clave(borrador.fecha); // Fecha del encabezado

    if (!opciones_val.some(([clave_val]) => clave_val === borrador.clave))
    {
        opciones_val.unshift([borrador.clave, borrador.titulo]);
    }

    // Guarda el borrador con cambios
    function guardar(cambios_val: Partial<Borrador>)
    {
        set_mensaje_val('');
        guardar_borrador({ ...borrador, ...cambios_val });
    }

    // Reemplaza un ejercicio
    function cambiar_ejercicio(indice_val: number, ejercicio_nuevo: EjercicioBorrador)
    {
        guardar({ ejercicios: borrador.ejercicios.map((ejercicio_val, posicion_val) => (posicion_val === indice_val ? ejercicio_nuevo : ejercicio_val)) });
    }

    // Abre o cierra un ejercicio; al abrirlo alimenta las tarjetas laterales
    function alternar(indice_val: number)
    {
        const abierto_val = abiertos_val.includes(indice_val); // Estado actual

        cambiar_acordeon(abierto_val ? abiertos_val.filter((item_val) => item_val !== indice_val) : [...abiertos_val, indice_val], abierto_val ? enfocado_val : indice_val);
    }

    // Cambia de sesión; si ya hay series hechas pide confirmación
    function cambiar_sesion(clave_val: string)
    {
        if (borrador.ejercicios.some((ejercicio_val) => series_hechas(ejercicio_val)) && !confirm('Cambiar de sesión reinicia los ejercicios de este registro. ¿Continuar?'))
        {
            return;
        }

        cambiar_acordeon(null, 0);
        guardar({ clave: clave_val, titulo: titulo_de_clave(clave_val, atleta), ejercicios: construir_ejercicios(clave_val, atleta) });
    }

    // Añade un ejercicio con su última vez si existe
    function agregar_ejercicio()
    {
        const nombre_val = nuevo_ejercicio.trim(); // Nombre escrito

        if (nombre_val.length < 2)
        {
            set_mensaje_val('Escribe el nombre del ejercicio.');

            return;
        }

        if (borrador.ejercicios.some((ejercicio_val) => ejercicio_val.nombre === nombre_val))
        {
            set_mensaje_val('Ese ejercicio ya está en la sesión.');

            return;
        }

        const ultima_val = atleta.datos.ultima_vez[nombre_val]; // Registro previo
        const ejercicio_nuevo = ultima_val
            ? crear_ejercicio_borrador(nombre_val, ultima_val.series, ultima_val.peso, ultima_val.reps, `Última vez: ${texto_ultima_vez(ultima_val)}`)
            : crear_ejercicio_borrador(nombre_val, 3, 0, 10, 'Añadido por ti'); // Ejercicio nuevo
        const indice_nuevo = borrador.ejercicios.length; // Posición del nuevo

        cambiar_acordeon([...abiertos_val, indice_nuevo], indice_nuevo);
        guardar({ ejercicios: [...borrador.ejercicios, ejercicio_nuevo] });
        set_nuevo_ejercicio('');
    }

    // Quita un ejercicio
    function quitar_ejercicio(indice_val: number)
    {
        cambiar_acordeon(null, 0);
        guardar({ ejercicios: borrador.ejercicios.filter((_, posicion_val) => posicion_val !== indice_val) });
    }

    // Duración en hh:mm (1 a 600 minutos)
    function cambiar_duracion(texto_val: string)
    {
        const minutos_val = parsear_hh_mm(texto_val); // Minutos escritos

        set_duracion_txt(texto_val);

        if (minutos_val >= 1 && minutos_val <= 600)
        {
            guardar({ duracion_min: Math.round(minutos_val) });
        }
    }

    // Guarda en el historial y vuelve a Hoy
    function finalizar()
    {
        const error_val = finalizar_borrador(borrador); // Validación

        if (error_val)
        {
            set_mensaje_val(error_val);

            return;
        }

        router.push('/atleta/hoy');
    }

    return (
        <>
            <EncabezadoVista antetitulo={`Hoy · ${formatear_fecha_larga(fecha_vista)}`} titulo="Registro de entrenamiento" />
            <div className="reg-layout">
                <div className="stack">
                    <section className="card">
                        <div className="row between wrap" style={{ alignItems: 'flex-start' }}>
                            <div><p className="card-t" style={{ margin: '0 0 6px' }}>Split del día</p><h2 className="split-h">{split_val.encabezado}</h2></div>
                            <div className="tags">{split_val.etiquetas.map((etiqueta_val) => <span key={etiqueta_val} className="tag">{etiqueta_val}</span>)}</div>
                        </div>
                        <div className="reg-controls">
                            <CampoFormulario etiqueta="Fecha">
                                <input className="input" id="reg-date" type="date" value={borrador.fecha} max={clave_hoy} onChange={(evento_val) => evento_val.target.value && evento_val.target.value <= clave_hoy && guardar({ fecha: evento_val.target.value })} />
                            </CampoFormulario>
                            <CampoFormulario etiqueta="Sesión">
                                <Selector id="reg-key" aria-label="Sesión" value={borrador.clave} onChange={(evento_val) => cambiar_sesion(evento_val.target.value)}>
                                    {opciones_val.map(([clave_val, texto_val]) => <option key={clave_val} value={clave_val}>{texto_val}</option>)}
                                </Selector>
                            </CampoFormulario>
                        </div>
                        <div className="reg-stats">
                            <div className="reg-stat"><span>Ejercicios</span><b>{resumen_val.ejercicios_completos} / {resumen_val.ejercicios}</b></div>
                            <div className="reg-stat"><span>Series</span><b>{resumen_val.series_hechas} / {resumen_val.series_totales}</b></div>
                            <div className="reg-stat"><span>Volumen</span><b>{resumen_val.volumen ? formatear_numero(resumen_val.volumen) : '—'} kg</b></div>
                            <label className="reg-stat">
                                <span>Duración</span>
                                <input className="stat-input" id="reg-dur" value={duracion_txt ?? formatear_hh_mm(borrador.duracion_min)} inputMode="numeric" aria-label="Duración de la sesión, horas y minutos" onChange={(evento_val) => cambiar_duracion(evento_val.target.value)} onBlur={() => set_duracion_txt(null)} />
                            </label>
                        </div>
                    </section>
                    <div>
                        <p className="card-t">Ejercicios de hoy</p>
                        <div className="stack" style={{ gap: 12 }}>
                            {borrador.ejercicios.length ? borrador.ejercicios.map((ejercicio_val, indice_val) => (
                                <AcordeonEjercicio
                                    key={ejercicio_val.nombre + indice_val}
                                    ejercicio={ejercicio_val}
                                    indice={indice_val}
                                    abierto={abiertos_val.includes(indice_val)}
                                    al_alternar={() => alternar(indice_val)}
                                    al_cambiar={(ejercicio_nuevo) => cambiar_ejercicio(indice_val, ejercicio_nuevo)}
                                    al_quitar={() => quitar_ejercicio(indice_val)}
                                />
                            )) : <EstadoVacio>Esta rutina aún no tiene ejercicios. Añade uno abajo.</EstadoVacio>}
                        </div>
                        <div className="add-ex" style={{ marginTop: 12 }}>
                            <input className="input" id="reg-newex" list="ex-catalog" placeholder="Añadir otro ejercicio" aria-label="Nombre del ejercicio" value={nuevo_ejercicio} onChange={(evento_val) => { set_mensaje_val(''); set_nuevo_ejercicio(evento_val.target.value); }} />
                            <datalist id="ex-catalog">{catalogo_ejercicios(atleta).map((nombre_val) => <option key={nombre_val} value={nombre_val} />)}</datalist>
                            <Boton variante="fantasma" chico onClick={agregar_ejercicio}>Añadir ejercicio</Boton>
                        </div>
                    </div>
                    <section className="card">
                        <p className="card-t">Notas de la sesión</p>
                        <textarea className="input reg-notes" id="reg-notes" rows={3} placeholder="Escribe cómo te sentiste…" aria-label="Notas de la sesión" value={borrador.notas} onChange={(evento_val) => guardar({ notas: evento_val.target.value })} />
                        <div className="rpe">
                            <span>Esfuerzo percibido (RPE)</span>
                            <div className="rpe-pills" role="group" aria-label="Esfuerzo percibido de 1 a 10">
                                {Array.from({ length: 10 }, (_, indice_val) => indice_val + 1).map((valor_val) => (
                                    <button key={valor_val} type="button" className={clsx(borrador.rpe === valor_val && 'on')} aria-pressed={borrador.rpe === valor_val} onClick={() => guardar({ rpe: borrador.rpe === valor_val ? null : valor_val })}>{valor_val}</button>
                                ))}
                            </div>
                        </div>
                        <p className="form-msg" id="reg-msg" role="status" aria-live="polite">{mensaje_val}</p>
                        <div className="row wrap between">
                            <span className="muted small" id="draft-status">{borrador.guardado_en ? `Borrador guardado · ${borrador.guardado_en}` : 'Se guarda solo como borrador mientras escribes.'}</span>
                            <div className="row wrap">
                                <Boton variante="fantasma" onClick={() => { guardar({}); notificar('Borrador guardado'); }}>Guardar borrador</Boton>
                                <Boton onClick={finalizar}>Finalizar entrenamiento</Boton>
                            </div>
                        </div>
                    </section>
                </div>
                <aside className="stack reg-side">
                    <div className="stack" id="side-cards"><TarjetasLaterales atleta={atleta} ejercicio={borrador.ejercicios[enfocado_val]} /></div>
                </aside>
            </div>
        </>
    );
}
