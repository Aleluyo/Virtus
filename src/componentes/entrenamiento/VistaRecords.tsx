'use client';

// IMPORTACIONES
import { useState } from 'react'; // Formulario de marca y búsqueda
import clsx from 'clsx'; // Composición de clases condicionales
import Boton from '@/componentes/ui/Boton'; // Botones de la marca
import CampoFormulario, { ConUnidad, Selector } from '@/componentes/ui/CampoFormulario'; // Campos
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import EstadoVacio from '@/componentes/ui/EstadoVacio'; // Lista vacía
import TarjetaRecord from '@/componentes/ui/TarjetaRecord'; // Tarjeta de récord
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { registrar_marca } from '@/servicios/entrenamiento'; // Marca a mano
import { catalogo_ejercicios, estimar_1rm, progreso_1rm } from '@/lib/calculos_entrenamiento'; // Catálogo, 1RM y su progreso
import { mejor_simulacro, tiempo_total } from '@/lib/calculos_hyrox'; // Mejor simulacro
import { mejor_tiempo_distancia } from '@/lib/calculos_running'; // Mejor marca de running
import { clave_fecha } from '@/lib/fechas'; // Fechas
import { formatear_kg, formatear_numero } from '@/lib/formato'; // Formato de números
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import type { Disciplina, UsuarioAtleta } from '@/tipos/dominio'; // Atleta y disciplina

// VARIABLES
// Qué récords ve cada disciplina
const entradillas_records: Record<Disciplina, string> = {
    Hipertrofia: 'Se actualizan solas con cada sesión: el mejor peso de cada ejercicio, con sus repeticiones y tu 1RM estimado.',
    Running: 'Tus mejores tiempos estimados en 5 y 10 km, a partir de tus carreras.',
    HYROX: 'Tu mejor tiempo total en un simulacro completo.',
};

// FUNCIONES
// Número con un decimal solo si lo tiene
function kilos(valor_val: number)
{
    return formatear_numero(valor_val, valor_val % 1 ? 1 : 0);
}

// "× 5 reps · 1RM est. 116.5 kg"
function detalle_record(peso_val: number, reps_val: number)
{
    if (!reps_val)
    {
        return undefined;
    }

    return `× ${reps_val} rep${reps_val > 1 ? 's' : ''}${reps_val > 1 ? ` · 1RM est. ${formatear_kg(estimar_1rm(peso_val, reps_val))}` : ''}`;
}

// Registro a mano de una marca hecha fuera de una sesión registrada
function FormularioMarca({ atleta, hoy }: { atleta: UsuarioAtleta; hoy: Date })
{
    const [abierto_val, set_abierto_val] = useState(false); // Formulario visible
    const clave_hoy = clave_fecha(hoy); // Hoy
    const catalogo_val = catalogo_ejercicios(atleta); // Solo ejercicios de la lista
    const [campos_val, set_campos_val] = useState({ nombre: '', peso: '', reps: '1', fecha: clave_hoy }); // Valores
    const [error_val, set_error_val] = useState({ campo: '', mensaje: '' }); // Error visible

    // Actualiza un campo y limpia el error
    function cambiar(campo_val: string, valor_val: string)
    {
        set_error_val({ campo: '', mensaje: '' });
        set_campos_val({ ...campos_val, [campo_val]: valor_val });
    }

    // Valida y guarda la marca
    function manejar_envio(evento_val: React.FormEvent)
    {
        evento_val.preventDefault();

        // No se aceptan nombres escritos a mano: solo ejercicios del catálogo
        if (!catalogo_val.includes(campos_val.nombre))
        {
            set_error_val({ campo: 'nombre', mensaje: 'Elige un ejercicio de la lista.' });

            return;
        }

        const resultado_val = registrar_marca(campos_val.nombre, parseFloat(campos_val.peso), Number(campos_val.reps), campos_val.fecha); // Error o null

        if (resultado_val)
        {
            set_error_val(resultado_val);

            return;
        }

        set_campos_val({ nombre: '', peso: '', reps: '1', fecha: clave_hoy });
        set_abierto_val(false);
    }

    // Cerrado: solo el botón, para que los récords sean lo principal
    if (!abierto_val)
    {
        return (
            <div className="row wrap" style={{ gap: 12 }}>
                <Boton variante="contorno" chico onClick={() => set_abierto_val(true)}>+ Registrar una marca</Boton>
                <span className="muted small">¿Hiciste un máximo fuera de tu sesión? Anótalo aquí.</span>
            </div>
        );
    }

    return (
        <form className="card log-form" id="marca-form" noValidate onSubmit={manejar_envio}>
            <p className="card-t" style={{ margin: 0 }}>Registrar una marca</p>
            <p className="muted small" style={{ margin: 0 }}>¿Hiciste un máximo fuera de tu sesión? Anótalo aquí; se guarda en tu historial y cuenta para tus récords.</p>
            <CampoFormulario etiqueta="Ejercicio">
                <Selector className={clsx('input', error_val.campo === 'nombre' && 'is-invalid')} aria-invalid={error_val.campo === 'nombre' || undefined} name="ex" value={campos_val.nombre} onChange={(evento_val) => cambiar('nombre', evento_val.target.value)}>
                    <option value="" disabled>Elige un ejercicio…</option>
                    {catalogo_val.map((nombre_val) => <option key={nombre_val} value={nombre_val}>{nombre_val}</option>)}
                </Selector>
            </CampoFormulario>
            <div className="grid2" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
                <CampoFormulario etiqueta="Peso">
                    <ConUnidad unidad="kg"><input className={clsx('input', error_val.campo === 'peso' && 'is-invalid')} aria-invalid={error_val.campo === 'peso' || undefined} name="peso" type="number" min="0.5" max="500" step="0.5" inputMode="decimal" placeholder="0" value={campos_val.peso} onChange={(evento_val) => cambiar('peso', evento_val.target.value)} /></ConUnidad>
                </CampoFormulario>
                <CampoFormulario etiqueta="Repeticiones">
                    <input className={clsx('input', error_val.campo === 'reps' && 'is-invalid')} aria-invalid={error_val.campo === 'reps' || undefined} name="reps" type="number" min="1" max="100" inputMode="numeric" value={campos_val.reps} onChange={(evento_val) => cambiar('reps', evento_val.target.value)} />
                </CampoFormulario>
                <CampoFormulario etiqueta="Fecha">
                    <input className={clsx('input', error_val.campo === 'fecha' && 'is-invalid')} aria-invalid={error_val.campo === 'fecha' || undefined} name="fecha" type="date" max={clave_hoy} value={campos_val.fecha} onChange={(evento_val) => cambiar('fecha', evento_val.target.value)} />
                </CampoFormulario>
            </div>
            <p className="form-msg" role="status" aria-live="polite">{error_val.mensaje}</p>
            <div className="row wrap" style={{ gap: 8 }}>
                <Boton type="submit" style={{ width: 'max-content' }}>Guardar marca</Boton>
                <Boton variante="fantasma" onClick={() => set_abierto_val(false)}>Cancelar</Boton>
            </div>
        </form>
    );
}

