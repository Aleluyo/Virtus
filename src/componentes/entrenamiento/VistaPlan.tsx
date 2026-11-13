'use client';

// IMPORTACIONES
import { useState } from 'react'; // Formulario de split y split en edición
import Link from 'next/link'; // Navegación interna
import { useRouter } from 'next/navigation'; // Ir al registro
import clsx from 'clsx'; // Composición de clases condicionales
import Boton from '@/componentes/ui/Boton'; // Botones de la marca
import CampoFormulario, { ConUnidad, Selector } from '@/componentes/ui/CampoFormulario'; // Campos y select de la marca
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { cambiar_plan_activo, eliminar_rutina, guardar_plan_semanal, guardar_rutina, iniciar_borrador, series_en_borrador } from '@/servicios/entrenamiento'; // Splits, plan y borrador
import { catalogo_por_tipo, descripcion_variante, dia_lower, dia_upper, hizo_sesion, nombre_variante, plan_atleta, sin_splits_propios, splits_de_tipo, tipo_de_split, tipos_split } from '@/lib/calculos_entrenamiento'; // Plan semanal y variantes
import { clave_fecha, lunes_de, sumar_dias } from '@/lib/fechas'; // Fechas
import { formatear_kg, formatear_numero } from '@/lib/formato'; // Formato de números
import { grupos_musculares, grupos_por_tipo, grupos_split_propio } from '@/datos/plantillas_rutina'; // Grupos para marcar
import type { ModoRutina, PlanSemanalPropio, Rutina, TipoDia, TipoSplit, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface FilaSplit
{
    nombre: string;
    otro: boolean; // Escrito a mano, fuera del catálogo
    series: string;
    reps: string;
    peso: string;
}

// Split que se edita: una variante existente o una nueva de ese tipo
interface Edicion
{
    tipo: TipoSplit;
    rutina: Rutina | null;
}

interface PropsFormularioSplit
{
    atleta: UsuarioAtleta;
    edicion: Edicion;
    al_terminar: () => void;
}

interface PropsSemana
{
    atleta: UsuarioAtleta;
    hoy: Date;
}

interface PropsMisSplits
{
    atleta: UsuarioAtleta;
    al_registrar: (clave_val: string) => void;
}

// VARIABLES
const nombres_dias = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']; // Días abreviados
const nombres_largos = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']; // Días para lectores de pantalla
const etiquetas_tipo: Record<TipoDia, string> = { fuerza: 'Fuerza', running: 'Running', hyrox: 'HYROX', descanso: 'Descanso' }; // Etiqueta de cada tipo de día
const sin_elegir = 'sin-elegir'; // Valor del selector mientras el plan está vacío
const marca_tipo: Record<TipoSplit, string> = { 'Upper Body': dia_upper, 'Lower Body': dia_lower }; // Tipo sin variante elegida
const fila_vacia: FilaSplit = { nombre: '', otro: false, series: '3', reps: '10', peso: '' }; // Fila nueva del formulario
const opcion_otro = '__otro__'; // Opción del selector para escribir un ejercicio

// FUNCIONES
// Palomita de "Registrado"
function IconoCheck()
{
    return <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.5 3.5L13 5" /></svg>;
}

// Filas del formulario a partir de un split (o tres vacías); un nombre fuera del catálogo se edita como texto
function filas_de(rutina_val: Rutina | null, catalogo_val: string[]): FilaSplit[]
{
    if (!rutina_val || !rutina_val.ejercicios.length)
    {
        return [fila_vacia, fila_vacia, fila_vacia];
    }

    return rutina_val.ejercicios.map((ejercicio_val) => ({ nombre: ejercicio_val.nombre, otro: !catalogo_val.includes(ejercicio_val.nombre), series: String(ejercicio_val.series), reps: ejercicio_val.reps_objetivo ?? String(ejercicio_val.reps), peso: String(ejercicio_val.peso ?? 0) }));
}

// Primer dato faltante o inválido de las filas: [campo, mensaje] o null
function revisar_filas(filas_val: FilaSplit[]): [string, string] | null
{
    for (const [indice_val, fila_val] of filas_val.entries())
    {
        const numero_val = indice_val + 1; // Número visible

        if (!fila_val.nombre.trim())
        {
            return [`nombre-${indice_val}`, `Elige el ejercicio ${numero_val} o quítalo.`];
        }

        if (!(Number(fila_val.series) >= 1 && Number(fila_val.series) <= 12))
        {
            return [`series-${indice_val}`, `Escribe las series de ${fila_val.nombre} (1 a 12).`];
        }

        if (!/^\d{1,3}([–-]\d{1,3})?$/.test(fila_val.reps.trim()) || !(parseInt(fila_val.reps, 10) >= 1))
        {
            return [`reps-${indice_val}`, `Escribe las reps de ${fila_val.nombre} (por ejemplo 10 u 8–10).`];
        }

        if (fila_val.peso.trim() === '' || !(Number(fila_val.peso) >= 0 && Number(fila_val.peso) <= 500))
        {
            return [`peso-${indice_val}`, `Escribe los kg de ${fila_val.nombre} (0 si es con tu peso corporal).`];
        }
    }

    return null;
}

// Formulario para crear o editar una variante de Upper o Lower: descripción, grupos musculares y ejercicios completos
function FormularioSplit({ atleta, edicion, al_terminar }: PropsFormularioSplit)
{
    const { tipo, rutina } = edicion; // Lo que se edita
    const catalogo_val = catalogo_por_tipo(atleta, tipo); // Solo ejercicios de Upper o de Lower
    const grupos_tipo = grupos_por_tipo[tipo] ?? grupos_musculares; // Solo grupos de Upper o de Lower
    const [descripcion_val, set_descripcion_val] = useState(rutina ? descripcion_variante(rutina) : ''); // Lo que el atleta agrega al nombre
    const [grupos_val, set_grupos_val] = useState<string[]>((rutina?.grupos ?? [...(grupos_split_propio[tipo] ?? [])]).filter((grupo_val) => (grupos_por_tipo[tipo] ?? grupos_musculares).includes(grupo_val))); // Grupos marcados (solo los del tipo)
    const [filas_val, set_filas_val] = useState<FilaSplit[]>(() => filas_de(rutina, catalogo_val)); // Ejercicios
    const [error_val, set_error_val] = useState({ campo: '', mensaje: '' }); // Error visible
    const [guardando_val, set_guardando_val] = useState(false); // Envío en curso

    // Clase y aria de un campo con error
    function props_error(campo_val: string)
    {
        return { className: clsx('input', error_val.campo === campo_val && 'is-invalid'), 'aria-invalid': error_val.campo === campo_val || undefined };
    }

    // Cambia una celda de una fila
    function cambiar_fila(indice_val: number, cambios_val: Partial<FilaSplit>)
    {
        set_error_val({ campo: '', mensaje: '' });
        set_filas_val(filas_val.map((fila_val, posicion_val) => (posicion_val === indice_val ? { ...fila_val, ...cambios_val } : fila_val)));
    }

    // Elige un ejercicio del selector; "Otro" pasa la fila a texto libre
    function elegir_ejercicio(indice_val: number, valor_val: string)
    {
        cambiar_fila(indice_val, valor_val === opcion_otro ? { nombre: '', otro: true } : { nombre: valor_val, otro: false });
    }

    // Marca o desmarca un grupo muscular
    function alternar_grupo(grupo_val: string)
    {
        set_grupos_val(grupos_val.includes(grupo_val) ? grupos_val.filter((item_val) => item_val !== grupo_val) : [...grupos_val, grupo_val]);
    }

    // Valida que todo esté lleno y guarda la variante
    async function manejar_envio(evento_val: React.FormEvent)
    {
        evento_val.preventDefault();

        if (guardando_val)
        {
            return;
        }

        const faltante_val = revisar_filas(filas_val); // Primer dato faltante

        if (faltante_val)
        {
            set_error_val({ campo: faltante_val[0], mensaje: faltante_val[1] });

            return;
        }

        const ejercicios_val = filas_val.map((fila_val) =>
        {
            const reps_texto = fila_val.reps.trim(); // "10" o "8–10"

            return { nombre: fila_val.nombre.trim(), series: Number(fila_val.series), reps: parseInt(reps_texto, 10), ...(/\D/.test(reps_texto) ? { reps_objetivo: reps_texto.replace('-', '–') } : {}), peso: Number(fila_val.peso) };
        }); // Ejercicios completos

        set_guardando_val(true);

        const resultado_val = await guardar_rutina(rutina?.id ?? null, nombre_variante(tipo, descripcion_val), tipo, grupos_tipo.filter((grupo_val) => grupos_val.includes(grupo_val)), ejercicios_val); // Error o null

        set_guardando_val(false);

        if (resultado_val)
        {
            set_error_val(resultado_val.campo === 'nombre' ? { campo: 'nombre', mensaje: descripcion_val.trim() ? resultado_val.mensaje : `Ya tienes un ${tipo} sin descripción. Agrega una para distinguirlo (por ejemplo, Pecho y espalda).` } : resultado_val);

            return;
        }

        al_terminar();
    }

    return (
        <form className="card log-form" id="split-form" noValidate onSubmit={manejar_envio} aria-busy={guardando_val}>
            <p className="card-t" style={{ margin: 0 }}>{rutina ? `Editar ${rutina.nombre}` : `Nueva variante de ${tipo}`}</p>
            <CampoFormulario etiqueta="Nombre">
                <span style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr)', gap: 10, alignItems: 'center' }}>
                    <span className="tag neon" style={{ whiteSpace: 'nowrap' }}>{tipo}</span>
                    <input {...props_error('nombre')} name="rname" type="text" maxLength={40} placeholder="Pecho y espalda" aria-label={`Descripción de tu ${tipo}`} value={descripcion_val} onChange={(evento_val) => { set_error_val({ campo: '', mensaje: '' }); set_descripcion_val(evento_val.target.value); }} />
                </span>
            </CampoFormulario>
            <p className="muted small" style={{ margin: '-6px 0 0' }}>Se verá como «{nombre_variante(tipo, descripcion_val)}».</p>
            <div className="field">
                <span>Grupos musculares</span>
                <div className="chips sm" role="group" aria-label="Grupos musculares de la variante" style={{ borderRadius: 16 }}>
                    {grupos_tipo.map((grupo_val) => (
                        <button key={grupo_val} type="button" className={clsx(grupos_val.includes(grupo_val) && 'on')} aria-pressed={grupos_val.includes(grupo_val)} onClick={() => alternar_grupo(grupo_val)}>{grupo_val}</button>
                    ))}
                </div>
            </div>
            <div className="field">
                <span>Ejercicios</span>
                <div className="stack" style={{ gap: 14 }}>
                    {filas_val.map((fila_val, indice_val) =>
                    {
                        const usados_val = new Set(filas_val.filter((_, posicion_val) => posicion_val !== indice_val).map((item_val) => item_val.nombre)); // Elegidos en otras filas

                        return (
                            <div key={indice_val} style={{ display: 'grid', gap: 8, paddingBottom: 14, borderBottom: '1px solid var(--color-borde)' }}>
                                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 36px', gap: 8, alignItems: 'center' }}>
                                    {fila_val.otro ? (
                                        <span style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 8, alignItems: 'center' }}>
                                            <input {...props_error(`nombre-${indice_val}`)} name="rex" type="text" maxLength={60} placeholder="Escribe el ejercicio" aria-label={`Ejercicio ${indice_val + 1}`} value={fila_val.nombre} onChange={(evento_val) => cambiar_fila(indice_val, { nombre: evento_val.target.value })} />
                                            <button type="button" className="link-btn small" onClick={() => cambiar_fila(indice_val, { nombre: '', otro: false })}>Lista</button>
                                        </span>
                                    ) : (
                                        <Selector {...props_error(`nombre-${indice_val}`)} aria-label={`Ejercicio ${indice_val + 1}`} value={fila_val.nombre} onChange={(evento_val) => elegir_ejercicio(indice_val, evento_val.target.value)}>
                                            <option value="" disabled>Elige un ejercicio de {tipo}…</option>
                                            {catalogo_val.filter((nombre_item) => !usados_val.has(nombre_item)).map((nombre_item) => <option key={nombre_item} value={nombre_item}>{nombre_item}</option>)}
                                            <option value={opcion_otro}>Otro (escribir)…</option>
                                        </Selector>
                                    )}
                                    <button type="button" className="icon-btn" aria-label={`Quitar ejercicio ${indice_val + 1}`} disabled={filas_val.length < 2} onClick={() => set_filas_val(filas_val.filter((_, posicion_val) => posicion_val !== indice_val))}>×</button>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 8 }}>
                                    <ConUnidad unidad="series"><input {...props_error(`series-${indice_val}`)} name="rs" type="number" min="1" max="12" required aria-label={`Series del ejercicio ${indice_val + 1}`} value={fila_val.series} onChange={(evento_val) => cambiar_fila(indice_val, { series: evento_val.target.value })} /></ConUnidad>
                                    <ConUnidad unidad="reps"><input {...props_error(`reps-${indice_val}`)} name="rr" type="text" inputMode="numeric" maxLength={7} required placeholder="10" aria-label={`Repeticiones del ejercicio ${indice_val + 1}`} value={fila_val.reps} onChange={(evento_val) => cambiar_fila(indice_val, { reps: evento_val.target.value })} /></ConUnidad>
                                    <ConUnidad unidad="kg"><input {...props_error(`peso-${indice_val}`)} name="rp" type="number" min="0" max="500" step="0.5" inputMode="decimal" required placeholder="kg" aria-label={`Peso del ejercicio ${indice_val + 1}`} value={fila_val.peso} onChange={(evento_val) => cambiar_fila(indice_val, { peso: evento_val.target.value })} /></ConUnidad>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
            <Boton variante="fantasma" chico style={{ width: 'max-content' }} onClick={() => set_filas_val([...filas_val, fila_vacia])}>Añadir ejercicio</Boton>
            <p className="muted small" style={{ margin: 0 }}>Todos los campos son obligatorios. Reps admite rangos como 8–10; pon 0 kg si es con tu peso corporal.</p>
            <p className="form-msg" role="status" aria-live="polite">{error_val.mensaje}</p>
            <div className="row wrap">
                <Boton type="submit" disabled={guardando_val}>{guardando_val ? 'Guardando…' : rutina ? 'Guardar cambios' : 'Crear variante'}</Boton>
                <Boton variante="fantasma" onClick={al_terminar}>Cancelar</Boton>
            </div>
        </form>
    );
}

