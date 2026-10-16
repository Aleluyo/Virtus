// IMPORTACIONES
import Link from 'next/link'; // Navegación interna
import Isotipo from '@/componentes/ui/Isotipo'; // Isotipo de la marca

// VARIABLES
// Pasos de "Cómo funciona": [número, título, texto]
const pasos_como_funciona = [
    ['01', 'Elige tu plan.', 'Plantillas de VIRTUS o tus propias rutinas: volumen, definición, running o HYROX.'],
    ['02', 'Entrena y registra después.', 'Al terminar, vacía tu sesión completa. Los valores de la última vez ya vienen cargados.'],
    ['03', 'Registra y avanza.', 'Pump, molestias y sensaciones en segundos. VIRTUS guarda un borrador mientras escribes.'],
];

// Filas de la maqueta del navegador: [ejercicio, última vez, series, reps, kg]
const filas_maqueta = [
    ['Press banca inclinado', 'Última vez: 4 × 8 · 72.5 kg', '4', '8', '72.5'],
    ['Remo con barra', 'Última vez: 4 × 10 · 60 kg', '4', '10', '60'],
    ['Press militar', 'Última vez: 3 × 10 · 40 kg', '3', '10', '40'],
];

// Videos de la bandeja de ejemplo: [duración, atleta, ejercicio, estado, nuevo]
const clips_bandeja = [
    ['0:14', 'Daniela R.', 'Sentadilla trasera · 110 kg', 'Sin revisar', true],
    ['0:21', 'Marco L.', 'Peso muerto rumano · 140 kg', 'Calificado · 4 / 5', false],
    ['0:09', 'Sofía G.', 'Press militar · 42.5 kg', 'Calificado · 3 / 5', false],
] as const;

// Preguntas frecuentes: [pregunta, respuesta]
const preguntas_frecuentes = [
    ['¿Necesito coach para usar VIRTUS?', 'No. Rutinas, registro y escáner funcionan solos; la revisión de técnica con un coach es opcional.'],
    ['¿Necesito reloj inteligente?', 'No. Puedes registrar distancia, tiempo y pulso a mano.'],
    ['¿El escáner reconoce cualquier máquina?', 'Sube una foto de la máquina. Reconoce el equipo común de gimnasio comercial; si no la identifica, puedes buscarla por nombre.'],
    ['¿Quién ve mis fotos de progreso?', 'Solo tú, salvo que decidas compartirlas con tu coach.'],
    ['¿En qué dispositivos funciona?', 'Por ahora VIRTUS funciona solo en el navegador de una computadora.'],
    ['¿Puedo usarlo sin cuenta?', 'No. Necesitas una cuenta para usar VIRTUS; crearla toma menos de un minuto.'],
];

