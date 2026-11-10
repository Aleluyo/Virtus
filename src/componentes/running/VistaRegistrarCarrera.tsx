'use client';

// IMPORTACIONES
import { useState } from 'react'; // Campos del formulario
import Link from 'next/link'; // Navegación interna
import { useRouter, useSearchParams } from 'next/navigation'; // ?fecha= y ?editar=
import clsx from 'clsx'; // Composición de clases condicionales
import BotonConfirmar from '@/componentes/ui/BotonConfirmar'; // Eliminar en dos pasos
import CampoFormulario, { ConUnidad, Selector } from '@/componentes/ui/CampoFormulario'; // Campos
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import GrupoPildoras from '@/componentes/ui/GrupoPildoras'; // Tipo de carrera
import CampoTiempo from '@/componentes/running/CampoTiempo'; // Tiempo total
import { IconoBorrar } from '@/componentes/running/Iconos'; // Ícono de eliminar
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { eliminar_carrera, guardar_carrera, mensaje_carrera_guardada } from '@/servicios/running'; // Carreras
import { calc_calorias, calc_velocidad, leer_tiempo, proyectar_tiempo, tipo_desde_titulo, validar_carrera } from '@/lib/calculos_running'; // Cálculos
import { dia_plan } from '@/lib/calculos_entrenamiento'; // Plan del día
import { clave_fecha, formatear_fecha } from '@/lib/fechas'; // Fechas
import { formatear_numero } from '@/lib/formato'; // Formato de números
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import { crear_uuid } from '@/lib/numeros'; // Ids
import { km_maximos, tipos_carrera } from '@/datos/running'; // Tipos de carrera y límite de distancia
import type { ValorTiempo } from '@/componentes/running/CampoTiempo'; // Valor del tiempo
import type { Carrera, TipoCarrera, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsFormularioCarrera
{
    atleta: UsuarioAtleta;
    hoy: Date;
    carrera: Carrera | null;
    fecha_previa: string | null;
}

// FUNCIONES
// Formulario y panel de cálculo; se monta con los valores iniciales de alta o edición
function FormularioCarrera({ atleta, hoy, carrera, fecha_previa }: PropsFormularioCarrera)
{
    const router = useRouter(); // Navegación
    const clave_hoy = clave_fecha(hoy); // Hoy
    const programada_val = fecha_previa ? atleta.datos.plan_carreras.find((item_val) => item_val.fecha === fecha_previa) ?? null : null; // Carrera programada ese día
    const [tipo_hoy, titulo_hoy] = dia_plan(atleta.disciplina, hoy); // Plan de hoy
    const tipo_inicial: TipoCarrera = carrera ? carrera.tipo : programada_val ? programada_val.tipo : tipo_hoy === 'running' && (!fecha_previa || fecha_previa === clave_hoy) ? tipo_desde_titulo(titulo_hoy) : 'Rodaje'; // Tipo sugerido
    const tiempo_inicial = carrera?.tiempo_seg ?? 0; // Segundos de la carrera editada
    const [campos_val, set_campos_val] = useState({
        fecha: carrera ? carrera.fecha : fecha_previa || clave_hoy,
        km: carrera ? String(carrera.km) : programada_val?.km ? String(programada_val.km) : '',
        tipo: tipo_inicial,
        titulo: carrera ? carrera.titulo : programada_val && programada_val.titulo !== programada_val.tipo ? programada_val.titulo : '',
        calorias: carrera && !carrera.calorias_auto ? String(carrera.calorias) : '',
        pulso: carrera?.pulso ? String(carrera.pulso) : '',
        notas: carrera?.notas ?? programada_val?.notas ?? '',
    }); // Valores del formulario
    const [tiempo_val, set_tiempo_val] = useState<ValorTiempo>(carrera ? { h: String(Math.floor(tiempo_inicial / 3600)), m: String(Math.floor(tiempo_inicial % 3600 / 60)), s: String(tiempo_inicial % 60) } : { h: '', m: '', s: '' }); // Tiempo total
    const [sensaciones_val, set_sensaciones_val] = useState(String(carrera?.sensaciones ?? 8)); // Sensaciones de 1 a 10
    const [error_val, set_error_val] = useState({ campo: '', mensaje: '' }); // Error visible
    const km_val = parseFloat(campos_val.km); // Distancia
    const segundos_val = leer_tiempo(tiempo_val.h, tiempo_val.m, tiempo_val.s); // Tiempo en segundos
    const valido_val = km_val > 0 && segundos_val > 0; // Hay datos para calcular
    const ritmo_val = valido_val ? segundos_val / km_val : 0; // Segundos por km

    // Cambia un campo y limpia el error
    function cambiar(campo_val: string, valor_val: string)
    {
        set_error_val({ campo: '', mensaje: '' });
        set_campos_val({ ...campos_val, [campo_val]: valor_val });
    }

    // Valida y guarda; vuelve a la bitácora al editar o a Mi actividad al crear
    async function manejar_envio(evento_val: React.FormEvent)
    {
        evento_val.preventDefault();

        const error_nuevo = validar_carrera({ fecha: campos_val.fecha, km: km_val, tiempo_seg: segundos_val, calorias: campos_val.calorias, pulso: campos_val.pulso }, clave_hoy); // Validación

        if (error_nuevo)
        {
            set_error_val(error_nuevo);

            return;
        }

        const tipo_val = campos_val.tipo || 'Libre'; // Tipo elegido
        const metas_val = await guardar_carrera({
            id: carrera ? carrera.id : crear_uuid(),
            fecha: campos_val.fecha,
            km: Math.round(km_val * 100) / 100,
            tiempo_seg: segundos_val,
            tipo: tipo_val,
            titulo: campos_val.titulo.trim() || tipo_val,
            calorias: campos_val.calorias !== '' ? Math.round(Number(campos_val.calorias)) : calc_calorias(km_val, atleta.peso),
            calorias_auto: campos_val.calorias === '',
            pulso: campos_val.pulso !== '' ? Math.round(Number(campos_val.pulso)) : 0,
            notas: campos_val.notas.trim(),
            sensaciones: Math.min(10, Math.max(1, Number(sensaciones_val) || 8)),
        }); // Metas cumplidas

        if (!metas_val)
        {
            return;
        }

        notificar(mensaje_carrera_guardada(carrera ? 'Cambios guardados' : 'Carrera guardada', metas_val));
        router.push(carrera ? '/atleta/running/bitacora' : '/atleta/running/actividad');
    }

    return (
        <div className="main-grid">
            <form className="card form" id="run-form" noValidate onSubmit={manejar_envio}>
                <div className="grid2">
                    <CampoFormulario etiqueta="Fecha">
                        <input className={clsx('input', error_val.campo === 'fecha' && 'is-invalid')} aria-invalid={error_val.campo === 'fecha' || undefined} type="date" name="date" value={campos_val.fecha} max={clave_hoy} required onChange={(evento_val) => cambiar('fecha', evento_val.target.value)} />
                    </CampoFormulario>
                    <CampoFormulario etiqueta="Distancia">
                        <ConUnidad unidad="km"><input className={clsx('input', error_val.campo === 'km' && 'is-invalid')} aria-invalid={error_val.campo === 'km' || undefined} name="km" type="number" step="0.01" min="0.1" max={km_maximos} inputMode="decimal" placeholder="8.00" value={campos_val.km} required onChange={(evento_val) => cambiar('km', evento_val.target.value)} /></ConUnidad>
                    </CampoFormulario>
                </div>
                <div className="field">
                    <span className="legend" id="tt-l">Tiempo total</span>
                    <div role="group" aria-labelledby="tt-l"><CampoTiempo valor={tiempo_val} invalido={error_val.campo === 'tiempo'} al_cambiar={(valor_nuevo) => { set_error_val({ campo: '', mensaje: '' }); set_tiempo_val(valor_nuevo); }} /></div>
                </div>
                <fieldset>
                    <legend className="legend">Tipo de carrera</legend>
                    <GrupoPildoras nombre="type" plano opciones={tipos_carrera} valor={campos_val.tipo} al_cambiar={(valor_nuevo) => cambiar('tipo', valor_nuevo)} />
                </fieldset>
                <CampoFormulario etiqueta={<>Nombre <span className="opt">· opcional</span></>}>
                    <input className="input" name="title" type="text" maxLength={60} placeholder="Ej. Rodaje por el parque" value={campos_val.titulo} onChange={(evento_val) => cambiar('titulo', evento_val.target.value)} />
                </CampoFormulario>
                <div className="grid2">
                    <CampoFormulario etiqueta={<>Calorías <span className="opt">· opcional</span></>}>
                        <ConUnidad unidad="kcal"><input className={clsx('input', error_val.campo === 'calorias' && 'is-invalid')} aria-invalid={error_val.campo === 'calorias' || undefined} name="cal" type="number" min="0" max="10000" inputMode="numeric" placeholder="Automático" value={campos_val.calorias} onChange={(evento_val) => cambiar('calorias', evento_val.target.value)} /></ConUnidad>
                    </CampoFormulario>
                    <CampoFormulario etiqueta={<>Pulso medio <span className="opt">· opcional</span></>}>
                        <ConUnidad unidad="lpm"><input className={clsx('input', error_val.campo === 'pulso' && 'is-invalid')} aria-invalid={error_val.campo === 'pulso' || undefined} name="hr" type="number" min="40" max="230" inputMode="numeric" placeholder="152" value={campos_val.pulso} onChange={(evento_val) => cambiar('pulso', evento_val.target.value)} /></ConUnidad>
                    </CampoFormulario>
                </div>
                <CampoFormulario etiqueta={<>Sensaciones <span className="opt">· cómo te sentiste</span></>}>
                    <Selector name="feel" value={sensaciones_val} onChange={(evento_val) => set_sensaciones_val(evento_val.target.value)}>
                        {Array.from({ length: 10 }, (_, indice_val) => indice_val + 1).map((valor_val) => <option key={valor_val} value={valor_val}>{valor_val} / 10</option>)}
                    </Selector>
                </CampoFormulario>
                <CampoFormulario etiqueta={<>Notas <span className="opt">· opcional</span></>}>
                    <textarea className="input" name="notes" rows={3} maxLength={500} placeholder="¿Cómo te sentiste? Piernas, clima, ruta…" value={campos_val.notas} onChange={(evento_val) => cambiar('notas', evento_val.target.value)} />
                </CampoFormulario>
                <p className="form-msg" role="status" aria-live="polite">{error_val.mensaje}</p>
                <div className="row">
                    <button className="btn btn-primary" type="submit">{carrera ? 'Guardar cambios' : 'Guardar carrera'}</button>
                    {carrera ? (
                        <>
                            <Link className="btn btn-ghost" href="/atleta/running/bitacora">Cancelar</Link>
                            <BotonConfirmar className="btn btn-danger" style={{ marginLeft: 'auto' }} al_confirmar={async () => { if (await eliminar_carrera(carrera.id)) { notificar('Carrera eliminada'); router.push('/atleta/running/bitacora'); } }}><IconoBorrar />Eliminar</BotonConfirmar>
                        </>
                    ) : null}
                </div>
            </form>
            <div className="card sticky" aria-live="polite">
                <p className="card-t">Cálculo automático</p>
                <div className="calc-result">
                    <span className="s-label muted small">Ritmo promedio</span>
                    <div className="calc-big" id="c-pace">{valido_val ? `${formatear_tiempo(ritmo_val)} /km` : '—'}</div>
                    <p className="calc-note" id="c-note">{valido_val ? `${formatear_numero(km_val, 2)} km en ${formatear_tiempo(segundos_val)}` : 'Escribe distancia y tiempo.'}</p>
                    <div className="breakdown">
                        <div><span>Velocidad media</span><b id="c-speed">{valido_val ? `${formatear_numero(calc_velocidad(km_val, segundos_val), 1)} km/h` : '—'}</b></div>
                        <div><span>Calorías</span><b id="c-cal">{campos_val.calorias !== '' ? `${formatear_numero(Number(campos_val.calorias))} kcal` : km_val > 0 ? `≈ ${formatear_numero(calc_calorias(km_val, atleta.peso))} kcal` : '—'}</b></div>
                        <div><span>Proyección 5 km</span><b id="c-5k">{valido_val ? formatear_tiempo(proyectar_tiempo(ritmo_val, 5)) : '—'}</b></div>
                        <div><span>Proyección 10 km</span><b id="c-10k">{valido_val ? formatear_tiempo(proyectar_tiempo(ritmo_val, 10)) : '—'}</b></div>
                    </div>
                </div>
                <p className="small muted" id="c-kcal" style={{ marginTop: 12 }}>
                    {campos_val.calorias !== '' ? 'Usaremos las calorías que escribiste.' : `Calorías aproximadas con tu peso de perfil (${formatear_numero(atleta.peso, 1)} kg). Si tu reloj te da el dato, escríbelo.`}
                </p>
            </div>
        </div>
    );
}

// COMPONENTE PRINCIPAL
// Registrar o editar una carrera, sin GPS en vivo (VIEWS.registrar de legacy)
export default function VistaRegistrarCarrera()
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const hoy_val = useHoy(); // Fecha de referencia
    const parametros_val = useSearchParams(); // ?fecha= o ?editar=

    if (!atleta_val)
    {
        return null;
    }

    const clave_hoy = clave_fecha(hoy_val); // Hoy
    const fecha_param = parametros_val.get('fecha'); // Día elegido en el calendario
    const fecha_previa = fecha_param && /^\d{4}-\d{2}-\d{2}$/.test(fecha_param) && fecha_param <= clave_hoy ? fecha_param : null; // Solo hoy o antes
    const id_editar = parametros_val.get('editar'); // Carrera a editar
    const carrera_val = id_editar ? atleta_val.datos.carreras.find((carrera_item) => carrera_item.id === id_editar) ?? null : null; // Carrera encontrada

    // La carrera ya no existe
    if (id_editar && !carrera_val)
    {
        return (
            <section id="registrar">
                <EncabezadoVista antetitulo="Running · Editar" titulo="No encontramos esa carrera." entradilla="Puede que la hayas eliminado." derecha={<div className="actions"><Link className="btn btn-ghost btn-sm" href="/atleta/running/bitacora">Ir a la bitácora</Link></div>} />
            </section>
        );
    }

    return (
        <section id="registrar">
            <EncabezadoVista
                antetitulo={carrera_val ? 'Running · Editar' : 'Running · Registro'}
                titulo={carrera_val ? 'Editar carrera' : 'Registrar una carrera'}
                entradilla={carrera_val ? `${carrera_val.titulo} · ${formatear_fecha(carrera_val.fecha)}` : 'Al terminar de correr, sin GPS en vivo. El ritmo y las calorías se calculan solos.'}
            />
            <FormularioCarrera key={(id_editar ?? '') + (fecha_previa ?? '')} atleta={atleta_val} hoy={hoy_val} carrera={carrera_val} fecha_previa={fecha_previa} />
        </section>
    );
}
