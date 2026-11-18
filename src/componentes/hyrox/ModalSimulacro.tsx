'use client';

// IMPORTACIONES
import { useState } from 'react'; // Campos del formulario
import CampoFormulario, { Selector } from '@/componentes/ui/CampoFormulario'; // Campos
import GrupoPildoras from '@/componentes/ui/GrupoPildoras'; // Simulacro completo o bloque parcial
import ModalDashboard from '@/componentes/running/ModalDashboard'; // Modal del dashboard
import { TarjetaCarrera, TarjetaEstacion, segundos_de } from '@/componentes/hyrox/TarjetasRegistro'; // Tarjetas de estación y carrera
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { editar_simulacro, guardar_simulacro } from '@/servicios/hyrox'; // Guardado del simulacro
import { detalle_estacion, es_completo } from '@/lib/calculos_hyrox'; // Completo o parcial y peso de cada estación
import { clave_fecha } from '@/lib/fechas'; // Fechas
import { formatear_ritmo, formatear_tiempo, parsear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import { categorias_hyrox, estaciones_hyrox, ramas_hyrox } from '@/datos/estaciones_hyrox'; // Estaciones, categorías y ramas
import { ultima_nota } from '@/lib/notas_coach'; // Indicación del coach por estación
import type { CategoriaHyrox, NotaCoach, RamaHyrox, Simulacro } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsModalSimulacro
{
    categoria: CategoriaHyrox;
    rama: RamaHyrox;
    ultimo: Simulacro | null;
    editando?: Simulacro | null;
    notas?: NotaCoach[]; // Indicaciones del coach
    hoy: Date;
    al_cerrar: () => void;
}

// VARIABLES
// Los 8 km y las 8 transiciones
const ocho_val = [0, 1, 2, 3, 4, 5, 6, 7];

// Tipos de registro: [valor, texto]
const tipos_registro = [['completo', 'Simulacro completo'], ['parcial', 'Bloque parcial']] as const;

// FUNCIONES
// Texto de un tramo para su campo; los tramos sin hacer (0) quedan vacíos
function texto_tramo(segundos_val: number | undefined, formatear_val: (segundos_val: number) => string)
{
    return segundos_val && segundos_val > 0 ? formatear_val(segundos_val) : '';
}

// Textos de los tres grupos de campos a partir de un simulacro; sin simulacro quedan vacíos
function campos_de(simulacro_val: Simulacro | null)
{
    return {
        estaciones: ocho_val.map((indice_val) => texto_tramo(simulacro_val?.tiempos_estaciones[indice_val], formatear_tiempo)),
        splits: ocho_val.map((indice_val) => texto_tramo(simulacro_val?.splits_carrera[indice_val], formatear_ritmo)),
        roxzone: ocho_val.map((indice_val) => texto_tramo(simulacro_val?.tiempos_roxzone[indice_val], String)),
    };
}

// COMPONENTE PRINCIPAL
// Registro de un simulacro: estaciones, splits y Roxzone, precargados con el último (buildModal y submitModal de legacy).
// Con `editando` corrige ese simulacro en lugar de crear uno nuevo. Un bloque parcial lleva solo las estaciones que se hicieron.
export default function ModalSimulacro({ categoria, rama, ultimo, editando, notas, hoy, al_cerrar }: PropsModalSimulacro)
{
    const base_val = editando ?? ultimo; // Simulacro que precarga los campos
    const [fecha_val, set_fecha_val] = useState(editando?.fecha ?? clave_fecha(hoy)); // Fecha
    const [categoria_val, set_categoria_val] = useState(editando?.categoria ?? categoria); // Categoría
    const [rama_val, set_rama_val] = useState<RamaHyrox>(editando ? editando.rama ?? 'Hombres' : rama); // Rama: define los pesos
    const [parcial_val, set_parcial_val] = useState(editando ? !es_completo(editando) : false); // Bloque parcial en lugar de simulacro completo
    const [estaciones_val, set_estaciones_val] = useState(() => campos_de(base_val).estaciones); // Tiempos de estación
    const [splits_val, set_splits_val] = useState(() => campos_de(base_val).splits); // Splits por km
    const [roxzone_val, set_roxzone_val] = useState(() => campos_de(base_val).roxzone); // Roxzone
    const [notas_val, set_notas_val] = useState(editando?.notas ?? ''); // Notas
    const [invalidas_val, set_invalidas_val] = useState<boolean[]>([]); // Estaciones con error
    const [guardando_val, set_guardando_val] = useState(false); // Escritura en Supabase en curso

    // Cambia un valor de una de las tres listas
    function cambiar_lista(set_lista: React.Dispatch<React.SetStateAction<string[]>>, indice_val: number, valor_val: string)
    {
        set_lista((lista_val) => lista_val.map((item_val, posicion_val) => (posicion_val === indice_val ? valor_val : item_val)));
    }

    // Ritmo medio de los km capturados y Roxzone total; null si no hay ninguno
    const ritmos_val = splits_val.map(segundos_de).filter((segundos_val): segundos_val is number => segundos_val !== null); // Splits válidos
    const ritmo_medio = ritmos_val.length ? Math.round(ritmos_val.reduce((suma_val, segundos_val) => suma_val + segundos_val, 0) / ritmos_val.length) : null; // Ritmo medio por km
    const transiciones_val = roxzone_val.map((texto_val) => parseInt(texto_val)).filter((segundos_val) => Number.isFinite(segundos_val) && segundos_val > 0); // Transiciones válidas
    const roxzone_total = transiciones_val.length ? transiciones_val.reduce((suma_val, segundos_val) => suma_val + segundos_val, 0) : null; // Roxzone total

    // Aplica el mismo ritmo a los 8 km; sin ritmo los vacía
    function aplicar_ritmo(segundos_val: number | null)
    {
        set_splits_val(ocho_val.map(() => (segundos_val ? formatear_ritmo(segundos_val) : '')));
    }

    // Reparte el Roxzone total entre las 8 transiciones (el resto, un segundo a las primeras); sin total las vacía
    function repartir_roxzone(segundos_val: number | null)
    {
        set_roxzone_val(ocho_val.map((indice_val) => (segundos_val ? String(Math.floor(segundos_val / 8) + (indice_val < segundos_val % 8 ? 1 : 0)) : '')));
    }

    // Cambia entre simulacro completo y bloque parcial. En un registro nuevo el bloque empieza vacío
    // (no se precarga el último simulacro) y al volver a completo se precarga de nuevo; al editar se conserva lo capturado.
    function cambiar_tipo(tipo_val: string)
    {
        const parcial_nuevo = tipo_val === 'parcial'; // Tipo elegido

        set_parcial_val(parcial_nuevo);
        set_invalidas_val([]);

        if (!editando)
        {
            const campos_val = campos_de(parcial_nuevo ? null : ultimo); // Campos del tipo elegido

            set_estaciones_val(campos_val.estaciones);
            set_splits_val(campos_val.splits);
            set_roxzone_val(campos_val.roxzone);
        }
    }

    // Valida las estaciones y guarda en Supabase; la fábrica completa los splits y Roxzone vacíos de un simulacro completo
    async function manejar_guardar()
    {
        if (guardando_val)
        {
            return;
        }

        const tiempos_val = estaciones_val.map((texto_val) => (texto_val.trim() ? parsear_tiempo(texto_val) : 0)); // Segundos por estación; vacía en 0
        const errores_val = tiempos_val.map((segundos_val, indice_val) => Number.isNaN(segundos_val) || segundos_val < 0 || (segundos_val === 0 && !(parcial_val && !estaciones_val[indice_val].trim()))); // Solo un bloque parcial admite estaciones vacías

        set_invalidas_val(errores_val);

        if (errores_val.some(Boolean))
        {
            notificar('Revisa los tiempos de estación (formato mm:ss)', 'aviso');

            return;
        }

        if (!tiempos_val.some((segundos_val) => segundos_val > 0))
        {
            notificar('Captura el tiempo de al menos una estación', 'aviso');

            return;
        }

        set_guardando_val(true);

        const datos_val = {
            fecha: fecha_val || clave_fecha(hoy),
            categoria: categoria_val,
            rama: rama_val,
            tiempos_estaciones: tiempos_val,
            splits_carrera: splits_val.map(parsear_tiempo),
            tiempos_roxzone: roxzone_val.map((texto_val) => parseInt(texto_val)),
            notas: notas_val.trim(),
        }; // Lo capturado en el formulario
        const guardado_val = editando ? await editar_simulacro({ ...datos_val, id: editando.id }, parcial_val) : await guardar_simulacro(datos_val, parcial_val); // Si falla, el modal sigue abierto con lo capturado

        set_guardando_val(false);

        if (guardado_val)
        {
            al_cerrar();
        }
    }

    return (
        <ModalDashboard
            antetitulo={editando ? 'HYROX · Edición' : 'HYROX · Registro'}
            titulo={editando ? (parcial_val ? 'Editar Bloque' : 'Editar Simulacro') : 'Registrar Bloque / Simulacro'}
            clase_zona="zona-hyrox"
            ancho_maximo={900}
            al_cerrar={al_cerrar}
            al_enviar={manejar_guardar}
            pie={<><button type="button" className="btn btn-ghost" data-cerrar>Cancelar</button><button type="submit" className="btn btn-primary" disabled={guardando_val}>{guardando_val ? 'Guardando…' : editando ? 'Guardar cambios' : parcial_val ? 'Guardar Bloque' : 'Guardar Simulacro'}</button></>}
        >
            <div className="modal-sec">
                <div className="modal-sec-title">Información general</div>
                <div role="group" aria-label="Tipo de registro" style={{ marginBottom: 12 }}><GrupoPildoras nombre="tipo-registro" opciones={tipos_registro} valor={parcial_val ? 'parcial' : 'completo'} al_cambiar={cambiar_tipo} /></div>
                <div className="modal-grid2">
                    <CampoFormulario etiqueta="Fecha"><input className="input" type="date" style={{ height: 46, padding: '0 14px' }} value={fecha_val} autoFocus onChange={(evento) => set_fecha_val(evento.target.value)} /></CampoFormulario>
                    <CampoFormulario etiqueta="Categoría">
                        <Selector className="input sel-input" style={{ height: 46, paddingLeft: 14 }} value={categoria_val} onChange={(evento) => set_categoria_val(evento.target.value as CategoriaHyrox)}>
                            {categorias_hyrox.map((categoria_item) => <option key={categoria_item}>{categoria_item}</option>)}
                        </Selector>
                    </CampoFormulario>
                </div>
                <div role="group" aria-label="Rama" style={{ marginTop: 12 }}><GrupoPildoras nombre="rama" opciones={ramas_hyrox} valor={rama_val} al_cambiar={(valor_nuevo) => set_rama_val(valor_nuevo as RamaHyrox)} /></div>
            </div>
            <div className="modal-sec">
                <div className="modal-sec-title">Carrera y Roxzone</div>
                <TarjetaCarrera ritmo={ritmo_medio} roxzone={roxzone_total} al_cambiar_ritmo={aplicar_ritmo} al_cambiar_roxzone={repartir_roxzone} />
            </div>
            <div className="modal-sec">
                <div className="modal-sec-title">{parcial_val ? 'Tiempos por estación · deja en 0:00 las que no hiciste' : 'Tiempos por estación'}</div>
                <div className="reg-lista">
                    {estaciones_hyrox.map((estacion_val, indice_val) => (
                        <TarjetaEstacion
                            key={estacion_val.numero}
                            numero={estacion_val.numero}
                            nombre={estacion_val.nombre}
                            detalle={detalle_estacion(estacion_val, categoria_val, rama_val)}
                            nota_coach={ultima_nota(notas, estacion_val.nombre)?.texto}
                            texto={estaciones_val[indice_val]}
                            invalido={invalidas_val[indice_val]}
                            al_cambiar={(texto_val) => cambiar_lista(set_estaciones_val, indice_val, texto_val)}
                        />
                    ))}
                </div>
            </div>
            <details className="modal-sec reg-detalle">
                <summary className="modal-sec-title">Detalle por km y transición</summary>
                <div className="modal-sec">
                    <div className="modal-sec-title">Splits de carrera (mm:ss por km intercalado)</div>
                    <div className="splits-grid">
                        {ocho_val.map((indice_val) => (
                            <div key={indice_val} className="split-field">
                                <span>km {indice_val + 1}</span>
                                <input className="split-input" type="text" inputMode="decimal" placeholder={texto_tramo(base_val?.splits_carrera[indice_val], formatear_ritmo) || '4:12'} value={splits_val[indice_val]} aria-label={`Split km ${indice_val + 1}`} onChange={(evento) => cambiar_lista(set_splits_val, indice_val, evento.target.value)} />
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
                                <input className="split-input" type="number" inputMode="numeric" min={5} max={180} placeholder={texto_tramo(base_val?.tiempos_roxzone[indice_val], String) || '32'} value={roxzone_val[indice_val]} aria-label={`Roxzone transición ${indice_val + 1}`} onChange={(evento) => cambiar_lista(set_roxzone_val, indice_val, evento.target.value)} />
                            </div>
                        ))}
                    </div>
                </div>
            </details>
            <CampoFormulario etiqueta="Notas" style={{ marginBottom: 4 }}>
                <textarea className="input" rows={2} style={{ height: 'auto', padding: '10px 14px', resize: 'vertical' }} placeholder="Sensaciones, condiciones, equipo..." value={notas_val} onChange={(evento) => set_notas_val(evento.target.value)} />
            </CampoFormulario>
        </ModalDashboard>
    );
}