// Variantes de Upper y Lower: cada tipo con sus variantes (Upper A, Upper B…) y el formulario para crear o editar
function MisSplits({ atleta, al_registrar }: PropsMisSplits)
{
    const [edicion_val, set_edicion_val] = useState<Edicion | null>(null); // Variante en edición

    // Pide confirmación y elimina la variante
    function confirmar_eliminar(rutina_val: Rutina)
    {
        if (confirm(`¿Eliminar «${rutina_val.nombre}»? Los días del plan que la usan tomarán otra variante de ${tipo_de_split(rutina_val)}.`))
        {
            if (edicion_val?.rutina?.id === rutina_val.id)
            {
                set_edicion_val(null);
            }

            void eliminar_rutina(rutina_val.id);
        }
    }

    return (
        <section aria-labelledby="mis-splits" style={{ marginTop: 40 }}>
            <div className="view-head">
                <div>
                    <p className="eyebrow">Tus entrenamientos</p>
                    <h2 className="h1" id="mis-splits">Arma tus Upper y Lower.</h2>
                    <p className="lead">Puedes tener varias variantes de cada uno, como Upper Body (Pecho y espalda) y Upper Body (Hombro y brazos), y elegir en tu semana cuál toca cada día.</p>
                </div>
            </div>
            <div className="two-col">
                <div className="stack">
                    {tipos_split.map((tipo_val) =>
                    {
                        const variantes_val = splits_de_tipo(atleta.datos.rutinas, tipo_val); // Upper A, Upper B…

                        return (
                            <section key={tipo_val} className="stack" style={{ gap: 12 }} aria-label={tipo_val}>
                                <div className="row between wrap" style={{ gap: 8 }}>
                                    <p className="card-t" style={{ margin: 0 }}>{tipo_val} · {variantes_val.length} variante{variantes_val.length === 1 ? '' : 's'}</p>
                                    <Boton variante="contorno" chico onClick={() => set_edicion_val({ tipo: tipo_val, rutina: null })}>+ Nueva variante</Boton>
                                </div>
                                {variantes_val.length ? variantes_val.map((rutina_val) => (
                                    <article key={rutina_val.id} className="card" style={edicion_val?.rutina?.id === rutina_val.id ? { borderColor: 'var(--color-acento)' } : undefined}>
                                        <div className="row between wrap" style={{ marginBottom: 8, gap: 8 }}>
                                            <h3 style={{ margin: 0, fontSize: 20 }}>{rutina_val.nombre}</h3>
                                            <div className="row">
                                                <Boton variante="fantasma" chico onClick={() => set_edicion_val({ tipo: tipo_val, rutina: rutina_val })}>Editar</Boton>
                                                <Boton variante="fantasma" chico onClick={() => confirmar_eliminar(rutina_val)}>Eliminar</Boton>
                                            </div>
                                        </div>
                                        {rutina_val.grupos?.length ? <div className="tags" style={{ marginBottom: 12 }}>{rutina_val.grupos.map((grupo_val) => <span key={grupo_val} className="tag">{grupo_val}</span>)}</div> : null}
                                        <ul className="preview-list">
                                            {rutina_val.ejercicios.map((ejercicio_val) => <li key={ejercicio_val.nombre}><span>{ejercicio_val.nombre}</span><span>{ejercicio_val.series} × {ejercicio_val.reps_objetivo ?? ejercicio_val.reps}{ejercicio_val.peso ? ` · ${formatear_kg(ejercicio_val.peso)}` : ''}</span></li>)}
                                        </ul>
                                        <Boton variante="contorno" chico onClick={() => al_registrar('r:' + rutina_val.id)}>Registrar {rutina_val.nombre}</Boton>
                                    </article>
                                )) : <div className="card"><p className="muted small" style={{ margin: 0 }}>Aún no tienes variantes de {tipo_val}. Crea una o registra tu primer {tipo_val} y se guardará sola.</p></div>}
                            </section>
                        );
                    })}
                </div>
                {edicion_val ? (
                    <FormularioSplit key={`${edicion_val.tipo}:${edicion_val.rutina?.id ?? 'nueva'}`} atleta={atleta} edicion={edicion_val} al_terminar={() => set_edicion_val(null)} />
                ) : (
                    <div className="card"><p className="muted small" style={{ margin: 0 }}>Elige <b>+ Nueva variante</b> o <b>Editar</b> para armar los ejercicios.</p></div>
                )}
            </div>
        </section>
    );
}

