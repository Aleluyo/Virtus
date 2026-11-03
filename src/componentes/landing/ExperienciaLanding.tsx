'use client';

// IMPORTACIONES
import { useEffect, useLayoutEffect, useRef, useState } from 'react'; // Estado del módulo, ciclo del motor y visibilidad
import { flushSync } from 'react-dom'; // El motor necesita el DOM actualizado al instante
import Link from 'next/link'; // Navegación interna
import { useRouter } from 'next/navigation'; // Salida del último módulo
import clsx from 'clsx'; // Composición de clases condicionales
import PanelesModulo from '@/componentes/landing/PanelesModulo'; // Paneles de cada módulo
import VideoFondo from '@/componentes/ui/VideoFondo'; // Video con póster
import { iniciar_motor_landing } from '@/componentes/landing/motor_landing'; // Animación del portal
import { fondos_unicos, modulos_landing } from '@/datos/modulos_landing'; // Módulos y fondos
import type { MotorLanding } from '@/componentes/landing/motor_landing'; // API del motor
import type { ClaveModulo } from '@/datos/modulos_landing'; // Claves de módulo

// TIPOS
interface PropsExperienciaLanding
{
    children: React.ReactNode;
}

// VARIABLES
// Isotipo en data URI para el logo flotante, igual que legacy
const logo_flotante = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='436 328 642 600'%3E%3Cg fill='%23CCFF00'%3E%3Cpath d='M440 376H655L800 518L690 627Z'/%3E%3Cpath d='M452 636L568 524L594 548V766Z'/%3E%3Cpath d='M1074 332V635L762 924L622 790Z'/%3E%3C/g%3E%3C/svg%3E";

