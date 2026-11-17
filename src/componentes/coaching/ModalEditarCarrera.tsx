'use client';

// IMPORTACIONES
import { useState } from 'react'; // Campos del formulario
import clsx from 'clsx'; // Clases condicionales
import BotonConfirmar from '@/componentes/ui/BotonConfirmar'; // Borrar en dos pasos
import CampoFormulario, { ConUnidad, Selector } from '@/componentes/ui/CampoFormulario'; // Campos
import GrupoPildoras from '@/componentes/ui/GrupoPildoras'; // Tipo de carrera
import CampoTiempo from '@/componentes/running/CampoTiempo'; // Tiempo total
import ModalDashboard from '@/componentes/running/ModalDashboard'; // Modal del dashboard
import { IconoBorrar } from '@/componentes/running/Iconos'; // Ícono de eliminar
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { eliminar_carrera_coach, guardar_carrera_coach } from '@/servicios/coach_running'; // Carreras del coach
import { calc_calorias, validar_carrera } from '@/lib/calculos_running'; // Cálculos
import { clave_fecha, formatear_fecha } from '@/lib/fechas'; // Fechas
import { formatear_numero } from '@/lib/formato'; // Formato de números
import { formatear_tiempo, hms_a_segundos, segundos_a_hms } from '@/lib/formato_tiempo'; // Tiempos
import { km_maximos, tipos_carrera } from '@/datos/running'; // Tipos y límite
import type { ValorTiempo } from '@/componentes/running/CampoTiempo'; // Valor del tiempo
import type { Carrera, TipoCarrera, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsModalEditarCarrera
{
    atleta: UsuarioAtleta;
    carrera: Carrera;
    al_cerrar: () => void;
}

// COMPONENTE PRINCIPAL
// El coach corrige o elimina una carrera registrada por su atleta
export default function ModalEditarCarrera({ atleta, carrera, al_cerrar }: PropsModalEditarCarrera)
{
    const hoy_val = useHoy(); // Fecha de referencia
    const clave_hoy = clave_fecha(hoy_val); // Hoy
    const [campos_val, set_campos_val] = useState({
        fecha: carrera.fecha,
        km: String(carrera.km),
        tipo: carrera.tipo,
        titulo: carrera.titulo === carrera.tipo ? '' : carrera.titulo,
        calorias: carrera.calorias_auto ? '' : String(carrera.calorias),
        pulso: carrera.pulso ? String(carrera.pulso) : '',
        notas: carrera.notas,
    }); // Valores del formulario
    const [tiempo_val, set_tiempo_val] = useState<ValorTiempo>(segundos_a_hms(carrera.tiempo_seg)); // Tiempo total
    const [sensaciones_val, set_sensaciones_val] = useState(String(carrera.sensaciones)); // Sensaciones 1–10
    const [error_val, set_error_val] = useState({ campo: '', mensaje: '' }); // Error visible
    const [guardando_val, set_guardando_val] = useState(false); // Evita dobles envíos

    // Guarda los cambios y cierra
    async function manejar_envio()
    {
        if (guardando_val)
        {
            return;
        }

        const km_val = parseFloat(campos_val.km); // Distancia
        const segundos_val = hms_a_segundos(tiempo_val.h, tiempo_val.m, tiempo_val.s); // Tiempo
        const error_nuevo = validar_carrera({ fecha: campos_val.fecha, km: km_val, tiempo_seg: segundos_val, calorias: campos_val.calorias, pulso: campos_val.pulso }, clave_hoy); // Validación

        if (error_nuevo)
        {
            set_error_val(error_nuevo);

            return;
        }

        set_guardando_val(true);
        const tipo_val = campos_val.tipo; // Tipo elegido
        const guardado_val = await guardar_carrera_coach(atleta, {
            ...carrera,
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
        }); // Carrera corregida
        set_guardando_val(false);

        if (guardado_val)
        {
            al_cerrar();
        }
    }

    // Elimina la carrera y cierra
    async function borrar()
    {
        if (await eliminar_carrera_coach(atleta, carrera.id))
        {
            al_cerrar();
        }
    }

    return (
        <ModalDashboard
            antetitulo={`Corregir carrera · ${formatear_fecha(carrera.fecha)}`}
            titulo={carrera.titulo}
            ancho
            al_cerrar={al_cerrar}
            al_enviar={manejar_envio}
            pie={(
                <>
                    <BotonConfirmar className="btn btn-danger btn-sm left" al_confirmar={borrar}><IconoBorrar />Eliminar</BotonConfirmar>
                    <button type="button" className="btn btn-ghost btn-sm" data-cerrar>Cerrar</button>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={guardando_val}>{guardando_val ? 'Guardando…' : 'Guardar cambios'}</button>
                </>
            )}
        >
            <div className="grid2">
                <CampoFormulario etiqueta="Fecha">
                    <input className={clsx('input', error_val.campo === 'fecha' && 'is-invalid')} aria-invalid={error_val.campo === 'fecha' || undefined} type="date" value={campos_val.fecha} max={clave_hoy} required onChange={(evento_val) => { set_error_val({ campo: '', mensaje: '' }); set_campos_val({ ...campos_val, fecha: evento_val.target.value }); }} />
                </CampoFormulario>
                <CampoFormulario etiqueta="Distancia">
                    <ConUnidad unidad="km"><input className={clsx('input', error_val.campo === 'km' && 'is-invalid')} aria-invalid={error_val.campo === 'km' || undefined} type="number" step="0.01" min="0.1" max={km_maximos} inputMode="decimal" value={campos_val.km} required onChange={(evento_val) => { set_error_val({ campo: '', mensaje: '' }); set_campos_val({ ...campos_val, km: evento_val.target.value }); }} /></ConUnidad>
                </CampoFormulario>
            </div>
            <div className="field">
                <span className="legend">Tiempo total</span>
                <CampoTiempo valor={tiempo_val} invalido={error_val.campo === 'tiempo'} al_cambiar={(valor_nuevo) => { set_error_val({ campo: '', mensaje: '' }); set_tiempo_val(valor_nuevo); }} />
            </div>
            <fieldset>
                <legend className="legend">Tipo de carrera</legend>
                <GrupoPildoras nombre="tipo-coach" plano opciones={tipos_carrera} valor={campos_val.tipo} al_cambiar={(valor_nuevo) => set_campos_val({ ...campos_val, tipo: valor_nuevo as TipoCarrera })} />
            </fieldset>
            <CampoFormulario etiqueta={<>Nombre <span className="opt">· opcional</span></>}>
                <input className="input" type="text" maxLength={60} placeholder="Ej. Rodaje por el parque" value={campos_val.titulo} onChange={(evento_val) => set_campos_val({ ...campos_val, titulo: evento_val.target.value })} />
            </CampoFormulario>
            <div className="grid2">
                <CampoFormulario etiqueta={<>Calorías <span className="opt">· opcional</span></>}>
                    <ConUnidad unidad="kcal"><input className={clsx('input', error_val.campo === 'calorias' && 'is-invalid')} aria-invalid={error_val.campo === 'calorias' || undefined} type="number" min="0" max="10000" inputMode="numeric" placeholder="Automático" value={campos_val.calorias} onChange={(evento_val) => { set_error_val({ campo: '', mensaje: '' }); set_campos_val({ ...campos_val, calorias: evento_val.target.value }); }} /></ConUnidad>
                </CampoFormulario>
                <CampoFormulario etiqueta={<>Pulso medio <span className="opt">· opcional</span></>}>
                    <ConUnidad unidad="lpm"><input className={clsx('input', error_val.campo === 'pulso' && 'is-invalid')} aria-invalid={error_val.campo === 'pulso' || undefined} type="number" min="40" max="230" inputMode="numeric" placeholder="152" value={campos_val.pulso} onChange={(evento_val) => { set_error_val({ campo: '', mensaje: '' }); set_campos_val({ ...campos_val, pulso: evento_val.target.value }); }} /></ConUnidad>
                </CampoFormulario>
            </div>
            <CampoFormulario etiqueta={<>Sensaciones <span className="opt">· cómo se sintió</span></>}>
                <Selector value={sensaciones_val} onChange={(evento_val) => set_sensaciones_val(evento_val.target.value)}>
                    {Array.from({ length: 10 }, (_, indice_val) => indice_val + 1).map((valor_val) => <option key={valor_val} value={valor_val}>{valor_val} / 10</option>)}
                </Selector>
            </CampoFormulario>
            <CampoFormulario etiqueta={<>Notas <span className="opt">· opcional</span></>}>
                <textarea className="input" rows={3} maxLength={500} placeholder="Cómo se sintió, ruta, clima…" value={campos_val.notas} onChange={(evento_val) => set_campos_val({ ...campos_val, notas: evento_val.target.value })} />
            </CampoFormulario>
            {parseFloat(campos_val.km) > 0 && hms_a_segundos(tiempo_val.h, tiempo_val.m, tiempo_val.s) > 0 ? (
                <p className="small muted" style={{ margin: 0 }}>
                    Ritmo: <b style={{ color: 'var(--color-texto)' }}>{formatear_tiempo(hms_a_segundos(tiempo_val.h, tiempo_val.m, tiempo_val.s) / parseFloat(campos_val.km))} /km</b>
                    {' · '}
                    {formatear_numero(parseFloat(campos_val.km), 2)} km en {formatear_tiempo(hms_a_segundos(tiempo_val.h, tiempo_val.m, tiempo_val.s))}
                </p>
            ) : null}
            <p className="form-msg" role="status" aria-live="polite">{error_val.mensaje}</p>
        </ModalDashboard>
    );
}