// COMPONENTE PRINCIPAL
// Récords de la disciplina del atleta: fuerza (con reps y 1RM estimado), running o HYROX (VIEWS.records de legacy)
export default function VistaRecords()
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const hoy_val = useHoy(); // Fecha de referencia
    const [busqueda_val, set_busqueda_val] = useState(''); // Filtro por nombre

    if (!atleta_val)
    {
        return null;
    }

    const mejor_5k = mejor_tiempo_distancia(atleta_val.datos.carreras, 5); // Mejor 5 km
    const mejor_10k = mejor_tiempo_distancia(atleta_val.datos.carreras, 10); // Mejor 10 km
    const simulacro_val = mejor_simulacro(atleta_val.datos.simulacros); // Mejor simulacro
    const texto_busqueda = busqueda_val.trim().toLocaleLowerCase('es'); // Búsqueda normalizada
    const records_val = atleta_val.datos.records
        .filter((record_val) => !texto_busqueda || record_val.nombre.toLocaleLowerCase('es').includes(texto_busqueda))
        .sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha) || a_val.nombre.localeCompare(b_val.nombre, 'es')); // Récords recientes primero

    return (
        <>
            <EncabezadoVista antetitulo="Récords personales" titulo="Tus mejores marcas." entradilla={entradillas_records[atleta_val.disciplina]} />
            {atleta_val.disciplina === 'Hipertrofia' ? (
                <>
                    <div className="row between wrap" style={{ marginBottom: 12, gap: 12 }}>
                        <p className="card-t" style={{ margin: 0 }}>Fuerza · {atleta_val.datos.records.length} {atleta_val.datos.records.length === 1 ? 'ejercicio' : 'ejercicios'}</p>
                        <input className="input" type="search" placeholder="Buscar ejercicio" aria-label="Buscar récord por ejercicio" value={busqueda_val} onChange={(evento_val) => set_busqueda_val(evento_val.target.value)} style={{ maxWidth: 260 }} />
                    </div>
                    {records_val.length ? (
                        <div className="prs">
                            {records_val.map((record_val) =>
                            {
                                const diferencia_val = record_val.valor - record_val.previo; // Mejora contra la anterior

                                return (
                                    <TarjetaRecord
                                        key={record_val.nombre}
                                        nombre={record_val.nombre}
                                        valor={kilos(record_val.valor)}
                                        unidad="kg"
                                        detalle={detalle_record(record_val.valor, record_val.reps ?? 0)}
                                        fecha={record_val.fecha}
                                        mejora={diferencia_val > 0 ? `+${kilos(diferencia_val)} kg` : ''}
                                        serie={progreso_1rm(atleta_val.datos.historial, record_val.nombre)}
                                    />
                                );
                            })}
                        </div>
                    ) : <div className="card"><EstadoVacio>{texto_busqueda ? 'Ningún récord coincide con tu búsqueda.' : 'Aún no tienes récords. Registra una sesión o una marca.'}</EstadoVacio></div>}
                    <div style={{ marginTop: 20 }}><FormularioMarca atleta={atleta_val} hoy={hoy_val} /></div>
                </>
            ) : null}
            {atleta_val.disciplina === 'Running' ? (
                <div className="prs">
                    <TarjetaRecord nombre="5 km" valor={mejor_5k ? formatear_tiempo(mejor_5k.estimado_seg) : '—'} fecha={mejor_5k?.carrera.fecha} />
                    <TarjetaRecord nombre="10 km" valor={mejor_10k ? formatear_tiempo(mejor_10k.estimado_seg) : '—'} fecha={mejor_10k?.carrera.fecha} />
                </div>
            ) : null}
            {atleta_val.disciplina === 'HYROX' ? (
                <div className="prs">
                    <TarjetaRecord nombre="Simulacro HYROX" valor={simulacro_val ? formatear_tiempo(tiempo_total(simulacro_val)) : '—'} fecha={simulacro_val?.fecha} />
                </div>
            ) : null}
        </>
    );
}
