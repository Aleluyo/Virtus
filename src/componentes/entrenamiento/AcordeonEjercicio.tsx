'use client';

// IMPORTACIONES
import { useState } from 'react'; // Pregunta de quitar ejercicio
import clsx from 'clsx'; // Composición de clases condicionales
import Boton from '@/componentes/ui/Boton'; // Botones del diálogo
import Modal from '@/componentes/ui/Modal'; // Confirmación de quitar ejercicio
import CampoFormulario, { ConUnidad } from '@/componentes/ui/CampoFormulario'; // Campos con etiqueta
import { series_hechas } from '@/lib/calculos_entrenamiento'; // Series con reps
import { formatear_kg, primer_entero } from '@/lib/formato'; // Formato de texto
import type { EjercicioBorrador, SerieBorrador } from '@/tipos/dominio'; // Ejercicio del borrador

// TIPOS
interface PropsAcordeonEjercicio
{
    ejercicio: EjercicioBorrador;
    indice: number;
    abierto: boolean;
    al_alternar: () => void;
    al_cambiar: (ejercicio_nuevo: EjercicioBorrador) => void;
    al_quitar: () => void;
}

// FUNCIONES
// Ícono de mancuerna del encabezado
function IconoMancuerna()
{
    return (
        <svg viewBox="0 0 32 32" width="26" height="26" fill="none" stroke="#A3A3A3" strokeWidth="1.6" aria-hidden="true"><path d="M5 12v8M9 9v14M23 9v14M27 12v8M9 16h14" /></svg>
    );
}

// Chip "Pendiente" o "k / n" (chipHTML de legacy)
function ChipAvance({ ejercicio }: { ejercicio: EjercicioBorrador })
{
    const total_val = ejercicio.series.length; // Series totales
    const hechas_val = series_hechas(ejercicio); // Series hechas

    if (!hechas_val)
    {
        return <span className="chip-s">Pendiente</span>;
    }

    return <span className={clsx('chip-s', hechas_val === total_val ? 'full' : 'part')}>{hechas_val} / {total_val}</span>;
}