// COMPONENTE PRINCIPAL
// Hero de la landing: preloader, portal 3D y recorrido por los seis módulos. Las secciones llegan como children.
export default function ExperienciaLanding({ children }: PropsExperienciaLanding)
{
    const router = useRouter(); // Navegación al terminar el recorrido
    const ref_raiz = useRef<HTMLDivElement>(null); // Raíz de la landing
    const ref_motor = useRef<MotorLanding | null>(null); // Motor en ejecución
    const [actual, set_actual] = useState<ClaveModulo>('fuerza'); // Módulo visible
    const ref_actual = useRef<ClaveModulo>('fuerza'); // Módulo pintado, para no forzar render dentro del efecto
    const [ver_datos, set_ver_datos] = useState(false); // Pestaña Datos del panel lateral
    const indice_actual = modulos_landing.findIndex((modulo_val) => modulo_val.clave === actual); // Posición del módulo
    const modulo_actual = modulos_landing[indice_actual]; // Datos del módulo
    const modulo_siguiente = modulos_landing[indice_actual + 1]; // Siguiente módulo
    const terminal_val = !modulo_siguiente; // Último módulo

    // Activity oculta la landing sin desmontarla: landing-oculta apaga sus reglas sobre html y body antes de pintar la otra ruta
    useLayoutEffect(() =>
    {
        document.documentElement.classList.remove('landing-oculta');

        return () => document.documentElement.classList.add('landing-oculta');
    }, []);

    // Arranca el motor al montar y lo limpia al desmontar
    useEffect(() =>
    {
        if (!ref_raiz.current)
        {
            return;
        }

        const motor_val = iniciar_motor_landing({
            raiz: ref_raiz.current,
            al_cambiar_modulo: (clave_val) =>
            {
                // El primer pintado ocurre dentro de este efecto y repite el módulo inicial; flushSync no se permite ahí
                if (clave_val === ref_actual.current)
                {
                    return;
                }

                ref_actual.current = clave_val;
                flushSync(() => set_actual(clave_val));
            },
            al_terminal: () => router.push('/atleta/hyrox/resumen'),
        }); // Motor de la landing

        ref_motor.current = motor_val;

        return () => motor_val.limpiar();
    }, [router]);

    return (
        <div className="zona-landing" ref={ref_raiz}>
            <main className="experience" id="inicio" data-module={actual}>
                <div className="backgrounds" aria-hidden="true">
                    {fondos_unicos().map((fondo_val, indice_val) => (
                        <VideoFondo
                            key={fondo_val.id}
                            id={'bg-' + indice_val}
                            nombre={fondo_val.nombre}
                            diferido={false}
                            className="background"
                            loop={fondo_val.modo === 'loop'}
                            data-hold-last={fondo_val.modo === 'hold' ? fondo_val.fin ?? '' : undefined}
                        />
                    ))}
                </div>
                <div className="preloader" id="preloader" aria-label="Cargando VIRTUS">
                    <VideoFondo id="preloader-video" nombre="precarga" diferido={false} />
                    <div className="preloader-shade" />
                </div>
                {/* Data URI fijo; next/image no aplica */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="floating-logo" id="floating-logo" alt="VIRTUS" src={logo_flotante} />
                <div className="preloader-count" id="preloader-count" role="progressbar" aria-label="Progreso de carga" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
                    <span className="preloader-label">CALENTANDO</span>
                    <span className="preloader-num"><span id="preloader-value">0</span><span className="percent">%</span></span>
                </div>
                <canvas id="scene-canvas" className="scene-canvas" aria-hidden="true" />
                <div className="shade" aria-hidden="true" />

                <header className="header chrome" id="header">
                    <div className="brand"><span className="wordmark">VIRTUS</span></div>
                    <div className="header-actions">
                        <Link className="login-link" href="/acceso"><span className="l-long">Iniciar sesión</span><span className="l-short">Entrar</span></Link>
                        <Link className="menu" href="/acceso?modo=registro">Crear cuenta</Link>
                    </div>
                </header>

                <nav className="planet-list chrome" aria-label="Módulos">
                    {modulos_landing.map((modulo_val, indice_val) => (
                        <button
                            key={modulo_val.clave}
                            type="button"
                            className={clsx('planet-item', modulo_val.clave === actual && 'active')}
                            aria-current={modulo_val.clave === actual ? 'true' : undefined}
                            aria-label={`Ir a ${modulo_val.nombre}`}
                            onClick={() => ref_motor.current?.viajar(modulo_val.clave)}
                        >
                            <span className="n">{String(indice_val + 1).padStart(2, '0')}</span>
                            <span>{modulo_val.nombre}</span>
                        </button>
                    ))}
                </nav>

                <canvas id="portal-canvas" className="portal-canvas" aria-hidden="true" />
                <section className="portal-wrap chrome" aria-label="Siguiente módulo">
                    <div className="portal-heading">
                        <span>Siguiente:</span>
                        <span>
                            <span id="next-number" hidden={terminal_val}>{terminal_val ? '' : `[${String(indice_actual + 2).padStart(2, '0')}]`}</span>{' '}
                            <strong id="next-name">{terminal_val ? 'Tu primera sesión' : modulo_siguiente.nombre}</strong>
                        </span>
                    </div>
                    <button className="portal" id="portal" type="button" aria-label={terminal_val ? 'Crear tu cuenta VIRTUS' : `Viajar a ${modulo_siguiente.nombre}`} onClick={() => ref_motor.current?.viajar()}>
                        <video id="portal-video" muted playsInline preload="auto" />
                        {/* El motor la dibuja en el canvas; debe ser un <img> real */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img id="portal-image" src="/assets/imagenes/hyrox_app.jpg" alt="VIRTUS para HYROX" hidden />
                    </button>
                </section>

                <section className="planet-content chrome" aria-live="polite">
                    <h1 id="planet-title">{modulo_actual.nombre.toUpperCase()}</h1>
                    <div className={clsx('module-side', ver_datos && 'show-facts')} id="module-side">
                        <div className="side-tabs" role="group" aria-label="Vista del módulo">
                            <button type="button" className={clsx(!ver_datos && 'on')} onClick={() => set_ver_datos(false)}>Web</button>
                            <button type="button" className={clsx(ver_datos && 'on')} onClick={() => set_ver_datos(true)}>Datos</button>
                        </div>
                        <PanelesModulo actual={actual} />
                        <dl id="facts">
                            {modulo_actual.datos.map(([clave_val, valor_val]) => (
                                <div key={clave_val} className="fact"><dt>{clave_val}</dt><dd>{valor_val}</dd></div>
                            ))}
                        </dl>
                    </div>
                </section>

                <div className="transition-layer" aria-hidden="true"><video id="transition-video" muted playsInline preload="auto" /></div>
                <div className="loading" aria-hidden="true">Cargando serie…</div>
                <div className="custom-cursor" aria-hidden="true">
                    <span className="cursor-orbit" /><span className="cursor-dot" /><span className="cursor-label">{terminal_val ? 'Unirme' : 'Siguiente'}</span>
                </div>
            </main>
            {children}
        </div>
    );
}
