'use client';

// IMPORTACIONES
import { useState } from 'react'; // Estado de cada panel
import Image from 'next/image'; // Imágenes optimizadas
import Link from 'next/link'; // Navegación interna
import clsx from 'clsx'; // Composición de clases condicionales
import Contador from '@/componentes/ui/Contador'; // Ajuste − / +
import Deslizador from '@/componentes/ui/Deslizador'; // Rango 0–10
import type { ClaveModulo } from '@/datos/modulos_landing'; // Claves de módulo

// TIPOS
interface PropsPanelesModulo
{
    actual: ClaveModulo;
}

// VARIABLES
// Valores iniciales del panel Fuerza: [clave, etiqueta, valor, paso, mínimo, máximo, texto bajar, texto subir]
const contadores_fuerza = [
    ['peso', 'Peso · kg', 80, 2.5, 0, 400, 'Bajar peso', 'Subir peso'],
    ['reps', 'Reps', 8, 1, 1, 50, 'Menos repeticiones', 'Más repeticiones'],
    ['series', 'Series', 4, 1, 1, 10, 'Menos series', 'Más series'],
] as const;

// Deslizadores del panel Fuerza: [clave, etiqueta, valor inicial]
const deslizadores_fuerza = [
    ['r1', 'Sensaciones', 8],
    ['r2', 'Molestia articular', 2],
    ['r3', 'Pump', 7],
] as const;

// Parciales del panel Running: [km, ancho de barra, tiempo]
const parciales_running = [
    ['Km 1', '94%', '5:20'],
    ['Km 2', '97%', '5:14'],
    ['Km 3', '100%', '5:09'],
    ['Km 4', '98%', '5:11'],
] as const;

// FUNCIONES
// Silueta guía de frente/espalda o de lado (FIG_FRONT y FIG_SIDE de legacy)
function SiluetaGuia({ lateral }: { lateral: boolean })
{
    return (
        <svg id="guide-svg" viewBox="0 0 60 136" aria-hidden="true">
            <g fill="none" stroke="#A3A3A3" strokeWidth="1" strokeDasharray="3 3">
                {lateral ? (
                    <>
                        <circle cx="32" cy="11" r="8" />
                        <path d="M25 22h13l3 36H23z" />
                        <path d="M30 26l-2 30h5l2-28" />
                        <path d="M23 58h17l-1 10H25z" />
                        <path d="M26 68h12l-2 64h-8z" />
                    </>
                ) : (
                    <>
                        <circle cx="30" cy="11" r="8" />
                        <path d="M18 22h24l4 36H14z" />
                        <path d="M14 24l-7 32h5l6-26M46 24l7 32h-5l-6-26" />
                        <path d="M16 58h28l-2 10H18z" />
                        <path d="M18 68h11l-1 64h-8zM31 68h11l-2 64h-8z" />
                    </>
                )}
            </g>
        </svg>
    );
}