// Selector de un día del plan personalizado: una variante de Upper, una de Lower o Descanso
function SelectorDia({ atleta, indice }: { atleta: UsuarioAtleta; indice: number })
{
    const [guardando_val, set_guardando_val] = useState(false); // Guardado en curso
    const plan_val: PlanSemanalPropio = atleta.datos.plan_semanal ?? Array.from({ length: 7 }, () => null); // Plan actual

    // Asigna lo elegido al día y guarda el plan
    async function cambiar(valor_val: string)
    {
        set_guardando_val(true);
        await guardar_plan_semanal(plan_val.map((item_val, posicion_val) => (posicion_val === indice ? valor_val || null : item_val)));
        set_guardando_val(false);
    }

    return (
        <Selector aria-label={`Qué entrenas el ${nombres_largos[indice]}`} value={atleta.datos.plan_semanal ? plan_val[indice] ?? '' : sin_elegir} disabled={guardando_val} onChange={(evento_val) => cambiar(evento_val.target.value)} style={{ height: 38, fontSize: 13, padding: '0 28px 0 10px' }}>
            {atleta.datos.plan_semanal ? null : <option value={sin_elegir} disabled hidden>Elegir…</option>}
            {tipos_split.map((tipo_val) =>
            {
                const variantes_val = splits_de_tipo(atleta.datos.rutinas, tipo_val); // Variantes del tipo

                return (
                    <optgroup key={tipo_val} label={tipo_val}>
                        {variantes_val.length
                            ? variantes_val.map((rutina_val) => <option key={rutina_val.id} value={rutina_val.id}>{rutina_val.nombre}</option>)
                            : <option value={marca_tipo[tipo_val]}>{tipo_val} (sin armar)</option>}
                        {variantes_val.length && plan_val[indice] === marca_tipo[tipo_val] ? <option value={marca_tipo[tipo_val]}>{tipo_val} (primera variante)</option> : null}
                    </optgroup>
                );
            })}
            <option value="">Descanso</option>
        </Selector>
    );
}

