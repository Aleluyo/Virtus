'use client';

// IMPORTACIONES
import { useState } from 'react'; // Estado del trazo de la palomita
import clsx from 'clsx'; // Composición de clases condicionales

// TIPOS
interface PropsCasillaSerie
{
    etiqueta_aria: string;
    deshabilitada?: boolean;
    al_marcar: () => void;
}

// COMPONENTE PRINCIPAL
// Botón redondo de 72 px que marca una serie y redibuja la palomita (.set-check de legacy)
export default function CasillaSerie({ etiqueta_aria, deshabilitada, al_marcar }: PropsCasillaSerie)
{
    const [dibujando_val, set_dibujando_val] = useState(false); // true: la palomita se borra para volver a trazarse

    // Reinicia el trazo y avisa que la serie se marcó
    function manejar_clic()
    {
        set_dibujando_val(true);
        requestAnimationFrame(() => requestAnimationFrame(() => set_dibujando_val(false)));
        al_marcar();
    }

    return (
        <button type="button" className={clsx('set-check', dibujando_val && 'is-drawing')} aria-label={etiqueta_aria} disabled={deshabilitada} onClick={manejar_clic}>
            <svg viewBox="0 0 32 32" aria-hidden="true">
                <path d="M7 16.5l6 6L25 10" />
            </svg>
        </button>
    );
}
