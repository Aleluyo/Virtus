'use client';

// IMPORTACIONES
import { useState } from 'react'; // Campos locales
import Link from 'next/link'; // Enlace a Plan
import { useRouter } from 'next/navigation'; // Volver a Hoy al finalizar
import clsx from 'clsx'; // Composición de clases condicionales
import Boton from '@/componentes/ui/Boton'; // Botones de la marca
import CampoFormulario, { Selector } from '@/componentes/ui/CampoFormulario'; // Campos
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import EstadoVacio from '@/componentes/ui/EstadoVacio'; // Lista vacía
import AcordeonEjercicio from '@/componentes/entrenamiento/AcordeonEjercicio'; // Ejercicio con series
import TarjetasLaterales from '@/componentes/entrenamiento/TarjetasLaterales'; // Progreso y última vez
import ResumenSesion from '@/componentes/entrenamiento/ResumenSesion'; // Indicadores de una sesión
import { RejillaKpi } from '@/componentes/ui/Kpi'; // Rejilla de indicadores
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { cambiar_acordeon, descartar_borrador, editar_sesion, finalizar_borrador, guardar_borrador, registrar_dia, useAcordeonRegistro, useBorradorActual, useBorradorGuardado } from '@/servicios/entrenamiento'; // Sesión en curso
import { catalogo_ejercicios, catalogo_por_tipo, construir_ejercicios, dia_plan_atleta, falta_split_virtus, tipo_de_sesion, crear_ejercicio_borrador, info_split, opciones_sesion, resumen_sesion, series_hechas, sesion_fuerza_del_dia, sin_splits_propios, texto_ultima_vez, titulo_de_clave } from '@/lib/calculos_entrenamiento'; // Lógica de la sesión
import { clave_fecha, fecha_de_clave, formatear_fecha, formatear_fecha_larga, sumar_dias } from '@/lib/fechas'; // Fechas
import { formatear_hh_mm, parsear_hh_mm } from '@/lib/formato_tiempo'; // Duración
import type { Borrador, EjercicioBorrador, SesionHistorial, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsYaRegistrado
{
    atleta: UsuarioAtleta;
    sesion: SesionHistorial;
    hoy: Date;
}

// FUNCIONES
// Registrar un día que se le pasó (o editar el de ese día si ya tiene entrenamiento)
function OtroDia({ atleta, hoy }: { atleta: UsuarioAtleta; hoy: Date })
{
    const ayer_clave = clave_fecha(sumar_dias(hoy, -1)); // Último día que se puede elegir
    const [fecha_val, set_fecha_val] = useState(ayer_clave); // Día a registrar
    const [mensaje_val, set_mensaje_val] = useState(''); // Aviso del selector
    const sesion_elegida = sesion_fuerza_del_dia(atleta.datos.historial, fecha_val); // Ese día ya tiene entrenamiento

    // Empieza el registro del día elegido
    function registrar_elegido()
    {
        if (!fecha_val || fecha_val > ayer_clave)
        {
            set_mensaje_val('Elige un día anterior a hoy.');

            return;
        }

        registrar_dia(atleta, fecha_de_clave(fecha_val));
    }

    return (
        <div className="card log-form">
            <p className="card-t" style={{ margin: 0 }}>¿Se te pasó registrar otro día?</p>
            <div className="row wrap" style={{ alignItems: 'flex-end', gap: 12 }}>
                <CampoFormulario etiqueta="Día">
                    <input className="input" type="date" max={ayer_clave} value={fecha_val} onChange={(evento_val) => { set_mensaje_val(''); set_fecha_val(evento_val.target.value); }} />
                </CampoFormulario>
                {sesion_elegida
                    ? <Boton variante="contorno" onClick={() => editar_sesion(sesion_elegida, atleta)}>Editar el de ese día</Boton>
                    : <Boton variante="contorno" onClick={registrar_elegido}>Registrar ese día</Boton>}
            </div>
            <p className="form-msg" role="status" aria-live="polite">{mensaje_val || (sesion_elegida && fecha_val ? `El ${formatear_fecha(fecha_val)} ya tiene registrado «${sesion_elegida.titulo}».` : '')}</p>
        </div>
    );
}

// Ya registró hoy: resumen, corregir el entrenamiento o registrar un día que se le pasó
function YaRegistrado({ atleta, sesion, hoy }: PropsYaRegistrado)
{
    return (
        <>
            <EncabezadoVista antetitulo={`Hoy · ${formatear_fecha_larga(hoy)}`} titulo="Ya registraste tu entrenamiento de hoy." entradilla={`${sesion.titulo} · ${sesion.duracion_min} min. Solo se registra un entrenamiento de fuerza por día; si te equivocaste, puedes editarlo.`} />
            <div className="stack">
                <div className="card">
                    <p className="card-t">Resumen</p>
                    <RejillaKpi columnas={3}><ResumenSesion sesion={sesion} /></RejillaKpi>
                    <div className="row wrap" style={{ marginTop: 20 }}>
                        <Boton chico onClick={() => editar_sesion(sesion, atleta)}>Editar entrenamiento</Boton>
                        <Boton variante="contorno" chico href="/atleta/historial">Ver detalle en historial</Boton>
                    </div>
                </div>
                <OtroDia atleta={atleta} hoy={hoy} />
            </div>
        </>
    );
}

// Día de descanso del plan: no se precarga ningún split; puede entrenar igual (sesión extra) o registrar un día que se le pasó
function DiaDescanso({ atleta, hoy, detalle }: { atleta: UsuarioAtleta; hoy: Date; detalle: string })
{
    return (
        <>
            <EncabezadoVista antetitulo={`Hoy · ${formatear_fecha_larga(hoy)}`} titulo="Hoy toca descanso." entradilla={`${detalle}. Tu plan no tiene entrenamiento hoy; el músculo crece cuando descansas.`} />
            <div className="stack">
                <div className="card log-form">
                    <p className="card-t" style={{ margin: 0 }}>¿Entrenaste igual?</p>
                    <p className="muted small" style={{ margin: 0 }}>Registra una sesión extra de hoy; cuenta para tu historial y tus récords.</p>
                    <Boton variante="contorno" style={{ width: 'max-content' }} onClick={() => registrar_dia(atleta, hoy)}>Registrar sesión extra</Boton>
                </div>
                <OtroDia atleta={atleta} hoy={hoy} />
            </div>
        </>
    );
}

// COMPONENTE PRINCIPAL
// Registro de entrenamiento serie por serie; cada cambio se guarda como borrador (VIEWS.registro de legacy)
export default function VistaRegistro()
{
    const router = useRouter(); // Navegación
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const hoy_val = useHoy(); // Fecha de referencia
    const borrador_val = useBorradorActual(atleta_val, hoy_val); // Sesión en curso
    const guardado_val = useBorradorGuardado(); // Borrador ya empezado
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
    const split_val = info_split(borrador, atleta, hoy_val); // Encabezado del split
    const opciones_val = opciones_sesion(atleta, hoy_val); // Sesiones disponibles
    const primer_pendiente = borrador.ejercicios.findIndex((ejercicio_val) => series_hechas(ejercicio_val) < ejercicio_val.series.length); // Primer ejercicio incompleto
    const abiertos_val = abiertos ?? [primer_pendiente < 0 ? 0 : primer_pendiente]; // Abiertos al entrar
    const enfocado_val = enfocado >= borrador.ejercicios.length ? 0 : enfocado; // Ejercicio de las tarjetas
    const clave_hoy = clave_fecha(hoy_val); // Hoy
    const fecha_vista = borrador.fecha === clave_hoy ? hoy_val : fecha_de_clave(borrador.fecha); // Fecha del encabezado
    const sesion_hoy = sesion_fuerza_del_dia(atleta.datos.historial, clave_hoy); // Entrenamiento ya registrado hoy

    const editando_val = Boolean(borrador.id_sesion); // Corrige una sesión ya registrada
    const tipo_sesion = tipo_de_sesion(borrador, atleta); // Upper, Lower… si se sabe
    const catalogo_val = tipo_sesion ? catalogo_por_tipo(atleta, tipo_sesion) : catalogo_ejercicios(atleta); // Ejercicios que se pueden añadir
    const disponibles_val = catalogo_val.filter((nombre_val) => !borrador.ejercicios.some((ejercicio_val) => ejercicio_val.nombre === nombre_val)); // Sin los que ya están en la sesión

    // Ya entrenó hoy y no hay borrador en curso: un solo registro de fuerza por día
    if (!guardado_val && sesion_hoy && borrador.fecha === clave_hoy)
    {
        return <YaRegistrado atleta={atleta} sesion={sesion_hoy} hoy={hoy_val} />;
    }

    const [tipo_hoy, , detalle_hoy] = dia_plan_atleta(atleta, hoy_val); // Lo que toca hoy según el plan activo

    // Día de descanso y nada empezado: no se impone un split
    if (!guardado_val && borrador.fecha === clave_hoy && tipo_hoy === 'descanso')
    {
        return <DiaDescanso atleta={atleta} hoy={hoy_val} detalle={detalle_hoy} />;
    }

    // Usa la plantilla de VIRTUS pero aún no elige un split de su nivel: no se impone uno
    if (!guardado_val && !editando_val && falta_split_virtus(atleta))
    {
        return (
            <>
                <EncabezadoVista antetitulo="Registrar entrenamiento" titulo="Aún no eliges tu split." entradilla={`Para registrar, elige en Plan uno de los splits de VIRTUS para tu nivel (${atleta.nivel}).`} />
                <EstadoVacio><Link href="/atleta/plan">Elegir mi split</Link></EstadoVacio>
            </>
        );
    }

    // Eligió personalizar pero aún no arma ningún split: no se ofrece uno que no personalizó
    if (!guardado_val && !editando_val && sin_splits_propios(atleta))
    {
        return (
            <>
                <EncabezadoVista antetitulo="Registrar entrenamiento" titulo="Aún no personalizas tu plan." entradilla="Para registrar, primero crea tus splits (Upper, Lower, Push, Pull…) con sus ejercicios." />
                <EstadoVacio><Link href="/atleta/plan">Personalizar mi plan</Link></EstadoVacio>
            </>
        );
    }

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
        const nombre_val = nuevo_ejercicio; // Ejercicio elegido

        // Solo se pueden añadir ejercicios del catálogo, no nombres escritos a mano
        if (!catalogo_val.includes(nombre_val))
        {
            set_mensaje_val('Elige un ejercicio de la lista.');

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
            : { ...crear_ejercicio_borrador(nombre_val, 3, 0, 10, 'Nuevo en tu registro · escribe los kg y las reps de cada serie'), series: Array.from({ length: 3 }, () => ({ peso_asignado: 0, peso: '' as const, reps: '' as const })) }; // Ejercicio nuevo: kg por llenar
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

    // Sale del registro sin guardar; la sesión ya registrada no cambia
    function cancelar()
    {
        const con_series = borrador.ejercicios.some((ejercicio_val) => series_hechas(ejercicio_val)); // Hay algo capturado
        const pregunta_val = editando_val ? '¿Descartar los cambios? Tu entrenamiento registrado se queda como estaba.' : '¿Descartar este registro? Se perderán las series capturadas.'; // Confirmación

        if ((editando_val || con_series) && !confirm(pregunta_val))
        {
            return;
        }

        set_mensaje_val('');
        descartar_borrador();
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
            <EncabezadoVista antetitulo={`${borrador.fecha === clave_hoy ? 'Hoy' : 'Día anterior'} · ${formatear_fecha_larga(fecha_vista)}`} titulo={editando_val ? 'Editar entrenamiento' : 'Registro de entrenamiento'} entradilla={editando_val ? 'Corrige pesos, repeticiones o notas y guarda los cambios.' : undefined} />
            <div className="reg-layout">
                <div className="stack">
                    <section className="card">
                        <div className="row between wrap" style={{ alignItems: 'flex-start' }}>
                            <div>
                                <p className="card-t" style={{ margin: '0 0 6px' }}>Split del día</p>
                                <h2 className="split-h">{split_val.titulo}</h2>
                                {split_val.musculos.length ? <div className="tags" style={{ marginTop: 10 }}>{split_val.musculos.map((musculo_val) => <span key={musculo_val} className="tag">{musculo_val}</span>)}</div> : null}
                            </div>
                            {split_val.etiquetas.length ? <div className="tags">{split_val.etiquetas.map((etiqueta_val) => <span key={etiqueta_val} className="tag neon">{etiqueta_val}</span>)}</div> : null}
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
                            <label className="reg-stat reg-stat-edit">
                                <span>Duración <i aria-hidden="true">✎</i></span>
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
                            )) : <EstadoVacio>{borrador.clave.startsWith('l:') ? <>Entrenamiento libre: añade tus ejercicios abajo. Si los repites seguido, guárdalos como split en <Link href="/atleta/plan">Plan</Link>.</> : 'Este split aún no tiene ejercicios. Añade uno abajo.'}</EstadoVacio>}
                        </div>
                        <div className="add-ex" style={{ marginTop: 12 }}>
                            <Selector id="reg-newex" aria-label="Ejercicio a añadir" value={nuevo_ejercicio} disabled={!disponibles_val.length} onChange={(evento_val) => { set_mensaje_val(''); set_nuevo_ejercicio(evento_val.target.value); }}>
                                <option value="" disabled>{disponibles_val.length ? 'Elige un ejercicio para añadir…' : 'Ya añadiste todos los ejercicios disponibles'}</option>
                                {disponibles_val.map((nombre_val) => <option key={nombre_val} value={nombre_val}>{nombre_val}</option>)}
                            </Selector>
                            <Boton variante="fantasma" chico disabled={!nuevo_ejercicio} onClick={agregar_ejercicio}>Añadir ejercicio</Boton>
                        </div>
                    </div>
                    <section className="card">
                        <p className="card-t">Notas de la sesión</p>
                        <textarea className="input reg-notes" id="reg-notes" rows={3} placeholder="Escribe cómo te sentiste…" aria-label="Notas de la sesión" value={borrador.notas} onChange={(evento_val) => guardar({ notas: evento_val.target.value })} />
                        <div className="rpe">
                            <span>¿Qué tan duro fue? (RPE)<small className="muted">1 = muy fácil · 10 = al fallo</small></span>
                            <div className="rpe-pills" role="group" aria-label="Esfuerzo percibido de 1 a 10">
                                {Array.from({ length: 10 }, (_, indice_val) => indice_val + 1).map((valor_val) => (
                                    <button key={valor_val} type="button" className={clsx(borrador.rpe === valor_val && 'on')} aria-pressed={borrador.rpe === valor_val} onClick={() => guardar({ rpe: borrador.rpe === valor_val ? null : valor_val })}>{valor_val}</button>
                                ))}
                            </div>
                        </div>
                        <p className="form-msg" id="reg-msg" role="status" aria-live="polite">{mensaje_val}</p>
                        <div className="reg-pie">
                            <Boton onClick={finalizar}>{editando_val ? 'Guardar cambios' : 'Finalizar entrenamiento'}</Boton>
                            <span className="muted small" id="draft-status">{borrador.guardado_en ? `Se guarda solo · ${borrador.guardado_en}` : 'Se guarda solo mientras escribes.'}</span>
                            {guardado_val ? <button type="button" className="link-btn small" onClick={cancelar}>{editando_val ? 'Cancelar cambios' : 'Descartar registro'}</button> : null}
                        </div>
                    </section>
                </div>
                <aside className="stack reg-side" id="side-cards"><TarjetasLaterales atleta={atleta} ejercicio={borrador.ejercicios[enfocado_val]} /></aside>
            </div>
        </>
    );
}
