'use client';

// IMPORTACIONES
import { useState } from 'react'; // Campos del formulario
import clsx from 'clsx'; // Composición de clases condicionales
import CampoFormulario, { Selector } from '@/componentes/ui/CampoFormulario'; // Campos
import ModalDashboard from '@/componentes/running/ModalDashboard'; // Modal del dashboard
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { editar_simulacro, guardar_simulacro } from '@/servicios/hyrox'; // Guardado del simulacro
import { clave_fecha } from '@/lib/fechas'; // Fechas
import { formatear_ritmo, formatear_tiempo, parsear_tiempo, rellenar_2 } from '@/lib/formato_tiempo'; // Tiempos
import { categorias_hyrox, estaciones_hyrox } from '@/datos/estaciones_hyrox'; // Estaciones y categorías
import type { CategoriaHyrox, Simulacro } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsModalSimulacro
{
    categoria: CategoriaHyrox;
    ultimo: Simulacro | null;
    editando?: Simulacro | null;
    hoy: Date;
    al_cerrar: () => void;
}

// VARIABLES
// Los 8 km y las 8 transiciones
const ocho_val = [0, 1, 2, 3, 4, 5, 6, 7];

// COMPONENTE PRINCIPAL
// Registro de un simulacro: estaciones, splits y Roxzone, precargados con el último (buildModal y submitModal de legacy).
// Con `editando` corrige ese simulacro en lugar de crear uno nuevo.
export default function ModalSimulacro({ categoria, ultimo, editando, hoy, al_cerrar }: PropsModalSimulacro)
{
    const base_val = editando ?? ultimo; // Simulacro que precarga los campos
    const [fecha_val, set_fecha_val] = useState(editando?.fecha ?? clave_fecha(hoy)); // Fecha
    const [categoria_val, set_categoria_val] = useState(editando?.categoria ?? categoria); // Categoría
    const [estaciones_val, set_estaciones_val] = useState(() => ocho_val.map((indice_val) => (base_val ? formatear_tiempo(base_val.tiempos_estaciones[indice_val]) : ''))); // Tiempos de estación
    const [splits_val, set_splits_val] = useState(() => ocho_val.map((indice_val) => (base_val ? formatear_ritmo(base_val.splits_carrera[indice_val]) : ''))); // Splits por km
    const [roxzone_val, set_roxzone_val] = useState(() => ocho_val.map((indice_val) => (base_val ? String(base_val.tiempos_roxzone[indice_val]) : ''))); // Roxzone
    const [notas_val, set_notas_val] = useState(editando?.notas ?? ''); // Notas
    const [invalidas_val, set_invalidas_val] = useState<boolean[]>([]); // Estaciones con error
    const [guardando_val, set_guardando_val] = useState(false); // Escritura en Supabase en curso

    // Cambia un valor de una de las tres listas
    function cambiar_lista(set_lista: React.Dispatch<React.SetStateAction<string[]>>, indice_val: number, valor_val: string)
    {
        set_lista((lista_val) => lista_val.map((item_val, posicion_val) => (posicion_val === indice_val ? valor_val : item_val)));
    }

    // Valida las estaciones y guarda en Supabase; la fábrica de simulacros completa los splits y Roxzone vacíos
    async function manejar_guardar()
    {
        if (guardando_val)
        {
            return;
        }

        const tiempos_val = estaciones_val.map(parsear_tiempo); // Segundos por estación
        const errores_val = tiempos_val.map((segundos_val) => Number.isNaN(segundos_val) || segundos_val <= 0); // Estaciones inválidas

        set_invalidas_val(errores_val);

        if (errores_val.some(Boolean))
        {
            notificar('Revisa los tiempos de estación (formato mm:ss)', 'aviso');

            return;
        }

        set_guardando_val(true);

        const datos_val = {
            fecha: fecha_val || clave_fecha(hoy),
            categoria: categoria_val,
            tiempos_estaciones: tiempos_val,
            splits_carrera: splits_val.map(parsear_tiempo),
            tiempos_roxzone: roxzone_val.map((texto_val) => parseInt(texto_val)),
            notas: notas_val.trim(),
        }; // Lo capturado en el formulario
        const guardado_val = editando ? await editar_simulacro({ ...datos_val, id: editando.id }) : await guardar_simulacro(datos_val); // Si falla, el modal sigue abierto con lo capturado

        set_guardando_val(false);

        if (guardado_val)
        {
            al_cerrar();
        }
    }

    return (
        <ModalDashboard
            antetitulo={editando ? 'HYROX · Edición' : 'HYROX · Registro'}
            titulo={editando ? 'Editar Simulacro' : 'Registrar Bloque / Simulacro'}
            clase_zona="zona-hyrox"
            al_cerrar={al_cerrar}
            al_enviar={manejar_guardar}
            pie={<><button type="button" className="btn btn-ghost" data-cerrar>Cancelar</button><button type="submit" className="btn btn-primary" disabled={guardando_val}>{guardando_val ? 'Guardando…' : editando ? 'Guardar cambios' : 'Guardar Simulacro'}</button></>}
        >
            <div className="modal-sec">
                <div className="modal-sec-title">Información general</div>
                <div className="modal-grid2">
                    <CampoFormulario etiqueta="Fecha"><input className="input" type="date" style={{ height: 46, padding: '0 14px' }} value={fecha_val} autoFocus onChange={(evento) => set_fecha_val(evento.target.value)} /></CampoFormulario>
                    <CampoFormulario etiqueta="Categoría">
                        <Selector className="input sel-input" style={{ height: 46, paddingLeft: 14 }} value={categoria_val} onChange={(evento) => set_categoria_val(evento.target.value as CategoriaHyrox)}>
                            {categorias_hyrox.map((categoria_item) => <option key={categoria_item}>{categoria_item}</option>)}
                        </Selector>
                    </CampoFormulario>
                </div>
            </div>
            <div className="modal-sec">
                <div className="modal-sec-title">Tiempos por estación (mm:ss)</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    {estaciones_hyrox.map((estacion_val, indice_val) => (
                        <div key={estacion_val.numero} className="st-row">
                            <span className="st-row-num">{rellenar_2(estacion_val.numero)}</span>
                            <div style={{ flex: 1 }}><div className="st-row-name">{estacion_val.nombre}</div><div className="st-row-sub">{estacion_val.detalle}</div></div>
                            <input
                                className={clsx('st-row-input', invalidas_val[indice_val] && 'is-invalid')}
                                type="text"
                                inputMode="decimal"
                                placeholder={base_val ? formatear_tiempo(base_val.tiempos_estaciones[indice_val]) : 'mm:ss'}
                                value={estaciones_val[indice_val]}
                                aria-label={estacion_val.nombre}
                                aria-invalid={invalidas_val[indice_val] || undefined}
                                onChange={(evento) => cambiar_lista(set_estaciones_val, indice_val, evento.target.value)}
                            />
                        </div>
                    ))}
                </div>
            </div>
            <div className="modal-sec">
                <div className="modal-sec-title">Splits de carrera (mm:ss por km intercalado)</div>
                <div className="splits-grid">
                    {ocho_val.map((indice_val) => (
                        <div key={indice_val} className="split-field">
                            <span>km {indice_val + 1}</span>
                            <input className="split-input" type="text" inputMode="decimal" placeholder={base_val ? formatear_ritmo(base_val.splits_carrera[indice_val]) : '4:12'} value={splits_val[indice_val]} aria-label={`Split km ${indice_val + 1}`} onChange={(evento) => cambiar_lista(set_splits_val, indice_val, evento.target.value)} />
                        </div>
                    ))}
                </div>
            </div>
            <div className="modal-sec">
                <div className="modal-sec-title">Roxzone por transición (segundos)</div>
                <div className="splits-grid">
                    {ocho_val.map((indice_val) => (
                        <div key={indice_val} className="split-field">
                            <span>Tx {indice_val + 1}</span>
                            <input className="split-input" type="number" inputMode="numeric" min={5} max={180} placeholder={base_val ? String(base_val.tiempos_roxzone[indice_val]) : '32'} value={roxzone_val[indice_val]} aria-label={`Roxzone transición ${indice_val + 1}`} onChange={(evento) => cambiar_lista(set_roxzone_val, indice_val, evento.target.value)} />
                        </div>
                    ))}
                </div>
            </div>
            <CampoFormulario etiqueta="Notas" style={{ marginBottom: 4 }}>
                <textarea className="input" rows={2} style={{ height: 'auto', padding: '10px 14px', resize: 'vertical' }} placeholder="Sensaciones, condiciones, equipo..." value={notas_val} onChange={(evento) => set_notas_val(evento.target.value)} />
            </CampoFormulario>
        </ModalDashboard>
    );
}
