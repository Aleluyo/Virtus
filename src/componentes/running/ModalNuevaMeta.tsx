'use client';

// IMPORTACIONES
import { useState } from 'react'; // Campos del formulario
import clsx from 'clsx'; // Composición de clases condicionales
import CampoFormulario, { ConUnidad, Selector } from '@/componentes/ui/CampoFormulario'; // Campos
import GrupoPildoras from '@/componentes/ui/GrupoPildoras'; // Tipo de meta
import CampoTiempo from '@/componentes/running/CampoTiempo'; // Tiempo objetivo
import ModalDashboard from '@/componentes/running/ModalDashboard'; // Modal del dashboard
import { guardar_meta } from '@/servicios/running'; // Metas
import { leer_tiempo } from '@/lib/calculos_running'; // Lectura del tiempo
import { crear_uuid } from '@/lib/numeros'; // Ids
import { distancias_carrera } from '@/datos/running'; // Distancias de competencia
import type { ValorTiempo } from '@/componentes/running/CampoTiempo'; // Valor del tiempo
import type { MetaCarrera, PeriodoMeta } from '@/tipos/dominio'; // Meta de carrera

// TIPOS
type ClaseMeta = MetaCarrera['clase'];

interface PropsModalNuevaMeta
{
    al_cerrar: () => void;
    meta?: MetaCarrera;
}

// VARIABLES
// Tipos de meta: [valor, texto]
const opciones_clase = [['km', 'Kilómetros'], ['carreras', 'Número de carreras'], ['tiempo', 'Tiempo en una distancia']] as const;

// FUNCIONES
// Segundos a los tres campos del tiempo
function tiempo_de_segundos(segundos_val: number): ValorTiempo
{
    return { h: String(Math.floor(segundos_val / 3600)), m: String(Math.floor(segundos_val % 3600 / 60)), s: String(segundos_val % 60) };
}

// COMPONENTE PRINCIPAL
// Nueva meta de km, de carreras o de tiempo; al editar, conserva el id y actualiza la meta (openGoalModal de legacy)
export default function ModalNuevaMeta({ al_cerrar, meta }: PropsModalNuevaMeta)
{
    const [clase_val, set_clase_val] = useState<ClaseMeta>(meta?.clase ?? 'km'); // Tipo de meta
    const [periodo_val, set_periodo_val] = useState<PeriodoMeta>(meta?.periodo ?? 'semana'); // Semanal o mensual
    const [objetivo_val, set_objetivo_val] = useState(meta && meta.clase !== 'tiempo' ? String(meta.objetivo) : ''); // Km o carreras
    const [distancia_val, set_distancia_val] = useState(String(meta?.distancia ?? distancias_carrera[0][0])); // Distancia de la meta de tiempo
    const [tiempo_val, set_tiempo_val] = useState<ValorTiempo>(meta?.clase === 'tiempo' ? tiempo_de_segundos(meta.objetivo) : { h: '', m: '', s: '' }); // Tiempo objetivo
    const [error_val, set_error_val] = useState({ campo: '', mensaje: '' }); // Error visible

    // Valida y guarda
    async function manejar_envio()
    {
        // Meta de tiempo
        if (clase_val === 'tiempo')
        {
            const segundos_val = leer_tiempo(tiempo_val.h, tiempo_val.m, tiempo_val.s); // Tiempo objetivo

            if (!(segundos_val > 0))
            {
                set_error_val({ campo: 'tiempo', mensaje: 'Escribe el tiempo objetivo (minutos y segundos de 0 a 59).' });

                return;
            }

            if (await guardar_meta({ id: meta?.id ?? crear_uuid(), clase: 'tiempo', distancia: parseFloat(distancia_val), objetivo: segundos_val }))
            {
                al_cerrar();
            }

            return;
        }

        const valor_val = parseFloat(objetivo_val); // Objetivo escrito

        if (!(valor_val > 0 && valor_val <= 2000) || (clase_val === 'carreras' && !Number.isInteger(valor_val)))
        {
            set_error_val({ campo: 'objetivo', mensaje: clase_val === 'km' ? 'Escribe los kilómetros (por ejemplo 40).' : 'Escribe un número entero de carreras.' });

            return;
        }

        if (await guardar_meta({ id: meta?.id ?? crear_uuid(), clase: clase_val, periodo: periodo_val, objetivo: valor_val }))
        {
            al_cerrar();
        }
    }

    return (
        <ModalDashboard
            antetitulo="Objetivos"
            titulo={meta ? 'Editar meta' : 'Nueva meta'}
            al_cerrar={al_cerrar}
            al_enviar={manejar_envio}
            pie={<><button type="button" className="btn btn-ghost" data-cerrar>Cancelar</button><button type="submit" className="btn btn-primary">{meta ? 'Guardar cambios' : 'Crear meta'}</button></>}
        >
            <fieldset>
                <legend className="legend">Tipo de meta</legend>
                <GrupoPildoras nombre="kind" plano opciones={opciones_clase} valor={clase_val} al_cambiar={(valor_nuevo) => { set_error_val({ campo: '', mensaje: '' }); set_clase_val(valor_nuevo as ClaseMeta); }} />
            </fieldset>
            {clase_val === 'tiempo' ? (
                <div className="form">
                    <CampoFormulario etiqueta="Distancia">
                        <Selector name="dist" value={distancia_val} onChange={(evento_val) => set_distancia_val(evento_val.target.value)}>
                            {distancias_carrera.map(([km_val, nombre_val]) => <option key={km_val} value={km_val}>{nombre_val}</option>)}
                        </Selector>
                    </CampoFormulario>
                    <div className="field">
                        <span className="legend" id="gt-l">Tiempo objetivo</span>
                        <div role="group" aria-labelledby="gt-l"><CampoTiempo valor={tiempo_val} invalido={error_val.campo === 'tiempo'} al_cambiar={(valor_nuevo) => { set_error_val({ campo: '', mensaje: '' }); set_tiempo_val(valor_nuevo); }} /></div>
                    </div>
                </div>
            ) : (
                <div className="grid2">
                    <CampoFormulario etiqueta="Periodo">
                        <Selector name="period" value={periodo_val} onChange={(evento_val) => set_periodo_val(evento_val.target.value as PeriodoMeta)}>
                            <option value="semana">Semanal</option>
                            <option value="mes">Mensual</option>
                        </Selector>
                    </CampoFormulario>
                    <CampoFormulario etiqueta="Objetivo">
                        <ConUnidad unidad={clase_val === 'km' ? 'km' : 'carreras'}>
                            <input className={clsx('input', error_val.campo === 'objetivo' && 'is-invalid')} aria-invalid={error_val.campo === 'objetivo' || undefined} name="goal" type="number" min="1" max="2000" step={clase_val === 'km' ? '0.5' : '1'} inputMode="decimal" placeholder="40" value={objetivo_val} onChange={(evento_val) => { set_error_val({ campo: '', mensaje: '' }); set_objetivo_val(evento_val.target.value); }} />
                        </ConUnidad>
                    </CampoFormulario>
                </div>
            )}
            <p className="small muted">{meta ? 'Los cambios se guardan sobre esta meta.' : 'Si ya tienes una meta igual (mismo tipo y periodo o distancia), se actualiza en lugar de duplicarse.'}</p>
            <p className="form-msg" role="status" aria-live="polite">{error_val.mensaje}</p>
        </ModalDashboard>
    );
}
