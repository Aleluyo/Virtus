'use client';

// IMPORTACIONES
import { useState } from 'react'; // Campos del formulario
import Link from 'next/link'; // Navegación interna
import clsx from 'clsx'; // Composición de clases condicionales
import BotonConfirmar from '@/componentes/ui/BotonConfirmar'; // Quitar en dos pasos
import CampoFormulario, { ConUnidad } from '@/componentes/ui/CampoFormulario'; // Campos
import GrupoPildoras from '@/componentes/ui/GrupoPildoras'; // Tipo de carrera
import ModalDashboard from '@/componentes/running/ModalDashboard'; // Modal del dashboard
import { IconoBorrar } from '@/componentes/running/Iconos'; // Ícono de quitar
import { useInterfazRunning } from '@/estado/useInterfazRunning'; // Mes del calendario
import { programar_carrera, quitar_programada } from '@/servicios/running'; // Carreras programadas
import { dia_plan } from '@/lib/calculos_entrenamiento'; // Plan del día
import { km_de_detalle, tipo_desde_titulo } from '@/lib/calculos_running'; // Datos del plan
import { clave_fecha, fecha_de_clave, sumar_dias } from '@/lib/fechas'; // Fechas
import { crear_uuid } from '@/lib/numeros'; // Ids
import { km_maximos, tipos_carrera } from '@/datos/running'; // Tipos de carrera y límite de distancia
import type { TipoCarrera, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsModalProgramar
{
    atleta: UsuarioAtleta;
    fecha: string | null;
    hoy: Date;
    al_cerrar: () => void;
}

// FUNCIONES
// Primer día libre desde hoy (mañana si hoy ya corrió) para programar
function fecha_por_defecto(atleta_val: UsuarioAtleta, hoy_val: Date)
{
    const clave_hoy = clave_fecha(hoy_val); // Hoy
    let fecha_val = atleta_val.datos.carreras.some((carrera_val) => carrera_val.fecha === clave_hoy) ? sumar_dias(hoy_val, 1) : new Date(hoy_val); // Candidato

    // Salta días que ya tienen carrera programada
    while (atleta_val.datos.plan_carreras.some((programada_val) => programada_val.fecha === clave_fecha(fecha_val)))
    {
        fecha_val = sumar_dias(fecha_val, 1);
    }

    return clave_fecha(fecha_val);
}

// COMPONENTE PRINCIPAL
// Programar o editar una carrera futura (openPlanModal de legacy)
export default function ModalProgramar({ atleta, fecha, hoy, al_cerrar }: PropsModalProgramar)
{
    const clave_hoy = clave_fecha(hoy); // Hoy
    const fecha_inicial = fecha && fecha >= clave_hoy ? fecha : fecha_por_defecto(atleta, hoy); // Día del modal
    const existente_val = atleta.datos.plan_carreras.find((programada_val) => programada_val.fecha === fecha_inicial) ?? null; // Ya programada
    const dia_val = dia_plan(atleta.disciplina, fecha_de_clave(fecha_inicial)); // Plan de ese día
    const del_plan = dia_val[0] === 'running'; // El plan marca running ese día
    const [campos_val, set_campos_val] = useState(() => ({
        fecha: fecha_inicial,
        km: existente_val?.km ? String(existente_val.km) : del_plan ? String(km_de_detalle(dia_val[2]) ?? '') : '',
        tipo: (existente_val?.tipo ?? (del_plan ? tipo_desde_titulo(dia_val[1]) : 'Rodaje')) as TipoCarrera,
        titulo: existente_val?.titulo ?? (del_plan ? dia_val[1] : ''),
        notas: existente_val?.notas ?? '',
    })); // Valores del formulario
    const [error_val, set_error_val] = useState({ campo: '', mensaje: '' }); // Error visible

    // Cambia un campo y limpia el error
    function cambiar(campo_val: string, valor_val: string)
    {
        set_error_val({ campo: '', mensaje: '' });
        set_campos_val({ ...campos_val, [campo_val]: valor_val });
    }

    // Valida y programa
    async function manejar_envio()
    {
        const km_txt = campos_val.km; // Distancia escrita

        if (!/^\d{4}-\d{2}-\d{2}$/.test(campos_val.fecha) || campos_val.fecha < clave_hoy)
        {
            set_error_val({ campo: 'fecha', mensaje: 'Elige hoy o una fecha futura.' });

            return;
        }

        if (km_txt !== '' && !(Number(km_txt) > 0 && Number(km_txt) <= km_maximos))
        {
            set_error_val({ campo: 'km', mensaje: `Revisa la distancia (0.1 a ${km_maximos} km).` });

            return;
        }

        if (campos_val.fecha === clave_hoy && !existente_val && atleta.datos.carreras.some((carrera_val) => carrera_val.fecha === campos_val.fecha))
        {
            set_error_val({ campo: 'fecha', mensaje: 'Ya registraste una carrera hoy. Elige otra fecha.' });

            return;
        }

        const fecha_nueva = fecha_de_clave(campos_val.fecha); // Fecha programada

        const guardada_val = await programar_carrera({
            id: existente_val ? existente_val.id : crear_uuid(),
            fecha: campos_val.fecha,
            tipo: campos_val.tipo || 'Rodaje',
            titulo: campos_val.titulo.trim() || campos_val.tipo,
            km: km_txt !== '' ? Math.round(Number(km_txt) * 10) / 10 : null,
            notas: campos_val.notas.trim(),
        }, existente_val?.id ?? null);

        if (!guardada_val)
        {
            return;
        }

        useInterfazRunning.setState({ mes_calendario: clave_fecha(new Date(fecha_nueva.getFullYear(), fecha_nueva.getMonth(), 1)) });
        al_cerrar();
    }

    return (
        <ModalDashboard
            antetitulo={existente_val ? 'Carrera programada' : 'Calendario'}
            titulo={existente_val ? 'Editar carrera programada' : 'Programar carrera'}
            al_cerrar={al_cerrar}
            al_enviar={manejar_envio}
            pie={(
                <>
                    {existente_val ? <BotonConfirmar className="btn btn-danger left" al_confirmar={async () => { if (await quitar_programada(existente_val.id)) { al_cerrar(); } }}><IconoBorrar />Quitar</BotonConfirmar> : null}
                    <button type="button" className="btn btn-ghost" data-cerrar>Cancelar</button>
                    <button type="submit" className="btn btn-primary">{existente_val ? 'Guardar cambios' : 'Programar'}</button>
                </>
            )}
        >
            <div className="grid2">
                <CampoFormulario etiqueta="Fecha">
                    <input className={clsx('input', error_val.campo === 'fecha' && 'is-invalid')} aria-invalid={error_val.campo === 'fecha' || undefined} type="date" name="date" value={campos_val.fecha} min={clave_hoy} required onChange={(evento_val) => cambiar('fecha', evento_val.target.value)} />
                </CampoFormulario>
                <CampoFormulario etiqueta={<>Distancia <span className="opt">· opcional</span></>}>
                    <ConUnidad unidad="km"><input className={clsx('input', error_val.campo === 'km' && 'is-invalid')} aria-invalid={error_val.campo === 'km' || undefined} name="km" type="number" step="0.1" min="0.1" max={km_maximos} inputMode="decimal" placeholder="8" value={campos_val.km} onChange={(evento_val) => cambiar('km', evento_val.target.value)} /></ConUnidad>
                </CampoFormulario>
            </div>
            <fieldset>
                <legend className="legend">Tipo de carrera</legend>
                <GrupoPildoras nombre="type" plano opciones={tipos_carrera} valor={campos_val.tipo} al_cambiar={(valor_nuevo) => cambiar('tipo', valor_nuevo)} />
            </fieldset>
            <CampoFormulario etiqueta={<>Nombre <span className="opt">· opcional</span></>}>
                <input className="input" name="title" type="text" maxLength={60} placeholder="Ej. Rodaje con el club" value={campos_val.titulo} onChange={(evento_val) => cambiar('titulo', evento_val.target.value)} />
            </CampoFormulario>
            <CampoFormulario etiqueta={<>Nota <span className="opt">· opcional</span></>}>
                <input className="input" name="notes" type="text" maxLength={120} placeholder="Ej. Zona 2, ruta del parque" value={campos_val.notas} onChange={(evento_val) => cambiar('notas', evento_val.target.value)} />
            </CampoFormulario>
            {!existente_val && del_plan ? <p className="plan-note">Tu plan semanal marca <b>{dia_val[1]}</b> este día. Si programas otra carrera, la tuya la reemplaza.</p> : null}
            {fecha_inicial === clave_hoy ? <Link className="small lime" href={`/atleta/running/registrar?fecha=${fecha_inicial}`} onClick={al_cerrar}>¿Ya corriste hoy? Registra la carrera →</Link> : null}
            <p className="form-msg" role="status" aria-live="polite">{error_val.mensaje}</p>
        </ModalDashboard>
    );
}
