'use client';

// IMPORTACIONES
import { useEffect } from 'react'; // Ciclo de vida de los listeners

// FUNCIONES
// Registra la navegación sobre la raíz y devuelve su limpieza
function iniciar_navegacion(raiz: HTMLElement)
{
    const experiencia = raiz.querySelector('.experience') as HTMLElement; // Hero
    const cabecera = raiz.querySelector('#header') as HTMLElement; // Encabezado

    // Scroll suave a una sección (descuenta el encabezado); no hace nada durante el preloader ni durante un viaje
    function ir_a_seccion(id_val: string)
    {
        if (document.documentElement.classList.contains('is-locked') || !document.body.classList.contains('preload-complete'))
        {
            return;
        }

        const seccion_val = document.getElementById(id_val); // Sección destino
        const arriba_val = id_val === 'inicio' || !seccion_val ? 0 : seccion_val.getBoundingClientRect().top + scrollY - (cabecera.offsetHeight - 8); // Posición

        window.scrollTo({ top: Math.max(0, arriba_val), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }

    // Clic en un enlace interno (#seccion)
    function al_hacer_clic(evento_val: MouseEvent)
    {
        const enlace_val = (evento_val.target as HTMLElement).closest('a[href^="#"]'); // Enlace interno

        if (!enlace_val)
        {
            return;
        }

        evento_val.preventDefault();
        ir_a_seccion(enlace_val.getAttribute('href')?.slice(1) || 'inicio');
    }

    // Encabezado sólido al salir del hero
    function al_desplazar()
    {
        cabecera.classList.toggle('is-scrolled', scrollY > experiencia.offsetHeight - cabecera.offsetHeight);
    }

    raiz.addEventListener('click', al_hacer_clic);
    window.addEventListener('scroll', al_desplazar, { passive: true });
    al_desplazar();

    return () =>
    {
        raiz.removeEventListener('click', al_hacer_clic);
        window.removeEventListener('scroll', al_desplazar);
    };
}

// COMPONENTE PRINCIPAL
// Navegación de la landing: enlaces internos con scroll suave y encabezado sólido fuera del hero
export function useNavegacionLanding(ref_raiz: React.RefObject<HTMLElement | null>)
{
    useEffect(() =>
    {
        if (!ref_raiz.current)
        {
            return;
        }

        return iniciar_navegacion(ref_raiz.current);
    }, [ref_raiz]);
}
