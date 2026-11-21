'use client';

// IMPORTACIONES
import { useState } from 'react'; // Estado del escaneo
import Boton from '@/componentes/ui/Boton'; // Botones de la marca
import CampoFormulario, { Selector } from '@/componentes/ui/CampoFormulario'; // Campos
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import FiguraMaquina from '@/componentes/escaner/FiguraMaquina'; // Figura animada de la técnica
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { agregar_ejercicio_escaner, useBorradorActual } from '@/servicios/entrenamiento'; // Añadir a la sesión
import { validar_archivo_imagen } from '@/servicios/perfil'; // Validación de imagen
import { identificar_maquina_con_ia, maquina_del_resultado } from '@/servicios/escaner_ia'; // Identificación con Gemini Flash
import { maquinas, type Maquina } from '@/datos/maquinas'; // Catálogo y forma de la máquina
import { figura_de_ejercicio } from '@/datos/figuras_maquinas'; // Figura animada de cada ejercicio

// TIPOS
type EstadoEscaneo = 'espera' | 'analizando' | 'desconocida' | 'listo';

interface Escaneo
{
    estado: EstadoEscaneo;
    url: string | null;
    maquina: Maquina | null;
    confianza: number;
    error: string;
    manual: boolean;
    corrigiendo: boolean;
    ejercicio: number; // Ejercicio cuya técnica se anima
}

// VARIABLES
const escaneo_inicial: Escaneo = { estado: 'espera', url: null, maquina: null, confianza: 0, error: '', manual: false, corrigiendo: false, ejercicio: 0 }; // Sin foto

// FUNCIONES
// Selector para elegir la máquina a mano
function SelectorMaquina({ etiqueta, al_elegir }: { etiqueta: string; al_elegir: (indice_val: number) => void })
{
    return (
        <CampoFormulario etiqueta={etiqueta}>
            <Selector id="m-correct" aria-label={etiqueta} defaultValue="" onChange={(evento_val) => evento_val.target.value !== '' && al_elegir(Number(evento_val.target.value))}>
                <option value="">Selecciona…</option>
                {maquinas.map((maquina_val, indice_val) => <option key={maquina_val.nombre} value={indice_val}>{maquina_val.nombre}</option>)}
            </Selector>
        </CampoFormulario>
    );
}

