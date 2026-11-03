// IMPORTACIONES
import { fondos_unicos, imagen_terminal, modulos_landing } from '@/datos/modulos_landing'; // Módulos y fondos
import { ruta_video_ventana } from '@/lib/medios'; // Versión del video según la ventana
import type { ClaveModulo, MedioImagen, MedioVideo } from '@/datos/modulos_landing'; // Tipos de los módulos

// TIPOS
export interface OpcionesMotor
{
    raiz: HTMLElement;
    al_cambiar_modulo: (clave_val: ClaveModulo) => void;
    al_terminal: () => void;
}

export interface MotorLanding
{
    viajar: (destino_val?: ClaveModulo) => void;
    limpiar: () => void;
}

interface EstadoModulo
{
    clave: ClaveModulo;
    entrada: MedioVideo;
    siguiente: ClaveModulo | null;
    portal: MedioVideo | MedioImagen;
    terminal: boolean;
    fondo: string;
}

type Medio = HTMLVideoElement | HTMLImageElement;

// VARIABLES
// Duraciones de la secuencia de inicio (startExperience de legacy)
const limite_medio_ms = 2500; // Espera máxima a que cargue un medio
const revelado_ms = 1050; // Apertura del portal
const expansion_ms = 1100; // Expansión del portal a pantalla completa

// FUNCIONES
// Curva ease-in-out cúbica
function suavizar(tiempo_val: number)
{
    return tiempo_val < 0.5 ? 4 * tiempo_val * tiempo_val * tiempo_val : 1 - Math.pow(-2 * tiempo_val + 2, 3) / 2;
}

// Ancho y alto natural de un video o imagen
function tamano_medio(medio_val: Medio): [number, number]
{
    return medio_val instanceof HTMLVideoElement ? [medio_val.videoWidth, medio_val.videoHeight] : [medio_val.naturalWidth, medio_val.naturalHeight];
}

// ¿El medio ya tiene un cuadro para dibujar?
function medio_listo(medio_val: Medio)
{
    return medio_val instanceof HTMLVideoElement ? medio_val.readyState >= 2 : medio_val.complete && medio_val.naturalWidth > 0;
}

// Puntos de un rectángulo redondeado centrado en el origen (11 por esquina)
function puntos_redondeados(ancho_val: number, alto_val: number, radio_val: number)
{
    const radio_final = Math.min(radio_val, ancho_val / 2, alto_val / 2); // Radio que cabe
    const puntos_val: [number, number][] = []; // Contorno
    const arcos_val = [
        [ancho_val / 2 - radio_final, -alto_val / 2 + radio_final, -Math.PI / 2, 0],
        [ancho_val / 2 - radio_final, alto_val / 2 - radio_final, 0, Math.PI / 2],
        [-ancho_val / 2 + radio_final, alto_val / 2 - radio_final, Math.PI / 2, Math.PI],
        [-ancho_val / 2 + radio_final, -alto_val / 2 + radio_final, Math.PI, Math.PI * 1.5],
    ]; // Centro y ángulos de cada esquina

    // Cada esquina
    for (const [centro_x, centro_y, angulo_ini, angulo_fin] of arcos_val)
    {
        for (let indice_val = 0; indice_val <= 10; indice_val++)
        {
            const angulo_val = angulo_ini + (angulo_fin - angulo_ini) * indice_val / 10; // Ángulo del punto

            puntos_val.push([centro_x + Math.cos(angulo_val) * radio_final, centro_y + Math.sin(angulo_val) * radio_final]);
        }
    }

    return puntos_val;
}

// Proyección en perspectiva de un punto rotado en X e Y (distancia focal 850)
function proyectar(x_val: number, y_val: number, rot_x: number, rot_y: number, centro_x: number, centro_y: number): [number, number]
{
    const rad_x = rot_x * Math.PI / 180; // Rotación X en radianes
    const rad_y = rot_y * Math.PI / 180; // Rotación Y en radianes
    const x_rot = x_val * Math.cos(rad_y); // X tras rotar
    const y_rot = y_val * Math.cos(rad_x); // Y tras rotar
    const z_val = x_val * Math.sin(rad_y) - y_val * Math.sin(rad_x); // Profundidad
    const factor_val = 850 / (850 + z_val); // Perspectiva

    return [centro_x + x_rot * factor_val, centro_y + y_rot * factor_val];
}

// Formato m:ss del panel de running
function formato_reloj(segundos_val: number)
{
    return `${Math.floor(segundos_val / 60)}:${String(segundos_val % 60).padStart(2, '0')}`;
}

