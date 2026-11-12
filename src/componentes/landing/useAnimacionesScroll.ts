'use client';

// IMPORTACIONES
import { useEffect } from 'react'; // Ciclo de vida de los efectos de scroll

// FUNCIONES
// Prepara los efectos de scroll sobre la raíz y devuelve su limpieza
function iniciar_animaciones_scroll(raiz: HTMLElement)
{
    const experiencia = raiz.querySelector('.experience') as HTMLElement; // Hero

    // Aparición de bloques al hacer scroll
    const observador_revelar = new IntersectionObserver((entradas_val) => entradas_val.forEach((entrada_val) =>
    {
        if (entrada_val.isIntersecting)
        {
            entrada_val.target.classList.add('is-in');
            observador_revelar.unobserve(entrada_val.target);
        }
    }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

    // Efectos de scroll: barra de progreso, entradas laterales, escalonado y parallax
    const barra_progreso = document.createElement('div'); // Barra de progreso superior

    barra_progreso.className = 'scroll-progress';
    barra_progreso.setAttribute('aria-hidden', 'true');
    raiz.appendChild(barra_progreso);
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
    let cuadro_val = 0; // Id del cuadro en cola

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

    // Un solo cuadro en cola por ráfaga de scroll
    function al_desplazar()
    {
        if (!cuadro_pendiente)
        {
            cuadro_pendiente = true;
            cuadro_val = requestAnimationFrame(cuadro_scroll);
        }
    }

    window.addEventListener('scroll', al_desplazar, { passive: true });
    window.addEventListener('resize', cuadro_scroll);
    cuadro_scroll();

    // Limpieza: observador, listeners, cuadro en cola y barra
    return () =>
    {
        observador_revelar.disconnect();
        window.removeEventListener('scroll', al_desplazar);
        window.removeEventListener('resize', cuadro_scroll);
        cancelAnimationFrame(cuadro_val);
        barra_progreso.remove();
    };
}

// COMPONENTE PRINCIPAL
// Animaciones de scroll de la landing: aparición de bloques, barra de progreso, escalonado y parallax.
// El parallax se omite con prefers-reduced-motion; el CSS ya anula las transiciones de aparición.
export function useAnimacionesScroll(ref_raiz: React.RefObject<HTMLElement | null>)
{
    useEffect(() =>
    {
        if (!ref_raiz.current)
        {
            return;
        }

        return iniciar_animaciones_scroll(ref_raiz.current);
    }, [ref_raiz]);
}
