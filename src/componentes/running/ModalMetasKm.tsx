'use client';

// IMPORTACIONES
import { useState } from 'react'; // Campos del formulario
import clsx from 'clsx'; // Composición de clases condicionales
import { ConUnidad } from '@/componentes/ui/CampoFormulario'; // Input con unidad
import ModalDashboard from '@/componentes/running/ModalDashboard'; // Modal del dashboard
import { guardar_metas_km } from '@/servicios/running'; // Metas de km
import type { PeriodoMeta, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsModalMetasKm
{
    atleta: UsuarioAtleta;
    al_cerrar: () => void;
}

// VARIABLES
// Campos del modal: [periodo, etiqueta, ejemplo, ayuda]
const campos_metas = [
    ['semana', 'Meta semanal', '15', 'Se reinicia cada lunes.'],
    ['mes', 'Meta mensual', '60', 'Se reinicia el día 1.'],
] as const;

// COMPONENTE PRINCIPAL
// Metas de kilómetros semanal y mensual (openKmGoals de legacy)
export default function ModalMetasKm({ atleta, al_cerrar }: PropsModalMetasKm)
{
    const meta_de = (periodo_val: PeriodoMeta) => atleta.datos.metas_carrera.find((meta_val) => meta_val.clase === 'km' && meta_val.periodo === periodo_val); // Meta actual
    const [valores_val, set_valores_val] = useState<Record<PeriodoMeta, string>>({ semana: String(meta_de('semana')?.objetivo ?? ''), mes: String(meta_de('mes')?.objetivo ?? '') }); // Campos
    const [error_val, set_error_val] = useState({ campo: '', mensaje: '' }); // Error visible

    // Valida (1 a 2,000 km, mensual ≥ semanal) y guarda
    async function manejar_envio()
    {
        const resultado_val: Record<PeriodoMeta, number | null> = { semana: null, mes: null }; // Objetivos redondeados a 0.5

        // Cada periodo
        for (const periodo_val of ['semana', 'mes'] as const)
        {
            const texto_val = valores_val[periodo_val]; // Valor escrito

            if (texto_val !== '' && !(Number(texto_val) > 0 && Number(texto_val) <= 2000))
            {
                set_error_val({ campo: periodo_val, mensaje: 'Escribe kilómetros entre 1 y 2,000.' });

                return;
            }

            resultado_val[periodo_val] = texto_val === '' ? null : Math.round(Number(texto_val) * 2) / 2;
        }

        if (resultado_val.semana && resultado_val.mes && resultado_val.mes < resultado_val.semana)
        {
            set_error_val({ campo: 'mes', mensaje: 'La meta mensual no puede ser menor que la semanal.' });

            return;
        }

        if (await guardar_metas_km(resultado_val))
        {
            al_cerrar();
        }
    }

    return (
        <ModalDashboard
            antetitulo="Objetivos de distancia"
            titulo="Metas de kilómetros"
            al_cerrar={al_cerrar}
            al_enviar={manejar_envio}
            pie={<><button type="button" className="btn btn-ghost" data-cerrar>Cancelar</button><button type="submit" className="btn btn-primary">Guardar metas</button></>}
        >
            <p className="small muted">Puedes tener las dos a la vez. Deja un campo vacío para no usar esa meta.</p>
            <div className="grid2">
                {campos_metas.map(([periodo_val, etiqueta_val, ejemplo_val, ayuda_val]) => (
                    <label key={periodo_val} className="field">
                        <span>{etiqueta_val}</span>
                        <ConUnidad unidad="km">
                            <input className={clsx('input', error_val.campo === periodo_val && 'is-invalid')} aria-invalid={error_val.campo === periodo_val || undefined} name={periodo_val} type="number" min="1" max="2000" step="0.5" inputMode="decimal" placeholder={ejemplo_val} value={valores_val[periodo_val]} onChange={(evento_val) => { set_error_val({ campo: '', mensaje: '' }); set_valores_val({ ...valores_val, [periodo_val]: evento_val.target.value }); }} />
                        </ConUnidad>
                        <span className="small muted" style={{ fontWeight: 400 }}>{ayuda_val}</span>
                    </label>
                ))}
            </div>
            <p className="form-msg" role="status" aria-live="polite">{error_val.mensaje}</p>
        </ModalDashboard>
    );
}