// Elección del plan activo: la plantilla de VIRTUS o el personalizado. Solo uno se usa a la vez;
// el otro se conserva guardado para volver a él. Personalizar no copia la plantilla.
function SelectorModo({ atleta }: { atleta: UsuarioAtleta })
{
    const [guardando_val, set_guardando_val] = useState(false); // Guardado en curso
    const dias_asignados = (atleta.datos.plan_semanal ?? []).filter(Boolean).length; // Días con Upper o Lower
    const opciones_val: { modo: ModoRutina; titulo: string; texto: string; resumen: string }[] = [
        { modo: 'plantilla', titulo: 'Plantilla de VIRTUS', texto: 'VIRTUS te asigna qué entrenar cada día y los ejercicios con sus cargas.', resumen: `${atleta.disciplina} · ${atleta.nivel} · ${atleta.objetivo}` },
        { modo: 'propia', titulo: 'Plan personalizado', texto: 'Tú decides qué día toca Upper Body, Lower Body o descanso, con tus propias variantes y ejercicios.', resumen: `${atleta.datos.rutinas.length} variante${atleta.datos.rutinas.length === 1 ? '' : 's'} · ${dias_asignados} día${dias_asignados === 1 ? '' : 's'} de entrenamiento` },
    ]; // Los dos planes

    // Activa el otro plan después de confirmar
    async function activar(modo_val: ModoRutina, titulo_val: string)
    {
        const series_val = series_en_borrador(); // Registro sin terminar del plan actual
        const aviso_val = series_val ? `\n\nTienes un registro sin terminar con ${series_val} serie${series_val === 1 ? '' : 's'}; se descartará.` : ''; // Advertencia

        if (guardando_val || modo_val === atleta.rutina || !confirm(`¿Usar «${titulo_val}»? Hoy, el registro y tu racha seguirán este plan. Tu otro plan queda guardado.${aviso_val}`))
        {
            return;
        }

        set_guardando_val(true);

        const correcto_val = await cambiar_plan_activo(modo_val); // Supabase, dispositivo y registro en curso

        set_guardando_val(false);

        if (!correcto_val)
        {
            notificar('No se pudo cambiar de plan. Revisa tu conexión e inténtalo de nuevo.', 'aviso');

            return;
        }

        notificar(modo_val === 'propia' ? 'Ahora usas tu plan personalizado' : 'Ahora usas la plantilla de VIRTUS');
    }

    return (
        <section aria-labelledby="modo-plan" aria-busy={guardando_val} style={{ marginBottom: 20 }}>
            <p className="card-t" id="modo-plan">¿Qué plan quieres usar?</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 12 }}>
                {opciones_val.map((opcion_val) =>
                {
                    const activo_val = atleta.rutina === opcion_val.modo; // Plan en uso

                    return (
                        <article key={opcion_val.modo} className="card" aria-current={activo_val || undefined} style={{ display: 'flex', flexDirection: 'column', gap: 10, borderColor: activo_val ? 'var(--color-acento)' : undefined }}>
                            <div className="row between wrap" style={{ gap: 8 }}>
                                <h3 style={{ margin: 0, fontSize: 20 }}>{opcion_val.titulo}</h3>
                                {activo_val ? <span className="tag neon">Plan activo</span> : null}
                            </div>
                            <p className="muted small" style={{ margin: 0, lineHeight: 1.45 }}>{opcion_val.texto}</p>
                            <p className="small" style={{ margin: 0 }}>{opcion_val.resumen}</p>
                            {activo_val
                                ? <p className="muted small" style={{ margin: 'auto 0 0' }}>Es el que usan Hoy, el registro y tu racha.</p>
                                : <Boton variante="contorno" chico style={{ width: 'max-content', marginTop: 'auto' }} disabled={guardando_val} onClick={() => activar(opcion_val.modo, opcion_val.titulo)}>{guardando_val ? 'Cambiando…' : 'Usar este plan'}</Boton>}
                        </article>
                    );
                })}
            </div>
        </section>
    );
}

