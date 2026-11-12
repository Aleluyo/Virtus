'use client';

// IMPORTACIONES
import { useEffect } from 'react'; // Ciclo de vida de los listeners

// FUNCIONES
// Registra el cursor propio sobre la raíz y devuelve su limpieza
function iniciar_cursor(raiz: HTMLElement)
{
    const cursor_propio = raiz.querySelector('.custom-cursor') as HTMLElement; // Cursor personalizado
    const portal = raiz.querySelector('#portal') as HTMLElement; // Botón del portal
    let puntero_x = -100; // Posición real X
    let puntero_y = -100; // Posición real Y
    let cursor_x = -100; // Posición suavizada X
    let cursor_y = -100; // Posición suavizada Y
    let cursor_visible = false; // Cursor mostrado
    let cuadro_val = 0; // Id del cuadro en cola

    // Cursor que sigue al puntero con retraso; solo corre mientras se ve
    function bucle_cursor()
    {
        cursor_x = cursor_x + (puntero_x - cursor_x) * 0.2;
        cursor_y = cursor_y + (puntero_y - cursor_y) * 0.2;
        cursor_propio.style.transform = `translate3d(${cursor_x}px,${cursor_y}px,0)`;
        cuadro_val = requestAnimationFrame(bucle_cursor);
    }

    // El primer movimiento de ratón muestra el cursor y arranca el bucle
    function al_mover(evento_val: PointerEvent)
    {
        puntero_x = evento_val.clientX;
        puntero_y = evento_val.clientY;

        if (evento_val.pointerType === 'mouse' && !cursor_visible)
        {
            cursor_visible = true;
            cursor_propio.classList.add('is-visible');
            cursor_x = puntero_x;
            cursor_y = puntero_y;
            cuadro_val = requestAnimationFrame(bucle_cursor);
        }
    }

    // El ratón salió de la ventana: se oculta y el bucle se detiene
    function al_salir()
    {
        cursor_visible = false;
        cursor_propio.classList.remove('is-visible');
        cancelAnimationFrame(cuadro_val);
    }

    // Etiqueta del cursor sobre el portal
    function al_entrar_portal()
    {
        cursor_propio.classList.add('is-enter');
    }

    function al_salir_portal()
    {
        cursor_propio.classList.remove('is-enter');
    }

    window.addEventListener('pointermove', al_mover, { passive: true });
    document.addEventListener('mouseleave', al_salir);
    portal.addEventListener('pointerenter', al_entrar_portal);
    portal.addEventListener('pointerleave', al_salir_portal);

    return () =>
    {
        window.removeEventListener('pointermove', al_mover);
        document.removeEventListener('mouseleave', al_salir);
        portal.removeEventListener('pointerenter', al_entrar_portal);
        portal.removeEventListener('pointerleave', al_salir_portal);
        cancelAnimationFrame(cuadro_val);
    };
}

// COMPONENTE PRINCIPAL
// Cursor propio de la landing: sigue al ratón con retraso y muestra su etiqueta sobre el portal
export function useCursorLanding(ref_raiz: React.RefObject<HTMLElement | null>)
{
    useEffect(() =>
    {
        if (!ref_raiz.current)
        {
            return;
        }

        return iniciar_cursor(ref_raiz.current);
    }, [ref_raiz]);
}