// COMPONENTE PRINCIPAL
// Secciones bajo el hero: Problema, Cómo funciona, Coaches, Preguntas frecuentes, cierre y pie (estáticas)
export default function SeccionesLanding()
{
    return (
        <div className="sections">
            <section id="problema" aria-labelledby="problema-h">
                <div className="section">
                    <div className="split reveal">
                        <div><p className="eyebrow">El problema</p><h2 className="h2" id="problema-h">Tu progreso no debería vivir en notas sueltas.</h2></div>
                        <p className="body">Hoy anotas tu entrenamiento en las notas del celular, sin orden, o no lo registras y pierdes tus avances. Entrena sin distracciones y, al llegar a casa, vacía tu sesión completa en VIRTUS desde tu computadora, con los valores de la última vez ya cargados.</p>
                    </div>
                    <div className="stats reveal">
                        <div className="stat"><span className="stat-num">01</span><p>Tu sesión completa en un solo formulario.</p></div>
                        <div className="stat"><span className="stat-num">02</span><p>Menos de 2 minutos de pantalla por sesión.</p></div>
                        <div className="stat"><span className="stat-num">03</span><p>Cero notas sueltas, cero hojas de cálculo.</p></div>
                    </div>
                </div>
            </section>

            <section id="como-funciona" aria-labelledby="como-h">
                <div className="section">
                    <div className="how-grid">
                        <div>
                            <div className="sec-head reveal"><p className="eyebrow">Cómo funciona</p><h2 className="h2" id="como-h">De tu entrenamiento a tu historial en tres pasos.</h2></div>
                            <ol className="steps reveal">
                                {pasos_como_funciona.map(([numero_val, titulo_val, texto_val]) => (
                                    <li key={numero_val} className="step"><span className="step-n">{numero_val}</span><h3>{titulo_val}</h3><p>{texto_val}</p></li>
                                ))}
                            </ol>
                        </div>
                        <figure className="phone-item reveal">
                            <div className="browser" role="img" aria-label="Pantalla Hoy de VIRTUS en el navegador de una computadora">
                                <div className="br-bar"><i /><i /><i /><span className="br-url">virtus.app/hoy</span></div>
                                <div className="br-body">
                                    <nav className="br-nav"><span className="on"><b>01</b>Hoy</span><span><b>02</b>Plan</span><span><b>03</b>Historial</span><span><b>04</b>Récords</span><span><b>05</b>Escáner</span><span><b>06</b>Coach</span></nav>
                                    <div className="br-main">
                                        <p className="br-eb">Hoy · Martes</p>
                                        <h3 className="ph-title br-title">Upper Body</h3>
                                        <p className="br-sub">Vacía tu sesión completa. Cada ejercicio trae tu última vez.</p>
                                        <div className="br-rows">
                                            {filas_maqueta.map(([ejercicio_val, ultima_val, series_val, reps_val, kg_val]) => (
                                                <div key={ejercicio_val} className="br-row"><span>{ejercicio_val}<small>{ultima_val}</small></span><em>{series_val}</em><em>{reps_val}</em><em>{kg_val}</em></div>
                                            ))}
                                        </div>
                                        <div className="br-foot"><span className="br-draft">Borrador guardado · 8:12 p.m.</span><span className="br-btn">Guardar sesión</span></div>
                                    </div>
                                </div>
                            </div>
                            <figcaption className="phone-cap">Tu sesión del día, lista para registrar desde tu computadora.</figcaption>
                        </figure>
                    </div>
                </div>
            </section>

            <section id="coaches" aria-labelledby="coaches-h">
                <div className="section">
                    <div className="coach-grid">
                        <div className="coach-copy reveal">
                            <p className="eyebrow">Para coaches</p>
                            <h2 className="h2" id="coaches-h">Revisa la técnica de tus atletas desde tu computadora.</h2>
                            <p className="body">Recibe en una sola bandeja las solicitudes de tus atletas, con el video y su contexto: ejercicio, peso y repeticiones. Comenta por segundo, califica y consulta su historial antes de responder.</p>
                            <Link className="btn btn-outline" href="/acceso?modo=registro&rol=coach">Quiero ser coach VIRTUS</Link>
                        </div>
                        <div className="tray reveal" aria-label="Bandeja de videos de atletas">
                            <div className="tray-head"><b>Bandeja</b><span className="tnum">3 videos</span></div>
                            <div className="clips">
                                {clips_bandeja.map(([duracion_val, atleta_val, ejercicio_val, estado_val, nuevo_val]) => (
                                    <div key={atleta_val} className="clip">
                                        <div className="clip-thumb"><span>{duracion_val}</span></div>
                                        <div className="clip-info">
                                            <div className="clip-top"><span className="clip-name">{atleta_val}</span>{nuevo_val ? <span className="tag">Nuevo</span> : null}</div>
                                            <span className="clip-ex">{ejercicio_val}</span>
                                            <span className="clip-status">{estado_val}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section id="faq" aria-labelledby="faq-h">
                <div className="section faq reveal">
                    <p className="eyebrow">Preguntas frecuentes</p>
                    <h2 className="h2" id="faq-h">Lo que suelen preguntar.</h2>
                    {preguntas_frecuentes.map(([pregunta_val, respuesta_val]) => (
                        <details key={pregunta_val}><summary>{pregunta_val}<span className="plus" aria-hidden="true" /></summary><p>{respuesta_val}</p></details>
                    ))}
                </div>
            </section>

            <section className="closing" aria-label="Cierre">
                <div className="section reveal" style={{ paddingBottom: 0 }}>
                    <p className="closing-title">Menos pantalla. <span>Más serie.</span></p>
                    <Link className="btn btn-primary" href="/acceso?modo=registro">Crear mi cuenta</Link>
                </div>
            </section>

            <footer className="footer">
                <div className="footer-in">
                    <a className="footer-logo" href="#inicio" aria-label="VIRTUS, volver arriba">
                        <Isotipo />
                        <span>VIRTUS</span>
                    </a>
                    <div className="footer-links">
                        <span>© 2026 VIRTUS</span>
                        <a href="#">Privacidad</a><a href="#">Términos</a>
                    </div>
                </div>
            </footer>
        </div>
    );
}