// Semana de lunes a domingo: qué se trabaja cada día, lo registrado y, con splits propios, el selector de cada día
function Semana({ atleta, hoy }: PropsSemana)
{
    const lunes_val = lunes_de(hoy); // Inicio de semana
    const clave_hoy = clave_fecha(hoy); // Hoy
    const propias_val = atleta.rutina === 'propia'; // Usa splits propios
    const sin_plan = propias_val && !atleta.datos.plan_semanal; // Aún no asigna días

    return (
        <div className="week">
            {plan_atleta(atleta).map(([tipo_plan, titulo_plan, detalle_plan], indice_val) =>
            {
                const fecha_val = sumar_dias(lunes_val, indice_val); // Día de la semana
                const clave_val = clave_fecha(fecha_val); // Clave del día
                const es_hoy = clave_val === clave_hoy; // Es hoy
                const hecho_val = hizo_sesion(atleta.datos.historial, clave_val); // Registró ese día
                const programada_val = atleta.datos.plan_carreras.find((item_val) => item_val.fecha === clave_val); // Carrera propia

                return (
                    <article key={indice_val} className={clsx('day', es_hoy && 'today')}>
                        <div className="day-top"><b>{nombres_dias[indice_val]}</b><span>{fecha_val.getDate()}</span></div>
                        <span className={clsx('tag', es_hoy && !sin_plan && tipo_plan !== 'descanso' && 'neon')}>{sin_plan ? 'Sin asignar' : etiquetas_tipo[tipo_plan]}</span>
                        <h3>{sin_plan ? 'Libre' : titulo_plan}</h3>
                        <p>{detalle_plan}</p>
                        {propias_val ? <SelectorDia atleta={atleta} indice={indice_val} /> : null}
                        {programada_val && !hecho_val ? (
                            <Link className="sched-mark" href="/atleta/running/actividad"><b>Programada</b>{programada_val.titulo}{programada_val.km ? ` · ${formatear_numero(programada_val.km, 1)} km` : ''}</Link>
                        ) : null}
                        {hecho_val ? <span className="done-mark"><IconoCheck />Registrado</span> : null}
                        {!hecho_val && es_hoy && tipo_plan !== 'descanso' && !sin_splits_propios(atleta) ? <Link className="btn btn-primary btn-sm" href="/atleta/hoy" style={{ width: '100%' }}>Registrar</Link> : null}
                    </article>
                );
            })}
        </div>
    );
}