// COMPONENTE PRINCIPAL
// Arranca la experiencia de la landing sobre su raíz y devuelve cómo viajar y cómo limpiar todo al desmontar
export function iniciar_motor_landing({ raiz, al_cambiar_modulo, al_terminal }: OpcionesMotor): MotorLanding
{
    const buscar = <T extends Element>(selector_val: string) => raiz.querySelector<T>(selector_val) as T; // Elemento dentro de la landing
    const documento_raiz = document.documentElement; // <html>
    const cuerpo_doc = document.body; // <body>
    const experiencia = buscar<HTMLElement>('.experience'); // Hero
    const lista_modulos = buscar<HTMLElement>('.planet-list'); // Menú de módulos
    const cabecera = buscar<HTMLElement>('#header'); // Encabezado
    const portal = buscar<HTMLButtonElement>('#portal'); // Botón del portal
    const video_portal = buscar<HTMLVideoElement>('#portal-video'); // Vista previa en video
    const imagen_portal = buscar<HTMLImageElement>('#portal-image'); // Vista previa en imagen
    const video_transicion = buscar<HTMLVideoElement>('#transition-video'); // Video del viaje
    const lienzo_portal = buscar<HTMLCanvasElement>('#portal-canvas'); // Canvas del portal
    const lienzo_escena = buscar<HTMLCanvasElement>('#scene-canvas'); // Canvas del cuadro congelado
    const ctx_portal = lienzo_portal.getContext('2d') as CanvasRenderingContext2D; // Contexto del portal
    const ctx_escena = lienzo_escena.getContext('2d') as CanvasRenderingContext2D; // Contexto de la escena
    const cursor_propio = buscar<HTMLElement>('.custom-cursor'); // Cursor personalizado
    const lado_modulo = buscar<HTMLElement>('#module-side'); // Panel lateral del módulo
    const titulo_modulo = buscar<HTMLElement>('#planet-title'); // Título grande
    const contenido_modulo = buscar<HTMLElement>('.planet-content'); // Bloque de contenido
    const relleno_tecnica = buscar<HTMLElement>('#tec-fill'); // Barra del panel Técnica
    const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches; // Movimiento reducido

    const temporizadores = new Set<ReturnType<typeof setTimeout>>(); // Timeouts activos
    const limpiezas: (() => void)[] = []; // Listeners y observadores a retirar
    let activo = true; // false tras desmontar: detiene bucles y promesas

    // Estado de cada módulo derivado de los datos
    const ids_fondos = fondos_unicos(); // Fondos sin repetir
    const estados: Record<ClaveModulo, EstadoModulo> = Object.fromEntries(modulos_landing.map((modulo_val, indice_val) =>
    {
        const siguiente_val = modulos_landing[indice_val + 1]; // Módulo siguiente
        const id_fondo = (modulo_val.fondo ? 'loop:' : 'hold:') + (modulo_val.fondo ?? modulo_val.entrada).nombre; // Fondo del módulo

        return [modulo_val.clave, {
            clave: modulo_val.clave,
            entrada: modulo_val.entrada,
            siguiente: siguiente_val?.clave ?? null,
            portal: siguiente_val ? siguiente_val.entrada : imagen_terminal,
            terminal: !siguiente_val,
            fondo: 'bg-' + ids_fondos.findIndex((fondo_val) => fondo_val.id === id_fondo),
        }];
    })) as Record<ClaveModulo, EstadoModulo>;

    let actual: ClaveModulo = 'fuerza'; // Módulo visible
    let ocupado = false; // Viaje en curso
    let primer_render = true; // Evita animar la lista al inicio
    let hero_visible = true; // El hero está en pantalla
    let radio_portal = 90; // Radio de las esquinas del portal
    let rot_x = 0; // Rotación actual X
    let rot_y = 0; // Rotación actual Y
    let objetivo_x = 0; // Rotación deseada X
    let objetivo_y = 0; // Rotación deseada Y
    let expansion = 0; // 0 = portal, 1 = pantalla completa
    let escala_mascara = 0; // Apertura del portal
    let opacidad_lienzo = 1; // Opacidad del portal
    let transicion_activa = false; // Dibujando el medio del viaje
    let hay_congelado = false; // Hay un cuadro congelado en la escena
    let opacidad_congelado = 1; // Opacidad del cuadro congelado
    let medio_transicion: Medio = video_transicion; // Medio del viaje en curso
    let ultimo_cuadro = performance.now(); // Marca del cuadro anterior
    let limpiado = false; // El canvas ya se limpió fuera de vista
    let intervalo_running: ReturnType<typeof setInterval> | 0 = 0; // Reloj del panel Running
    let segundos_km = 104; // Segundos del km en curso (panel Running)
    let segundos_totales = 27 * 60 + 48; // Tiempo total (panel Running)
    let pulso_val = 156; // Pulso simulado (panel Running)

    // setTimeout que se cancela al desmontar
    function esperar_ms(milisegundos_val: number, accion_val?: () => void)
    {
        return new Promise<void>((resolver_val) =>
        {
            const temporizador_val = setTimeout(() =>
            {
                temporizadores.delete(temporizador_val);

                if (activo)
                {
                    accion_val?.();
                }

                resolver_val();
            }, milisegundos_val);

            temporizadores.add(temporizador_val);
        });
    }

    // Promesa que se cumple con el primer evento del elemento
    function una_vez(elemento_val: EventTarget, evento_val: string)
    {
        return new Promise<void>((resolver_val) => elemento_val.addEventListener(evento_val, () => resolver_val(), { once: true }));
    }

    // Espera dos cuadros de animación
    function dos_cuadros()
    {
        return new Promise<void>((resolver_val) => requestAnimationFrame(() => requestAnimationFrame(() => resolver_val())));
    }

    // Anima un valor de 0 a 1 con la curva suave
    function animar_valor(asignar_val: (valor_val: number) => void, duracion_val: number)
    {
        const duracion_final = reducido ? 1 : duracion_val; // Instantáneo con movimiento reducido

        return new Promise<void>((resolver_val) =>
        {
            const inicio_val = performance.now(); // Marca de inicio

            // Un paso por cuadro
            function paso(ahora_val: number)
            {
                const avance_val = Math.min(1, (ahora_val - inicio_val) / duracion_final); // Progreso 0–1

                asignar_val(suavizar(avance_val));

                if (avance_val < 1 && activo)
                {
                    requestAnimationFrame(paso);
                }
                else
                {
                    resolver_val();
                }
            }

            requestAnimationFrame(paso);
        });
    }

    // Quita y vuelve a poner una clase para reiniciar su animación
    function reactivar_clase(elemento_val: HTMLElement, clase_val: string)
    {
        elemento_val.classList.remove(clase_val);
        void elemento_val.offsetWidth;
        elemento_val.classList.add(clase_val);
    }

    // Diseño apilado de pantallas angostas
    function apilado()
    {
        return matchMedia('(max-width:900px)').matches;
    }

    // Fondo del módulo actual
    function fondo_visible()
    {
        return buscar<HTMLVideoElement>('#' + estados[actual].fondo);
    }

    // Lleva un video congelado a su último cuadro (o al segundo indicado)
    function ir_al_final(video_val: HTMLVideoElement)
    {
        const fin_val = parseFloat(video_val.dataset.holdLast ?? ''); // Segundo final

        // Cambia el tiempo cuando ya hay metadatos
        const mover_val = () =>
        {
            try
            {
                video_val.currentTime = fin_val > 0 ? Math.min(fin_val, video_val.duration - 0.05) : Math.max(0, video_val.duration - 0.05);
            }
            catch
            {
                // Sin duración todavía: se ignora, igual que legacy
            }
        };

        if (video_val.readyState >= 1)
        {
            mover_val();
        }
        else
        {
            video_val.addEventListener('loadedmetadata', mover_val, { once: true });
        }
    }

    // Reloj simulado del panel Running
    function reloj_running(encendido_val: boolean)
    {
        if (encendido_val && !intervalo_running)
        {
            intervalo_running = setInterval(() =>
            {
                segundos_km = segundos_km >= 311 ? 0 : segundos_km + 1;
                segundos_totales = segundos_totales + 1;
                pulso_val = Math.max(148, Math.min(164, pulso_val + Math.round(Math.random() * 4 - 2)));
                buscar<HTMLElement>('#run-clock').textContent = formato_reloj(segundos_totales);
                buscar<HTMLElement>('#run-split').textContent = formato_reloj(segundos_km);
                buscar<HTMLElement>('#run-dist').textContent = (4 + 1 + segundos_km / 312).toFixed(2);
                buscar<HTMLElement>('#run-bar').style.width = (segundos_km / 312 * 100) + '%';
                buscar<HTMLElement>('#run-hr').textContent = String(pulso_val);
            }, 1000);
        }
        else if (!encendido_val && intervalo_running)
        {
            clearInterval(intervalo_running);
            intervalo_running = 0;
        }
    }

    // El reloj de Running solo corre con su módulo visible
    function sincronizar_paneles()
    {
        reloj_running(hero_visible && cuerpo_doc.classList.contains('preload-complete') && actual === 'running');
    }

    // Reproduce el fondo del módulo y pausa los demás
    function reproducir_fondo(desde_inicio: boolean)
    {
        const video_val = fondo_visible(); // Fondo actual

        raiz.querySelectorAll<HTMLVideoElement>('video.background').forEach((fondo_item) =>
        {
            if (fondo_item !== video_val)
            {
                fondo_item.pause();
            }
        });

        // Congelado en el último cuadro o en bucle
        if ('holdLast' in video_val.dataset)
        {
            video_val.pause();
            ir_al_final(video_val);
        }
        else
        {
            if (desde_inicio)
            {
                try
                {
                    video_val.currentTime = 0;
                }
                catch
                {
                    // Aún sin datos
                }
            }

            video_val.play().catch(() => undefined);
        }

        sincronizar_paneles();
    }

    // Ajusta el título grande al ancho disponible
    function ajustar_titulo()
    {
        titulo_modulo.style.fontSize = '';

        const disponible_val = apilado() ? contenido_modulo.clientWidth : contenido_modulo.clientWidth - lado_modulo.getBoundingClientRect().width - 40; // Ancho libre
        const ancho_val = titulo_modulo.scrollWidth; // Ancho del texto

        if (ancho_val > disponible_val && disponible_val > 0)
        {
            const tamano_val = parseFloat(getComputedStyle(titulo_modulo).fontSize); // Tamaño actual

            titulo_modulo.style.fontSize = Math.floor(tamano_val * disponible_val / ancho_val * 0.98) + 'px';
        }
    }

    // Medio que se ve dentro del portal
    function medio_portal(): Medio
    {
        return estados[actual].portal.tipo === 'imagen' ? imagen_portal : video_portal;
    }

    // Espera a que el medio pueda dibujarse, como máximo 2.5 s
    function medio_cargado(elemento_val: Medio)
    {
        const listo_val = new Promise<void>((resolver_val) =>
        {
            if (elemento_val instanceof HTMLImageElement)
            {
                if (elemento_val.complete && elemento_val.naturalWidth)
                {
                    resolver_val();
                }
                else
                {
                    elemento_val.addEventListener('load', () => resolver_val(), { once: true });
                    elemento_val.addEventListener('error', () => resolver_val(), { once: true });
                }
            }
            else if (elemento_val.readyState >= 2)
            {
                resolver_val();
            }
            else
            {
                elemento_val.addEventListener('loadeddata', () => resolver_val(), { once: true });
                elemento_val.addEventListener('error', () => resolver_val(), { once: true });
            }
        }); // Medio listo

        return Promise.race([listo_val, esperar_ms(limite_medio_ms)]);
    }

    // Pinta el módulo actual: React actualiza textos y paneles, aquí se cambian fondos y portal
    function pintar()
    {
        const estado_val = estados[actual]; // Módulo actual
        const portal_val = estado_val.portal; // Medio del portal

        al_cambiar_modulo(actual);

        if (!primer_render)
        {
            reactivar_clase(lista_modulos, 'is-switching');
        }

        primer_render = false;
        raiz.querySelectorAll<HTMLElement>('.background').forEach((fondo_item) => fondo_item.classList.toggle('is-visible', fondo_item.id === estado_val.fondo));
        imagen_portal.alt = estado_val.terminal ? 'VIRTUS para HYROX' : `Vista previa de ${modulos_landing.find((modulo_val) => modulo_val.clave === estado_val.siguiente)?.nombre}`;

        // Imagen fija en el último módulo, video en los demás
        if (portal_val.tipo === 'imagen')
        {
            imagen_portal.hidden = false;
            video_portal.hidden = true;
            video_portal.pause();

            if (imagen_portal.getAttribute('src') !== portal_val.src)
            {
                imagen_portal.src = portal_val.src;
            }
        }
        else
        {
            const ruta_val = ruta_video_ventana(portal_val.nombre); // Video del siguiente módulo

            imagen_portal.hidden = true;
            video_portal.hidden = false;

            if (video_portal.getAttribute('src') !== ruta_val)
            {
                video_portal.src = ruta_val;
                video_portal.load();
            }
        }

        ajustar_titulo();
    }

    // Ajusta los canvas al tamaño de la ventana y su densidad
    function redimensionar_lienzos()
    {
        const densidad_val = Math.min(devicePixelRatio || 1, 2); // Densidad máxima 2
        const ancho_val = innerWidth; // Ancho de la ventana
        const alto_val = innerHeight; // Alto de la ventana

        // Aplica el tamaño a un canvas
        const ajustar_val = (lienzo_val: HTMLCanvasElement) =>
        {
            lienzo_val.width = ancho_val * densidad_val;
            lienzo_val.height = alto_val * densidad_val;
            lienzo_val.style.width = ancho_val + 'px';
            lienzo_val.style.height = alto_val + 'px';
            lienzo_val.getContext('2d')?.setTransform(densidad_val, 0, 0, densidad_val, 0, 0);
        };

        ajustar_val(lienzo_portal);

        if (!hay_congelado)
        {
            ajustar_val(lienzo_escena);
        }

        radio_portal = parseFloat(getComputedStyle(portal).borderTopLeftRadius) || 90;
        ajustar_titulo();
    }

    // Dibuja un medio cubriendo toda la ventana
    function dibujar_cubriendo(contexto_val: CanvasRenderingContext2D, medio_val: Medio | null)
    {
        if (!medio_val || !medio_listo(medio_val))
        {
            return;
        }

        const [ancho_medio, alto_medio] = tamano_medio(medio_val); // Tamaño natural

        if (!ancho_medio || !alto_medio)
        {
            return;
        }

        const escala_val = Math.max(innerWidth / ancho_medio, innerHeight / alto_medio); // Escala para cubrir
        const ancho_val = ancho_medio * escala_val; // Ancho dibujado
        const alto_val = alto_medio * escala_val; // Alto dibujado

        contexto_val.drawImage(medio_val, (innerWidth - ancho_val) / 2, (innerHeight - alto_val) / 2, ancho_val, alto_val);
    }

    // Degradado oscuro en la mitad inferior
    function dibujar_sombra(contexto_val: CanvasRenderingContext2D)
    {
        const degradado_val = contexto_val.createLinearGradient(0, innerHeight * 0.52, 0, innerHeight); // Sombra inferior

        degradado_val.addColorStop(0, 'rgba(18,18,18,0)');
        degradado_val.addColorStop(1, 'rgba(18,18,18,.92)');
        contexto_val.fillStyle = degradado_val;
        contexto_val.fillRect(0, innerHeight * 0.52, innerWidth, innerHeight * 0.48);
    }

    // Bucle de dibujo del portal en perspectiva
    function dibujar(ahora_val: number)
    {
        if (!activo)
        {
            return;
        }

        const delta_val = Math.min(40, ahora_val - ultimo_cuadro); // ms desde el cuadro anterior
        const ancho_val = innerWidth; // Ancho de la ventana
        const alto_val = innerHeight; // Alto de la ventana

        ultimo_cuadro = ahora_val;
        rot_x = rot_x + (objetivo_x - rot_x) * Math.min(1, delta_val * 0.009);
        rot_y = rot_y + (objetivo_y - rot_y) * Math.min(1, delta_val * 0.009);

        if (actual === 'tecnica' && hero_visible)
        {
            relleno_tecnica.style.width = ((ahora_val % 8000) / 80) + '%';
        }

        // Fuera de vista solo se limpia una vez
        if (!hero_visible && !ocupado)
        {
            if (!limpiado)
            {
                ctx_portal.clearRect(0, 0, ancho_val, alto_val);
                limpiado = true;
            }

            requestAnimationFrame(dibujar);

            return;
        }

        limpiado = false;
        ctx_portal.clearRect(0, 0, ancho_val, alto_val);

        // Cuadro congelado del viaje anterior que se desvanece
        if (hay_congelado)
        {
            ctx_portal.save();
            ctx_portal.globalAlpha = opacidad_congelado;
            ctx_portal.drawImage(lienzo_escena, 0, 0, ancho_val, alto_val);
            dibujar_sombra(ctx_portal);
            ctx_portal.restore();
        }

        const caja_val = portal.getBoundingClientRect(); // Posición del portal
        const centro_px = caja_val.left + caja_val.width / 2; // Centro X del portal
        const centro_py = caja_val.top + caja_val.height / 2; // Centro Y del portal
        const centro_x = centro_px + (ancho_val / 2 - centro_px) * expansion; // Centro X animado
        const centro_y = centro_py + (alto_val / 2 - centro_py) * expansion; // Centro Y animado
        const ancho_base = caja_val.width + (ancho_val - caja_val.width) * expansion; // Ancho animado
        const alto_base = caja_val.height + (alto_val - caja_val.height) * expansion; // Alto animado
        const escala_val = expansion ? 1 : escala_mascara; // Apertura
        const ancho_final = ancho_base * escala_val; // Ancho dibujado
        const alto_final = alto_base * escala_val; // Alto dibujado
        const radio_val = radio_portal * (1 - expansion) * escala_val; // Esquinas
        const giro_x = rot_x * (1 - expansion); // Giro X efectivo
        const giro_y = rot_y * (1 - expansion); // Giro Y efectivo

        // Recorta el contorno proyectado y dibuja el medio dentro
        if (ancho_final > 1 && alto_final > 1)
        {
            const puntos_val = puntos_redondeados(ancho_final, alto_final, radio_val).map(([x_val, y_val]) => proyectar(x_val, y_val, giro_x, giro_y, centro_x, centro_y)); // Contorno 3D

            ctx_portal.save();
            ctx_portal.globalAlpha = opacidad_lienzo;
            ctx_portal.beginPath();
            puntos_val.forEach(([x_val, y_val], indice_val) => (indice_val ? ctx_portal.lineTo(x_val, y_val) : ctx_portal.moveTo(x_val, y_val)));
            ctx_portal.closePath();
            ctx_portal.clip();
            ctx_portal.fillStyle = '#121212';
            ctx_portal.fillRect(0, 0, ancho_val, alto_val);
            dibujar_cubriendo(ctx_portal, transicion_activa ? medio_transicion : medio_portal());

            if (transicion_activa)
            {
                dibujar_sombra(ctx_portal);
            }

            ctx_portal.restore();
        }

        requestAnimationFrame(dibujar);
    }

    // Abre el portal (revealMask de legacy)
    function revelar_mascara()
    {
        reactivar_clase(experiencia, 'mask-revealing');
        escala_mascara = 0;

        return animar_valor((valor_val) =>
        {
            escala_mascara = valor_val;
        }, revelado_ms);
    }

    // Anima la entrada del contenido del módulo
    function revelar_contenido()
    {
        reactivar_clase(experiencia, 'content-revealing');
    }

    // Bloquea el scroll del documento durante el viaje
    function bloquear_scroll(bloquear_val: boolean)
    {
        documento_raiz.classList.toggle('is-locked', bloquear_val);
    }

    // Viaje al módulo indicado o al siguiente; el último lleva a HYROX (travel de legacy)
    async function viajar(destino_val?: ClaveModulo)
    {
        if (ocupado)
        {
            return;
        }

        const estado_val = estados[actual]; // Módulo de salida
        let destino_final = destino_val; // Módulo de llegada

        // Sin destino: el siguiente, o HYROX si es el último
        if (!destino_final)
        {
            if (estado_val.terminal)
            {
                al_terminal();

                return;
            }

            destino_final = estado_val.siguiente ?? undefined;
        }

        if (!destino_final || destino_final === actual)
        {
            return;
        }

        ocupado = true;
        objetivo_x = 0;
        objetivo_y = 0;
        bloquear_scroll(true);

        try
        {
            const entrada_val = estados[destino_final].entrada; // Video de entrada del destino

            experiencia.classList.add('is-loading');
            video_transicion.src = ruta_video_ventana(entrada_val.nombre);
            video_transicion.load();
            medio_transicion = video_transicion;
            await Promise.race([una_vez(video_transicion, 'canplaythrough'), una_vez(video_transicion, 'error'), esperar_ms(1600)]);

            if (!activo)
            {
                return;
            }

            experiencia.classList.remove('is-loading', 'content-revealing', 'mask-revealing');
            experiencia.classList.add('is-transitioning');
            opacidad_lienzo = 1;
            video_transicion.currentTime = 0;
            video_transicion.playbackRate = 1.3;
            transicion_activa = true;

            const detener_en = entrada_val.fin || 0; // Segundo donde se pausa
            const terminado_val = detener_en
                ? new Promise<void>((resolver_val) =>
                {
                    let listo_val = false; // Ya se detuvo

                    // Revisa el tiempo en cada cuadro
                    const revisar_val = () =>
                    {
                        if (listo_val)
                        {
                            return;
                        }

                        if (video_transicion.currentTime >= detener_en || video_transicion.ended || !activo)
                        {
                            listo_val = true;
                            video_transicion.pause();
                            video_transicion.removeEventListener('timeupdate', revisar_val);
                            resolver_val();
                        }
                        else
                        {
                            requestAnimationFrame(revisar_val);
                        }
                    };

                    video_transicion.addEventListener('timeupdate', revisar_val);
                    requestAnimationFrame(revisar_val);
                })
                : una_vez(video_transicion, 'ended'); // Fin del video de entrada

            await Promise.race([video_transicion.play().catch(() => undefined), esperar_ms(1500)]);
            await animar_valor((valor_val) =>
            {
                expansion = valor_val;
            }, expansion_ms);
            await Promise.race([terminado_val, esperar_ms(((detener_en || video_transicion.duration || 6) / 1.3) * 1000 + 1500)]);

            if (!activo)
            {
                return;
            }

            // Congela el último cuadro y cambia de módulo
            ctx_escena.clearRect(0, 0, innerWidth, innerHeight);
            dibujar_cubriendo(ctx_escena, medio_transicion);
            hay_congelado = true;
            opacidad_congelado = 1;
            actual = destino_final;
            experiencia.classList.add('is-committing');
            pintar();
            await dos_cuadros();
            transicion_activa = false;
            expansion = 0;
            escala_mascara = 0;
            opacidad_lienzo = 1;
            reproducir_fondo(true);
            experiencia.classList.remove('is-transitioning', 'is-committing');
            animar_valor((valor_val) =>
            {
                opacidad_congelado = 1 - valor_val;
            }, 600).then(() =>
            {
                hay_congelado = false;
                opacidad_congelado = 1;
                ctx_escena.clearRect(0, 0, innerWidth, innerHeight);
            });

            const mascara_val = revelar_mascara(); // Apertura en curso

            esperar_ms(100, revelar_contenido);
            await mascara_val;
            await esperar_ms(450);
            video_transicion.removeAttribute('src');
            video_transicion.load();
        }
        catch
        {
            // Si algo falla, se muestra el módulo sin animación
            transicion_activa = false;
            expansion = 0;
            escala_mascara = 1;
            opacidad_lienzo = 1;
            hay_congelado = false;
            experiencia.classList.remove('is-loading', 'is-transitioning', 'is-committing');
            pintar();
            reproducir_fondo(false);
            revelar_contenido();
            reactivar_clase(experiencia, 'mask-revealing');
        }
        finally
        {
            ocupado = false;
            bloquear_scroll(false);
        }
    }

    // Apertura del portal y del contenido tras el preloader (startExperience de legacy)
    async function iniciar_experiencia()
    {
        await medio_cargado(medio_portal());
        await revelar_mascara();

        if (!activo)
        {
            return;
        }

        cuerpo_doc.classList.add('intro-ready');
        esperar_ms(reducido ? 0 : 850, revelar_contenido);
    }

    // Contador 0–100 sincronizado con el video del preloader (runPreloader de legacy)
    function correr_preloader()
    {
        const video_val = buscar<HTMLVideoElement>('#preloader-video'); // Video del preloader
        const valor_val = buscar<HTMLElement>('#preloader-value'); // Número
        const contador_val = buscar<HTMLElement>('#preloader-count'); // Barra con rol progressbar
        const preloader_val = buscar<HTMLElement>('#preloader'); // Capa del preloader
        const logo_val = buscar<HTMLElement>('#floating-logo'); // Logo que se acopla
        let terminado_val = false; // Ya terminó
        let cuadro_val = 0; // Id del requestAnimationFrame

        // Avance por cuadro según currentTime / duration
        const avanzar_val = () =>
        {
            if (!activo)
            {
                return;
            }

            if (video_val.duration)
            {
                const porcentaje_val = Math.min(100, Math.round(video_val.currentTime / video_val.duration * 100)); // Avance

                valor_val.textContent = String(porcentaje_val);
                contador_val.setAttribute('aria-valuenow', String(porcentaje_val));
            }

            cuadro_val = requestAnimationFrame(avanzar_val);
        };

        // Cierre del preloader y acople del logo
        const terminar_val = () =>
        {
            if (terminado_val || !activo)
            {
                return;
            }

            terminado_val = true;
            cancelAnimationFrame(cuadro_val);
            valor_val.textContent = '100';
            contador_val.setAttribute('aria-valuenow', '100');
            contador_val.classList.add('is-leaving');
            logo_val.classList.add('is-docked');
            cuerpo_doc.classList.add('preload-complete');
            documento_raiz.classList.add('ready');

            if (hero_visible)
            {
                reproducir_fondo(true);
            }

            preloader_val.classList.add('is-fading');
            esperar_ms(650, () => preloader_val.classList.add('is-gone'));
            iniciar_experiencia();
            esperar_ms(750, () => contador_val.hidden = true); // Se oculta, no se borra: Activity puede volver a mostrar la landing
            esperar_ms(reducido ? 0 : 2000, () =>
            {
                logo_val.classList.add('is-settled');
                cuerpo_doc.classList.add('logo-docked');
            });
        };

        // Activity volvió a mostrar la landing: el preloader ya terminó, solo se restauran sus clases
        if (preloader_val.classList.contains('is-gone'))
        {
            terminar_val();

            return;
        }

        // Reproduce acelerado para durar unos 3 s
        const empezar_val = () =>
        {
            video_val.playbackRate = Math.min(16, Math.max(0.25, video_val.duration / 3));
            video_val.play().then(() =>
            {
                cuadro_val = requestAnimationFrame(avanzar_val);
            }).catch(terminar_val);
        };

        if (video_val.readyState >= 1)
        {
            empezar_val();
        }
        else
        {
            video_val.addEventListener('loadedmetadata', empezar_val, { once: true });
        }

        video_val.addEventListener('ended', terminar_val, { once: true });
        video_val.addEventListener('error', terminar_val, { once: true });
        esperar_ms(9000, terminar_val);
        limpiezas.push(() => cancelAnimationFrame(cuadro_val));
    }

    // Registra un listener y su limpieza
    function escuchar(objetivo_val: EventTarget, evento_val: string, manejador_val: EventListener, opciones_val?: AddEventListenerOptions)
    {
        objetivo_val.addEventListener(evento_val, manejador_val, opciones_val);
        limpiezas.push(() => objetivo_val.removeEventListener(evento_val, manejador_val, opciones_val));
    }

    // Cursor y rotación del portal con el puntero
    let puntero_x = -100; // Posición real X
    let puntero_y = -100; // Posición real Y
    let cursor_x = -100; // Posición suavizada X
    let cursor_y = -100; // Posición suavizada Y
    let cursor_visible = false; // Cursor mostrado

    escuchar(window, 'pointermove', ((evento_val: PointerEvent) =>
    {
        puntero_x = evento_val.clientX;
        puntero_y = evento_val.clientY;

        if (evento_val.pointerType === 'mouse' && !cursor_visible)
        {
            cursor_visible = true;
            cursor_propio.classList.add('is-visible');
            cursor_x = puntero_x;
            cursor_y = puntero_y;
        }

        if (evento_val.pointerType === 'touch' || ocupado || reducido || !hero_visible)
        {
            return;
        }

        objetivo_y = (evento_val.clientX / innerWidth - 0.5) * 37.4;
        objetivo_x = (evento_val.clientY / innerHeight - 0.5) * -33;
    }) as EventListener, { passive: true });
    escuchar(document, 'mouseleave', () =>
    {
        cursor_visible = false;
        cursor_propio.classList.remove('is-visible');
        objetivo_x = 0;
        objetivo_y = 0;
    });
    escuchar(documento_raiz, 'pointerleave', () =>
    {
        objetivo_x = 0;
        objetivo_y = 0;
    });
    escuchar(portal, 'pointerenter', () => cursor_propio.classList.add('is-enter'));
    escuchar(portal, 'pointerleave', () => cursor_propio.classList.remove('is-enter'));

    // Cursor que sigue al puntero con retraso
    function bucle_cursor()
    {
        if (!activo)
        {
            return;
        }

        cursor_x = cursor_x + (puntero_x - cursor_x) * 0.2;
        cursor_y = cursor_y + (puntero_y - cursor_y) * 0.2;
        cursor_propio.style.transform = `translate3d(${cursor_x}px,${cursor_y}px,0)`;
        requestAnimationFrame(bucle_cursor);
    }

    // Scroll suave a una sección (descuenta el encabezado)
    function ir_a_seccion(id_val: string)
    {
        if (ocupado || !cuerpo_doc.classList.contains('preload-complete'))
        {
            return;
        }

        const seccion_val = document.getElementById(id_val); // Sección destino
        const arriba_val = id_val === 'inicio' || !seccion_val ? 0 : seccion_val.getBoundingClientRect().top + scrollY - (cabecera.offsetHeight - 8); // Posición

        window.scrollTo({ top: Math.max(0, arriba_val), behavior: reducido ? 'auto' : 'smooth' });
    }

    escuchar(raiz, 'click', ((evento_val: MouseEvent) =>
    {
        const enlace_val = (evento_val.target as HTMLElement).closest('a[href^="#"]'); // Enlace interno

        if (!enlace_val)
        {
            return;
        }

        evento_val.preventDefault();
        ir_a_seccion(enlace_val.getAttribute('href')?.slice(1) || 'inicio');
    }) as EventListener);

    // Encabezado sólido al salir del hero
    function al_desplazar()
    {
        cabecera.classList.toggle('is-scrolled', scrollY > experiencia.offsetHeight - cabecera.offsetHeight);
    }

    escuchar(window, 'scroll', al_desplazar, { passive: true });

    // Visibilidad del hero: pausa medios y dibujo fuera de vista
    const observador_hero = new IntersectionObserver(([entrada_val]) =>
    {
        const visible_val = entrada_val.intersectionRatio >= 0.1 || entrada_val.intersectionRect.height >= innerHeight * 0.1; // Al menos 10 % visible

        if (visible_val === hero_visible)
        {
            return;
        }

        hero_visible = visible_val;
        lienzo_portal.style.opacity = visible_val ? '' : '0';

        if (!visible_val)
        {
            objetivo_x = 0;
            objetivo_y = 0;
        }

        if (!cuerpo_doc.classList.contains('preload-complete'))
        {
            return;
        }

        if (visible_val)
        {
            reproducir_fondo(false);
        }
        else
        {
            fondo_visible().pause();
            sincronizar_paneles();
        }
    }, { threshold: [0, 0.05, 0.1, 0.15, 0.3, 0.5, 1] });

    observador_hero.observe(experiencia);
    limpiezas.push(() => observador_hero.disconnect());

    // Aparición de bloques al hacer scroll
    const observador_revelar = new IntersectionObserver((entradas_val) => entradas_val.forEach((entrada_val) =>
    {
        if (entrada_val.isIntersecting)
        {
            entrada_val.target.classList.add('is-in');
            observador_revelar.unobserve(entrada_val.target);
        }
    }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

    limpiezas.push(() => observador_revelar.disconnect());

    // Efectos de scroll: barra de progreso, entradas laterales, escalonado y parallax
    const barra_progreso = document.createElement('div'); // Barra de progreso superior

    barra_progreso.className = 'scroll-progress';
    barra_progreso.setAttribute('aria-hidden', 'true');
    raiz.appendChild(barra_progreso);
    limpiezas.push(() => barra_progreso.remove());
    raiz.querySelectorAll('.split > *:first-child, .coach-copy, .how-grid > div:first-child').forEach((elemento_val) => elemento_val.classList.add('reveal', 'from-left'));
    raiz.querySelectorAll('.split > *:last-child, .tray, .how-grid .phone-item').forEach((elemento_val) => elemento_val.classList.add('reveal', 'from-right'));
    raiz.querySelectorAll<HTMLElement>('.stats, .steps, .tray .clips').forEach((grupo_val) =>
    {
        grupo_val.classList.add('is-stagger');
        [...grupo_val.children].forEach((hijo_val, indice_val) => (hijo_val as HTMLElement).style.setProperty('--i', String(indice_val)));
    });
    raiz.querySelectorAll<HTMLElement>('.faq details').forEach((detalle_val, indice_val) =>
    {
        detalle_val.classList.add('reveal');
        detalle_val.style.transitionDelay = (indice_val * 0.08) + 's';
    });
    raiz.querySelectorAll('.section .sec-head, .closing .reveal, .coach-copy .h2').forEach((elemento_val) => elemento_val.classList.add('reveal'));
    raiz.querySelectorAll('.reveal:not(.is-in)').forEach((elemento_val) => observador_revelar.observe(elemento_val));

    const elementos_parallax: [HTMLElement, number][] = []; // Elemento y factor
    const consulta_reducido = matchMedia('(prefers-reduced-motion: reduce)'); // Movimiento reducido en vivo
    let cuadro_pendiente = false; // Ya hay un cuadro de scroll en cola

    ([['.browser', -0.05], ['.tray .clips', 0.04], ['.stat-num', 0.03]] as const).forEach(([selector_val, factor_val]) => raiz.querySelectorAll<HTMLElement>(selector_val).forEach((elemento_val) =>
    {
        elemento_val.setAttribute('data-par', '');
        elementos_parallax.push([elemento_val, factor_val]);
    }));

    // Actualiza la barra de progreso y el parallax
    function cuadro_scroll()
    {
        cuadro_pendiente = false;

        const maximo_val = document.documentElement.scrollHeight - innerHeight; // Scroll máximo
        const progreso_val = maximo_val > 0 ? Math.min(1, Math.max(0, scrollY / maximo_val)) : 0; // Avance 0–1

        barra_progreso.style.transform = `scaleX(${progreso_val})`;
        barra_progreso.classList.toggle('on', scrollY > experiencia.offsetHeight * 0.6);

        if (consulta_reducido.matches)
        {
            return;
        }

        // Desplaza cada elemento visible según su distancia al centro
        for (const [elemento_val, factor_val] of elementos_parallax)
        {
            const caja_val = elemento_val.getBoundingClientRect(); // Posición

            if (caja_val.bottom < -200 || caja_val.top > innerHeight + 200)
            {
                continue;
            }

            elemento_val.style.transform = `translateY(${((caja_val.top + caja_val.height / 2 - innerHeight / 2) * factor_val).toFixed(1)}px)`;
        }
    }

    escuchar(window, 'scroll', () =>
    {
        if (!cuadro_pendiente)
        {
            cuadro_pendiente = true;
            requestAnimationFrame(cuadro_scroll);
        }
    }, { passive: true });
    escuchar(window, 'resize', cuadro_scroll);
    cuadro_scroll();

    // Arranque: fondos pausados en su posición, canvas a tamaño y bucles
    raiz.querySelectorAll<HTMLVideoElement>('video.background').forEach((video_val) =>
    {
        video_val.pause();

        if ('holdLast' in video_val.dataset)
        {
            ir_al_final(video_val);
        }
    });
    escuchar(window, 'resize', redimensionar_lienzos);
    redimensionar_lienzos();
    pintar();
    al_desplazar();
    document.fonts?.ready.then(() => activo && ajustar_titulo());
    requestAnimationFrame(dibujar);
    requestAnimationFrame(bucle_cursor);
    correr_preloader();

    return {
        viajar: (destino_val?: ClaveModulo) =>
        {
            viajar(destino_val);
        },
        limpiar: () =>
        {
            activo = false;
            temporizadores.forEach((temporizador_val) => clearTimeout(temporizador_val));
            temporizadores.clear();
            limpiezas.forEach((limpieza_val) => limpieza_val());
            reloj_running(false);
            cuerpo_doc.classList.remove('preload-complete', 'intro-ready', 'logo-docked');
            documento_raiz.classList.remove('ready', 'is-locked');
        },
    };
}