// COMPONENTE PRINCIPAL
// Ejercicio desplegable con sus series (accHTML y setRow de legacy)
export default function AcordeonEjercicio({ ejercicio, indice, abierto, al_alternar, al_cambiar, al_quitar }: PropsAcordeonEjercicio)
{
    const [preguntando_val, set_preguntando_val] = useState(false); // true: diálogo de quitar abierto
    const hechas_val = series_hechas(ejercicio); // Series ya registradas

    // Cambia un campo de una serie (vacío se guarda como '')
    function cambiar_serie(indice_serie: number, campo_val: 'peso' | 'reps', texto_val: string)
    {
        const series_val = ejercicio.series.map((serie_val, posicion_val) => (posicion_val === indice_serie ? { ...serie_val, [campo_val]: texto_val === '' ? '' : Number(texto_val) } : serie_val)); // Series nuevas

        al_cambiar({ ...ejercicio, series: series_val });
    }

    // Marca la serie como hecha: conserva el peso escrito (o toma el asignado si está vacío) y, si no hay reps, usa las del objetivo
    function marcar_serie(indice_serie: number, marcada_val: boolean)
    {
        const series_val = ejercicio.series.map((serie_val, posicion_val): SerieBorrador =>
        {
            if (posicion_val !== indice_serie)
            {
                return serie_val;
            }

            if (!marcada_val)
            {
                return { ...serie_val, reps: '' };
            }

            return { ...serie_val, peso: serie_val.peso === '' ? serie_val.peso_asignado : serie_val.peso, reps: Number(serie_val.reps) > 0 ? serie_val.reps : primer_entero(ejercicio.reps_objetivo) || 10 };
        }); // Series nuevas

        al_cambiar({ ...ejercicio, series: series_val });
    }

    // Cambia el peso asignado del ejercicio; las series sin hacer toman el nuevo peso, las hechas conservan el que usaron
    function cambiar_asignado(texto_val: string)
    {
        const asignado_val = Math.min(500, Math.max(0, parseFloat(texto_val) || 0)); // Kilos asignados
        const series_val = ejercicio.series.map((serie_val): SerieBorrador =>
        {
            const sin_hacer = !(Number(serie_val.reps) > 0); // Aún sin reps
            const peso_previo = serie_val.peso === '' || Number(serie_val.peso) === serie_val.peso_asignado; // No cambió el peso a mano

            return { ...serie_val, peso_asignado: asignado_val, peso: sin_hacer && peso_previo ? asignado_val : serie_val.peso };
        }); // Series nuevas

        al_cambiar({ ...ejercicio, peso_asignado: asignado_val, series: series_val });
    }

    // Agrega una serie con el peso de la última
    function agregar_serie()
    {
        const ultima_val = ejercicio.series[ejercicio.series.length - 1]; // Serie anterior
        const asignado_val = ultima_val ? ultima_val.peso_asignado : ejercicio.peso_asignado; // Peso asignado

        al_cambiar({ ...ejercicio, series: [...ejercicio.series, { peso_asignado: asignado_val, peso: asignado_val, reps: '' }] });
    }

    // Quita una serie (siempre queda al menos una)
    function quitar_serie(indice_serie: number)
    {
        if (ejercicio.series.length > 1)
        {
            al_cambiar({ ...ejercicio, series: ejercicio.series.filter((_, posicion_val) => posicion_val !== indice_serie) });
        }
    }

    return (
        <article className={clsx('acc', abierto && 'open')}>
            <button type="button" className="acc-h" aria-expanded={abierto} onClick={al_alternar}>
                <span className="acc-thumb" aria-hidden="true"><IconoMancuerna /></span>
                <span className="acc-t">
                    <b>{indice + 1}. {ejercicio.nombre}</b>
                    <small>Objetivo: {ejercicio.series.length} × {ejercicio.reps_objetivo || '—'} · {formatear_kg(ejercicio.peso_asignado)}</small>
                </span>
                <ChipAvance ejercicio={ejercicio} />
                <i className="acc-chev" aria-hidden="true" />
            </button>
            <div className="acc-b">
                <div className="shead" aria-hidden="true"><span>Serie</span><span>Peso (kg)</span><span>Reps</span><span>Hecha</span><span /></div>
                {ejercicio.series.map((serie_val, indice_serie) =>
                {
                    const hecha_val = Number(serie_val.reps) > 0; // Serie completada: escribir las reps ya la marca

                    return (
                        <div key={indice_serie} className={clsx('srow', hecha_val && 'hecha')}>
                            <b>{indice_serie + 1}</b>
                            <input className="input reg-in" type="number" min="0" max="500" step="0.5" inputMode="decimal" placeholder={String(serie_val.peso_asignado || 'kg')} value={serie_val.peso} aria-label={`Peso, serie ${indice_serie + 1} de ${ejercicio.nombre}`} onChange={(evento_val) => cambiar_serie(indice_serie, 'peso', evento_val.target.value)} />
                            <input className="input reg-in" type="number" min="0" max="100" inputMode="numeric" placeholder={ejercicio.reps_objetivo || 'reps'} value={serie_val.reps} aria-label={`Repeticiones, serie ${indice_serie + 1} de ${ejercicio.nombre} (objetivo ${ejercicio.reps_objetivo || 'libre'})`} onChange={(evento_val) => cambiar_serie(indice_serie, 'reps', evento_val.target.value)} />
                            <label className="check" title="Hecha como el objetivo">
                                <input type="checkbox" className="reg-chk" checked={hecha_val} aria-label={`Serie ${indice_serie + 1} de ${ejercicio.nombre} hecha como el objetivo`} onChange={(evento_val) => marcar_serie(indice_serie, evento_val.target.checked)} />
                                <span className="check-box"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 7l3.5 3.5L12 4" /></svg></span>
                            </label>
                            <button type="button" className="icon-btn" aria-label={`Quitar serie ${indice_serie + 1}`} disabled={ejercicio.series.length < 2} onClick={() => quitar_serie(indice_serie)}>×</button>
                        </div>
                    );
                })}
                <p className="muted small srow-pista">Escribe las reps que hiciste, o toca ✓ si hiciste justo el objetivo.</p>
                <button type="button" className="add-set" onClick={agregar_serie}>+ Agregar serie</button>
                <details className="acc-objetivo">
                    <summary>Cambiar objetivo</summary>
                    <div className="grid2" style={{ gridTemplateColumns: 'repeat(2,minmax(0,180px))', marginTop: 12 }}>
                        <CampoFormulario etiqueta="Peso objetivo">
                            <ConUnidad unidad="kg"><input className="input" type="number" min="0" max="500" step="0.5" inputMode="decimal" placeholder="0" value={ejercicio.peso_asignado || ''} aria-label={`Peso objetivo de ${ejercicio.nombre}`} onChange={(evento_val) => cambiar_asignado(evento_val.target.value)} /></ConUnidad>
                        </CampoFormulario>
                        <CampoFormulario etiqueta="Reps objetivo">
                            <input className="input" type="text" inputMode="numeric" maxLength={7} placeholder="10 u 8–10" value={ejercicio.reps_objetivo} aria-label={`Repeticiones objetivo de ${ejercicio.nombre}`} onChange={(evento_val) => al_cambiar({ ...ejercicio, reps_objetivo: evento_val.target.value.replace(/[^\d–-]/g, '') })} />
                        </CampoFormulario>
                    </div>
                </details>
                <label className="field" style={{ marginTop: 12 }}>
                    <span className="muted small">Comentario del ejercicio (opcional)</span>
                    <input className="input reg-note" type="text" maxLength={120} placeholder="Cansancio, molestia, sin tiempo…" value={ejercicio.nota ?? ''} onChange={(evento_val) => al_cambiar({ ...ejercicio, nota: evento_val.target.value })} />
                </label>
                <div className="row between" style={{ marginTop: 10 }}>
                    <span className="muted small">{ejercicio.pista}</span>
                    <button type="button" className="link-btn small" onClick={() => set_preguntando_val(true)}>Quitar ejercicio</button>
                </div>
            </div>
            {preguntando_val ? (
                <Modal id_titulo={`titulo-quitar-${indice}`} al_cerrar={() => set_preguntando_val(false)}>
                    <div className="modal-card quitar-ej">
                        <p className="card-t" style={{ margin: 0 }}>¿Quitar este ejercicio?</p>
                        <div className="quitar-ej-cuerpo">
                            <span className="acc-thumb" aria-hidden="true"><IconoMancuerna /></span>
                            <div>
                                <h2 id={`titulo-quitar-${indice}`}>{indice + 1}. {ejercicio.nombre}</h2>
                                <p className="muted small" style={{ margin: 0 }}>Objetivo: {ejercicio.series.length} × {ejercicio.reps_objetivo || '—'} · {formatear_kg(ejercicio.peso_asignado)}</p>
                            </div>
                        </div>
                        <p className="muted small" style={{ margin: 0 }}>{hechas_val ? `Ya registraste ${hechas_val} de ${ejercicio.series.length} series; se perderán.` : 'Se quitará de la sesión de hoy.'}</p>
                        <div className="row wrap" style={{ gap: 8, justifyContent: 'flex-end' }}>
                            <Boton variante="fantasma" autoFocus onClick={() => set_preguntando_val(false)}>Cancelar</Boton>
                            <Boton variante="peligro" onClick={() => { set_preguntando_val(false); al_quitar(); }}>Sí, quitar</Boton>
                        </div>
                    </div>
                </Modal>
            ) : null}
        </article>
    );
}