// COMPONENTE PRINCIPAL
// Plan de la semana (plantilla o splits propios) y gestión de splits (VIEWS.plan de legacy)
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
    const lunes_val = lunes_de(hoy_val); // Inicio de semana
    const propias_val = atleta.rutina === 'propia'; // Usa splits propios

    // Empieza un borrador con esa sesión y abre el registro
    function registrar(clave_val: string)
    {
        iniciar_borrador(clave_val, atleta);
        router.push('/atleta/registro');
    }

    return (
        <>
            <EncabezadoVista
                antetitulo="Plan de la semana"
                titulo={`Semana del ${lunes_val.getDate()} de ${lunes_val.toLocaleDateString('es-MX', { month: 'long' })}`}
                entradilla={propias_val ? 'Plan personalizado · elige Upper Body, Lower Body o descanso para cada día.' : `Plantilla VIRTUS · ${atleta.disciplina} · ${atleta.nivel} · ${atleta.objetivo}`}
            />
            {propias_val ? null : <SelectorModo atleta={atleta} />}
            <Semana atleta={atleta} hoy={hoy_val} />
            {propias_val ? (
                <p className="muted small" style={{ marginTop: 20 }}>
                    Tu plan se guarda en la nube y se usa en Hoy, en el registro y en tu racha.
                </p>
            ) : null}
            {propias_val ? <MisSplits atleta={atleta} al_registrar={registrar} /> : null}
        </>
    );
}