// COMPONENTE PRINCIPAL
// Paneles de ejemplo de cada módulo; solo se ve el del módulo actual
export default function PanelesModulo({ actual }: PropsPanelesModulo)
{
    const [vista_fuerza, set_vista_fuerza] = useState<'sesion' | 'registro'>('sesion'); // Ejercicios o sensaciones
    const [valores_fuerza, set_valores_fuerza] = useState<Record<string, number>>({ peso: 80, reps: 8, series: 4 }); // Contadores
    const [deslizadores_val, set_deslizadores_val] = useState<Record<string, number>>({ r1: 8, r2: 2, r3: 7 }); // Sensaciones
    const [angulo_val, set_angulo_val] = useState<'frente' | 'espalda' | 'lateral'>('frente'); // Ángulo de la foto
    const [anadida_val, set_anadida_val] = useState(false); // Escáner: añadida a la sesión

    return (
        <div className="module-ui">
            <div className="panel" data-panel="fuerza" hidden={actual !== 'fuerza'}>
                <div className="p-head">
                    <span>Registro de sesión</span>
                    <div className="mini-seg" role="group" aria-label="Vista de entrenamiento">
                        <button type="button" className={clsx(vista_fuerza === 'sesion' && 'on')} onClick={() => set_vista_fuerza('sesion')}>Ejercicios</button>
                        <button type="button" className={clsx(vista_fuerza === 'registro' && 'on')} onClick={() => set_vista_fuerza('registro')}>Sensaciones</button>
                    </div>
                </div>
                <div className="p-view" hidden={vista_fuerza !== 'sesion'}>
                    <div className="p-row"><p className="p-title">Press banca inclinado</p><span className="muted tnum">Ejercicio 1 de 6</span></div>
                    <div className="steppers">
                        {contadores_fuerza.map(([clave_val, etiqueta_val, , paso_val, minimo_val, maximo_val, bajar_val, subir_val]) => (
                            <Contador
                                key={clave_val}
                                etiqueta={etiqueta_val}
                                valor={valores_fuerza[clave_val]}
                                paso={paso_val}
                                minimo={minimo_val}
                                maximo={maximo_val}
                                texto_bajar={bajar_val}
                                texto_subir={subir_val}
                                al_cambiar={(valor_nuevo) => set_valores_fuerza({ ...valores_fuerza, [clave_val]: valor_nuevo })}
                            />
                        ))}
                    </div>
                    <div className="set-text"><span>Precargado de tu última sesión</span><span className="muted small">Sigue: Aperturas con mancuerna · 3 × 12. Se guarda como borrador mientras escribes.</span></div>
                </div>
                <div className="p-view" hidden={vista_fuerza !== 'registro'}>
                    {deslizadores_fuerza.map(([clave_val, etiqueta_val]) => (
                        <div key={clave_val} className="slider-row">
                            <div className="p-row"><span>{etiqueta_val}</span><b>{deslizadores_val[clave_val]}</b></div>
                            <Deslizador nombre={clave_val} etiqueta={etiqueta_val} valor={deslizadores_val[clave_val]} al_cambiar={(valor_nuevo) => set_deslizadores_val({ ...deslizadores_val, [clave_val]: valor_nuevo })} />
                        </div>
                    ))}
                </div>
            </div>

            <div className="panel" data-panel="tecnica" hidden={actual !== 'tecnica'}>
                <div className="p-head"><span>Revisión de técnica</span><span>Coach Andrea · hace 2 h</span></div>
                <div className="clip-row">
                    <div className="clip-vid">
                        <Image src="/assets/imagenes/foto_10.png" alt="Atleta grabando su sentadilla" fill sizes="160px" style={{ objectPosition: '52% 40%' }} />
                        <span>Sentadilla · 120 kg</span>
                    </div>
                    <div className="clip-side">
                        <div className="p-row"><span className="muted" style={{ fontSize: 14 }}>Técnica</span><b className="tnum">3 / 5</b></div>
                        <div className="segs" aria-label="Calificación 3 de 5"><i className="on" /><i className="on" /><i className="on" /><i /><i /></div>
                        <p className="small muted">3 correcciones marcadas en el video.</p>
                    </div>
                </div>
                <div className="scrub" aria-hidden="true"><span className="scrub-fill" id="tec-fill" /><i style={{ left: '22%' }} /><i style={{ left: '48%' }} /><i style={{ left: '74%' }} /></div>
                <ul className="notes">
                    <li><span>0:02</span>Rodillas hacia dentro al subir.</li>
                    <li><span>0:06</span>Baja la cadera 5 cm más.</li>
                </ul>
            </div>

            <div className="panel" data-panel="progreso" hidden={actual !== 'progreso'}>
                <div className="p-head"><span>Evidencia física</span><span>Semana 6 · foto 18</span></div>
                <div className="prog-row">
                    <div className="guide"><span className="guide-c" /><span className="guide-c" /><span className="guide-c" /><span className="guide-c" /><SiluetaGuia lateral={angulo_val === 'lateral'} /></div>
                    <div className="prog-side">
                        <div className="segctl" role="group" aria-label="Ángulo de la foto">
                            {(['frente', 'espalda', 'lateral'] as const).map((angulo_item) => (
                                <button key={angulo_item} type="button" className={clsx(angulo_val === angulo_item && 'on')} onClick={() => set_angulo_val(angulo_item)}>
                                    {angulo_item[0].toUpperCase() + angulo_item.slice(1)}
                                </button>
                            ))}
                        </div>
                        <div className="weeks"><span>S3<small>24 ago</small></span><span>S4<small>31 ago</small></span><span>S5<small>7 sep</small></span><span className="on">S6<small>14 sep</small></span></div>
                        <p className="small muted">La silueta te coloca a la misma distancia y altura en cada foto.</p>
                    </div>
                </div>
            </div>

            <div className="panel" data-panel="escaner" hidden={actual !== 'escaner'}>
                <div className="p-head"><span>Escáner IA</span><span>Foto subida</span></div>
                <div className="scan-top">
                    <div className="viewfinder">
                        <Image src="/assets/imagenes/foto_12.png" alt="Foto de una prensa de pierna subida a VIRTUS" fill sizes="120px" style={{ objectPosition: '46% 45%' }} />
                        <span className="guide-c" /><span className="guide-c" /><span className="guide-c" /><span className="guide-c" /><span className="vf-line" />
                    </div>
                    <div><p className="p-title" style={{ fontSize: 20 }}>Prensa de pierna 45°</p><p className="small muted" style={{ marginTop: 4 }}>Máquina · Tren inferior</p></div>
                </div>
                <div className="scan-body">
                    <svg viewBox="0 0 96 130" aria-hidden="true">
                        <g fill="none" stroke="#A3A3A3" strokeWidth="1.5"><circle cx="24" cy="10" r="7" /><path d="M14 20h20l3 32H11z" /><path d="M12 52h24l-2 10H14z" /><path d="M14 62h9l-1 62h-7zM25 62h9l-2 62h-7z" /><circle cx="72" cy="10" r="7" /><path d="M62 20h20l3 32H59z" /><path d="M60 52h24l-2 10H62z" /><path d="M62 62h9l-1 62h-7zM73 62h9l-2 62h-7z" /></g>
                        <g fill="#CCFF00"><path d="M15 64h7l-1 26h-5zM26 64h7l-1 26h-5z" /><path d="M61 52h11v11H62zM72 52h11l-1 11H72z" /></g>
                    </svg>
                    <ol className="cues">
                        <li><b>1</b>Espalda y cadera pegadas al respaldo.</li>
                        <li><b>2</b>Pies al ancho de hombros, a media plataforma.</li>
                        <li><b>3</b>Baja hasta 90° sin despegar la cadera.</li>
                    </ol>
                </div>
                <button className="p-btn" type="button" id="scan-add" onClick={() => set_anadida_val(!anadida_val)}>
                    {anadida_val ? <><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.5 3.5L13 5" /></svg>Añadida a tu sesión</> : 'Añadir a mi sesión'}
                </button>
            </div>

            <div className="panel" data-panel="running" hidden={actual !== 'running'}>
                <div className="p-head"><span>Salida en curso</span><span id="run-clock">27:48</span></div>
                <div className="metrics">
                    <div><span className="m-l">Distancia</span><b className="m-v"><span id="run-dist">5.33</span><small>km</small></b></div>
                    <div><span className="m-l">Ritmo</span><b className="m-v">5:12<small>/km</small></b></div>
                    <div><span className="m-l">Pulso</span><b className="m-v"><span id="run-hr">156</span><small>lpm</small></b></div>
                </div>
                <ul className="splits" aria-label="Parciales por kilómetro">
                    {parciales_running.map(([km_val, ancho_val, tiempo_val]) => (
                        <li key={km_val}><span>{km_val}</span><span className="bar"><i style={{ width: ancho_val }} /></span><b>{tiempo_val}</b></li>
                    ))}
                    <li className="live"><span>Km 5</span><span className="bar"><i id="run-bar" style={{ width: '33%' }} /></span><b id="run-split">1:44</b></li>
                </ul>
                <Link href="/atleta/running/actividad" className="hx-cta">Ver dashboard completo →</Link>
            </div>

            <div className="panel" data-panel="hyrox" hidden={actual !== 'hyrox'}>
                <div className="p-head"><span>Simulacro HYROX</span><span>Estación 5 · Remo 1000 m</span></div>
                <div className="hx-top"><p className="hx-time">3:42</p><div className="hx-delta"><b>−0:08</b><span>vs. último simulacro</span></div></div>
                <div className="blocks" aria-label="5 de 8 estaciones completadas">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((estacion_val) => <i key={estacion_val} className={clsx(estacion_val <= 5 && 'on')}>{estacion_val}</i>)}
                </div>
                <div className="hx-foot"><span>Carrera 5 <b>4:51</b></span><span>Pulso medio <b>168 lpm</b></span></div>
                <Link href="/atleta/hyrox/resumen" className="hx-cta">Ver dashboard completo →</Link>
            </div>
        </div>
    );
}