// COMPONENTE PRINCIPAL
// Escáner de máquinas: sube una foto, identifica la máquina con Gemini Flash y propone ejercicios (VIEWS.escaner de legacy)
export default function VistaEscaner()
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const hoy_val = useHoy(); // Fecha de referencia
    const borrador_val = useBorradorActual(atleta_val, hoy_val); // Sesión donde se agregan ejercicios
    const [escaneo_val, set_escaneo_val] = useState<Escaneo>(escaneo_inicial); // Estado del escaneo

    if (!atleta_val || !borrador_val || atleta_val.disciplina !== 'Hipertrofia')
    {
        return null;
    }

    const atleta = atleta_val; // Atleta no nulo
    const borrador = borrador_val; // Borrador no nulo
    const maquina_val = escaneo_val.maquina; // Máquina detectada (del catálogo o generada por la IA)
    const figura_val = maquina_val ? figura_de_ejercicio(maquina_val.ejercicios[escaneo_val.ejercicio], maquina_val) : null; // Técnica del ejercicio elegido
    const con_consejos = escaneo_val.estado === 'espera' || escaneo_val.estado === 'desconocida'; // Mostrar consejos

    // Valida la foto y analiza la máquina con Gemini Flash
    async function manejar_archivo(evento_val: React.ChangeEvent<HTMLInputElement>)
    {
        const archivo_val = evento_val.target.files?.[0]; // Foto elegida

        if (!archivo_val)
        {
            return;
        }

        const error_val = validar_archivo_imagen(archivo_val); // Formato y tamaño

        if (error_val)
        {
            set_escaneo_val({ ...escaneo_val, error: error_val });

            return;
        }

        set_escaneo_val({ ...escaneo_inicial, estado: 'analizando', url: URL.createObjectURL(archivo_val) });

        try
        {
            const resultado_val = await identificar_maquina_con_ia(archivo_val); // Identificación con IA

            set_escaneo_val((previo_val) =>
            {
                if (previo_val.estado !== 'analizando')
                {
                    return previo_val;
                }

                // La máquina puede venir del catálogo (por índice) o haberla generado la IA fuera de él
                const maquina_nueva = maquina_del_resultado(resultado_val);

                if (resultado_val.reconocida && maquina_nueva)
                {
                    return {
                        ...previo_val,
                        estado: 'listo',
                        maquina: maquina_nueva,
                        confianza: resultado_val.confianza,
                        error: '',
                    };
                }

                return {
                    ...previo_val,
                    estado: 'desconocida',
                    confianza: resultado_val.confianza,
                    error: resultado_val.error ?? '',
                };
            });
        }
        catch
        {
            set_escaneo_val((previo_val) =>
            {
                if (previo_val.estado !== 'analizando')
                {
                    return previo_val;
                }

                return {
                    ...previo_val,
                    estado: 'desconocida',
                    error: 'Error de conexión al analizar la imagen.',
                };
            });
        }
    }

    // Elección manual de la máquina
    function elegir_maquina(indice_val: number)
    {
        const maquina_elegida = maquinas[indice_val]; // Máquina del catálogo

        if (!maquina_elegida)
        {
            return;
        }

        set_escaneo_val({ ...escaneo_val, maquina: maquina_elegida, manual: true, corrigiendo: false, estado: 'listo', error: '', ejercicio: 0 });
    }

    // Panel derecho del encabezado según el estado
    function informacion()
    {
        if (escaneo_val.estado === 'analizando')
        {
            return (
                <div className="scan-info" role="status" aria-live="polite">
                    <div className="row"><span className="tag neon">IA</span><span className="eyebrow" style={{ margin: 0, color: 'var(--color-texto-tenue)' }}>Analizando…</span></div>
                    <p className="muted" style={{ margin: 0, lineHeight: 1.5 }}>Identificando la máquina de tu foto.</p>
                </div>
            );
        }

        if (escaneo_val.estado === 'desconocida')
        {
            return (
                <div className="scan-info" role="status">
                    <div className="row"><span className="tag">IA</span><span className="eyebrow" style={{ margin: 0, color: 'var(--color-texto-tenue)' }}>No reconocida</span></div>
                    <h2 className="scan-name">No reconocimos la máquina</h2>
                    <p className="muted" style={{ margin: 0, lineHeight: 1.5 }}>Prueba con otra foto más cercana y con buena luz, o elígela a mano.</p>
                    <SelectorMaquina etiqueta="Busca la máquina por nombre" al_elegir={elegir_maquina} />
                </div>
            );
        }

        if (maquina_val)
        {
            return (
                <div className="scan-info">
                    <div className="row"><span className="tag neon">IA</span><span className="eyebrow" style={{ margin: 0, color: 'var(--color-texto-tenue)' }}>{escaneo_val.manual ? 'Selección manual' : 'Análisis completado'}</span></div>
                    <div><p className="card-t" style={{ margin: '0 0 6px' }}>Máquina detectada</p><h2 className="scan-name">{maquina_val.nombre}</h2></div>
                    {escaneo_val.manual ? null : (
                        <div className="conf" aria-label={`${escaneo_val.confianza}% de confianza`}>
                            <div className="conf-bar"><i style={{ width: `${escaneo_val.confianza}%` }} /></div>
                            <span className="small">{escaneo_val.confianza}% de confianza</span>
                        </div>
                    )}
                    <div><p className="card-t" style={{ margin: '0 0 8px' }}>Músculos que trabaja</p><div className="tags">{maquina_val.musculos.map((musculo_val) => <span key={musculo_val} className="tag">{musculo_val}</span>)}</div></div>
                    {escaneo_val.corrigiendo
                        ? <SelectorMaquina etiqueta="Elige la máquina correcta" al_elegir={elegir_maquina} />
                        : <p className="muted small">¿No es esta máquina? <button type="button" className="link-btn" onClick={() => set_escaneo_val({ ...escaneo_val, corrigiendo: true })}>Corregir</button></p>}
                </div>
            );
        }

        return (
            <div className="scan-info">
                <div className="row"><span className="tag">IA</span><span className="eyebrow" style={{ margin: 0, color: 'var(--color-texto-tenue)' }}>Esperando foto</span></div>
                <h2 className="scan-name">Sube una foto para empezar</h2>
                <p className="muted" style={{ margin: 0, lineHeight: 1.5 }}>Encuadra la máquina completa. Formatos JPG, PNG o WEBP, máximo 10 MB.</p>
            </div>
        );
    }

    return (
        <>
            <EncabezadoVista antetitulo="Escáner IA" titulo="Escáner de máquinas." entradilla="Sube una foto de la máquina y te decimos qué ejercicios hacer y cómo usarla." />
            <div className="scan-layout">
                <div className="stack">
                    <section className="card scan-top-card">
                        <div className="scan-top">
                            <div className="stack" style={{ gap: 12 }}>
                                <div className="scan-photo">
                                    {escaneo_val.url ? (
                                        // URL blob local de la foto subida; next/image no aplica
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={escaneo_val.url} alt="Foto de la máquina subida" />
                                    ) : (
                                        <div className="scan-empty">
                                            <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="#A3A3A3" strokeWidth="1.5" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.8" /><path d="M4 18l5-5 4 4 3-3 4 4" /></svg>
                                            <span>Foto de la máquina</span>
                                        </div>
                                    )}
                                </div>
                                <div className="upload-wrap">
                                    <input id="scan-file" className="sr-file" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Subir imagen de la máquina" aria-describedby={con_consejos ? 'scan-tips' : undefined} onChange={manejar_archivo} />
                                    <label className="btn btn-ghost btn-sm" htmlFor="scan-file">Subir imagen</label>
                                    {con_consejos ? (
                                        <div className="tips-pop" role="tooltip" id="scan-tips">
                                            <div className="tips-card">
                                                <h3>Consejos para una buena imagen</h3>
                                                <ul><li>Encuadra la máquina completa</li><li>Procura que la imagen cuente con una buena iluminación</li><li>Evita personas en la toma</li></ul>
                                                <div className="tips-foot"><label className="btn btn-primary btn-sm" htmlFor="scan-file">Subir imagen</label></div>
                                            </div>
                                        </div>
                                    ) : null}
                                </div>
                                {escaneo_val.error ? <p className="form-msg" role="alert" style={{ margin: 0 }}>{escaneo_val.error}</p> : null}
                            </div>
                            {informacion()}
                        </div>
                    </section>
                    {maquina_val ? (
                        <>
                            <div>
                                <p className="card-t">Ejercicios que puedes hacer</p>
                                <div className="ex-cards">
                                    {maquina_val.ejercicios.map((ejercicio_val, indice_val) => (
                                        <article key={`${ejercicio_val.nombre}-${indice_val}`} className="ex-card">
                                            {/* Miniatura fija del ejercicio; al tocarla se anima su técnica en "Cómo usar" */}
                                            <button type="button" className="ex-img" title="Ver técnica" aria-pressed={indice_val === escaneo_val.ejercicio} aria-label={`Ver técnica: ${ejercicio_val.nombre}`} onClick={() => set_escaneo_val({ ...escaneo_val, ejercicio: indice_val })}>
                                                <FiguraMaquina datos={figura_de_ejercicio(ejercicio_val, maquina_val)} pose_fija={1} />
                                            </button>
                                            <h3>{ejercicio_val.nombre}</h3>
                                            <div className="tags"><span className="tag">{ejercicio_val.series} × {ejercicio_val.reps}</span><span className="tag">{ejercicio_val.musculo}</span></div>
                                            <Boton variante="fantasma" chico ancho_completo onClick={() => agregar_ejercicio_escaner(atleta, borrador, ejercicio_val)}>+ Agregar a mi sesión</Boton>
                                        </article>
                                    ))}
                                </div>
                            </div>
                            <section className="card">
                                <h2 className="how-h">Cómo usar {maquina_val.uso}</h2>
                                <div className="how-grid">
                                    {figura_val ? (
                                        <figure className="how-fig">
                                            <FiguraMaquina key={figura_val.ejercicio} datos={figura_val} />
                                            <figcaption className="muted small">{figura_val.ejercicio}</figcaption>
                                        </figure>
                                    ) : null}
                                    <ol className="cues how-steps">{maquina_val.pasos.map((paso_val, indice_val) => <li key={indice_val}><b>{indice_val + 1}</b><span>{paso_val}</span></li>)}</ol>
                                </div>
                                <div className="how-boxes">
                                    <div className="how-box"><p className="card-t" style={{ margin: '0 0 10px' }}>Errores comunes</p><ul>{maquina_val.errores.map((error_item) => <li key={error_item}>{error_item}</li>)}</ul></div>
                                    <div className="how-box"><p className="card-t" style={{ margin: '0 0 10px' }}>Consejo de seguridad</p><ul>{maquina_val.seguridad.map((consejo_val) => <li key={consejo_val}>{consejo_val}</li>)}</ul></div>
                                </div>
                                <div className="row wrap" style={{ justifyContent: 'flex-end', marginTop: 24 }}>
                                    <Boton onClick={() => { set_escaneo_val(escaneo_inicial); window.scrollTo(0, 0); }}>Iniciar nuevo escaneo</Boton>
                                </div>
                            </section>
                        </>
                    ) : null}
                </div>
            </div>
        </>
    );
}
