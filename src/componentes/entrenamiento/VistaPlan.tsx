'use client';

// IMPORTACIONES
import { useState } from 'react'; // Filas del formulario de rutina
import Link from 'next/link'; // Navegación interna
import { useRouter } from 'next/navigation'; // Ir al registro
import clsx from 'clsx'; // Composición de clases condicionales
import Boton from '@/componentes/ui/Boton'; // Botones de la marca
import CampoFormulario from '@/componentes/ui/CampoFormulario'; // Campos
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { crear_rutina, eliminar_rutina, iniciar_borrador } from '@/servicios/entrenamiento'; // Rutinas y borrador
import { hizo_sesion, plan_de } from '@/lib/calculos_entrenamiento'; // Plan semanal
import { clave_fecha, lunes_de, sumar_dias } from '@/lib/fechas'; // Fechas
import { formatear_numero } from '@/lib/formato'; // Formato de números
import type { TipoDia, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
const nombres_dias = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']; // Días abreviados
const etiquetas_tipo: Record<TipoDia, string> = { fuerza: 'Fuerza', running: 'Running', hyrox: 'HYROX', descanso: 'Descanso' }; // Etiqueta de cada tipo de día
const fila_vacia = { nombre: '', series: '3', reps: '10' }; // Fila nueva del formulario

// FUNCIONES
// Palomita de "Registrado"
function IconoCheck()
{
    return <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.5 3.5L13 5" /></svg>;
}

// Rutinas propias y formulario para crear una (ownRoutines + saveRoutine de legacy)
function MisRutinas({ atleta, al_registrar }: { atleta: UsuarioAtleta; al_registrar: (clave_val: string) => void })
{
    const [nombre_val, set_nombre_val] = useState(''); // Nombre de la rutina
    const [filas_val, set_filas_val] = useState([fila_vacia, fila_vacia, fila_vacia]); // Ejercicios
    const [error_val, set_error_val] = useState({ campo: '', mensaje: '' }); // Error visible

    // Cambia una celda de una fila
    function cambiar_fila(indice_val: number, campo_val: string, valor_val: string)
    {
        set_error_val({ campo: '', mensaje: '' });
        set_filas_val(filas_val.map((fila_val, posicion_val) => (posicion_val === indice_val ? { ...fila_val, [campo_val]: valor_val } : fila_val)));
    }

    // Guarda la rutina con las filas que tienen nombre
    function manejar_envio(evento_val: React.FormEvent)
    {
        evento_val.preventDefault();

        const ejercicios_val = filas_val
            .map((fila_val) => ({ nombre: fila_val.nombre.trim(), series: Number(fila_val.series) || 3, reps: Number(fila_val.reps) || 10, peso: 0 }))
            .filter((ejercicio_val) => ejercicio_val.nombre); // Filas con ejercicio
        const resultado_val = crear_rutina(nombre_val.trim(), ejercicios_val); // Error o null

        if (resultado_val)
        {
            set_error_val(resultado_val);

            return;
        }

        set_nombre_val('');
        set_filas_val([fila_vacia, fila_vacia, fila_vacia]);
    }

    return (
        <>
            <EncabezadoVista antetitulo="Mis rutinas" titulo="Arma tus rutinas." entradilla="Aparecen al registrar tu sesión y se precargan con tu última vez." />
            <div className="two-col">
                <div className="stack">
                    {atleta.datos.rutinas.length ? atleta.datos.rutinas.map((rutina_val) => (
                        <article key={rutina_val.id} className="card">
                            <div className="row between" style={{ marginBottom: 12 }}>
                                <h3 style={{ margin: 0, fontSize: 20 }}>{rutina_val.nombre}</h3>
                                <Boton variante="fantasma" chico onClick={() => eliminar_rutina(rutina_val.id)}>Eliminar</Boton>
                            </div>
                            <ul className="preview-list">
                                {rutina_val.ejercicios.map((ejercicio_val) => <li key={ejercicio_val.nombre}><span>{ejercicio_val.nombre}</span><span>{ejercicio_val.series} × {ejercicio_val.reps}</span></li>)}
                            </ul>
                            <Boton variante="contorno" chico onClick={() => al_registrar('r:' + rutina_val.id)}>Registrar esta rutina</Boton>
                        </article>
                    )) : <div className="card"><p className="empty" style={{ padding: 0 }}>Aún no tienes rutinas. Crea la primera aquí.</p></div>}
                </div>
                <form className="card log-form" id="routine-form" noValidate onSubmit={manejar_envio}>
                    <p className="card-t" style={{ margin: 0 }}>Nueva rutina</p>
                    <CampoFormulario etiqueta="Nombre">
                        <input className={clsx('input', error_val.campo === 'nombre' && 'is-invalid')} aria-invalid={error_val.campo === 'nombre' || undefined} name="rname" type="text" maxLength={40} placeholder="Empuje A" value={nombre_val} onChange={(evento_val) => { set_error_val({ campo: '', mensaje: '' }); set_nombre_val(evento_val.target.value); }} />
                    </CampoFormulario>
                    <div className="ex-head" aria-hidden="true" style={{ gridTemplateColumns: 'minmax(0,1fr) 72px 72px', padding: 0 }}><span>Ejercicio</span><span>Series</span><span>Reps</span></div>
                    <div className="rt-rows" id="rt-rows">
                        {filas_val.map((fila_val, indice_val) => (
                            <div key={indice_val} className="rt-row">
                                <input className="input" name="rex" type="text" maxLength={60} placeholder="Ejercicio" aria-label="Ejercicio" value={fila_val.nombre} onChange={(evento_val) => cambiar_fila(indice_val, 'nombre', evento_val.target.value)} />
                                <input className="input" name="rs" type="number" min="1" max="12" aria-label="Series" value={fila_val.series} onChange={(evento_val) => cambiar_fila(indice_val, 'series', evento_val.target.value)} />
                                <input className="input" name="rr" type="number" min="1" max="100" aria-label="Repeticiones" value={fila_val.reps} onChange={(evento_val) => cambiar_fila(indice_val, 'reps', evento_val.target.value)} />
                            </div>
                        ))}
                    </div>
                    <Boton variante="fantasma" chico style={{ width: 'max-content' }} onClick={() => set_filas_val([...filas_val, fila_vacia])}>Añadir ejercicio</Boton>
                    <p className="form-msg" role="status" aria-live="polite">{error_val.mensaje}</p>
                    <Boton type="submit">Guardar rutina</Boton>
                </form>
            </div>
        </>
    );
}

// COMPONENTE PRINCIPAL
// Plan de la semana de la plantilla, o rutinas propias si el atleta las usa (VIEWS.plan de legacy)
export default function VistaPlan()
{
    const router = useRouter(); // Navegación
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const hoy_val = useHoy(); // Fecha de referencia

    if (!atleta_val)
    {
        return null;
    }

    const atleta = atleta_val; // Atleta no nulo

    // Empieza un borrador con esa sesión y abre el registro
    function registrar(clave_val: string)
    {
        iniciar_borrador(clave_val, atleta);
        router.push('/atleta/registro');
    }

    if (atleta.rutina === 'propia')
    {
        return <MisRutinas atleta={atleta} al_registrar={registrar} />;
    }

    const lunes_val = lunes_de(hoy_val); // Inicio de semana
    const clave_hoy = clave_fecha(hoy_val); // Hoy

    return (
        <>
            <EncabezadoVista antetitulo="Plan de la semana" titulo={`Semana del ${lunes_val.getDate()} de ${lunes_val.toLocaleDateString('es-MX', { month: 'long' })}`} entradilla={`Plantilla VIRTUS · ${atleta.disciplina} · ${atleta.nivel} · ${atleta.objetivo}`} />
            <div className="week">
                {plan_de(atleta.disciplina).map(([tipo_val, titulo_val, detalle_val], indice_val) =>
                {
                    const fecha_val = sumar_dias(lunes_val, indice_val); // Día de la semana
                    const clave_val = clave_fecha(fecha_val); // Clave del día
                    const es_hoy = clave_val === clave_hoy; // Es hoy
                    const hecho_val = hizo_sesion(atleta.datos.historial, clave_val); // Registró ese día
                    const programada_val = atleta.datos.plan_carreras.find((item_val) => item_val.fecha === clave_val); // Carrera propia

                    return (
                        <article key={indice_val} className={clsx('day', es_hoy && 'today')}>
                            <div className="day-top"><b>{nombres_dias[indice_val]}</b><span>{fecha_val.getDate()}</span></div>
                            <span className={clsx('tag', es_hoy && tipo_val !== 'descanso' && 'neon')}>{etiquetas_tipo[tipo_val]}</span>
                            <h3>{titulo_val}</h3>
                            <p>{detalle_val}</p>
                            {programada_val && !hecho_val ? (
                                <Link className="sched-mark" href="/atleta/running/actividad"><b>Programada</b>{programada_val.titulo}{programada_val.km ? ` · ${formatear_numero(programada_val.km, 1)} km` : ''}</Link>
                            ) : null}
                            {hecho_val ? <span className="done-mark"><IconoCheck />Registrado</span> : null}
                            {!hecho_val && es_hoy && tipo_val !== 'descanso' ? <Link className="btn btn-primary btn-sm" href="/atleta/hoy" style={{ width: '100%' }}>Registrar</Link> : null}
                        </article>
                    );
                })}
            </div>
            <p className="muted small" style={{ marginTop: 20 }}>Usas las plantillas de VIRTUS. Si prefieres armar tus propias rutinas, cámbialo en tu perfil.</p>
        </>
    );
}
