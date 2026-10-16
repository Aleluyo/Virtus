'use client';

// IMPORTACIONES
import { useState } from 'react'; // Contador para reiniciar la animación

// COMPONENTE PRINCIPAL
export default function AnimacionEntrada()
{
    const [vuelta_val, set_vuelta_val] = useState(0); // Cambia la key para volver a montar el título

    // Repetir la animación de entrada
    function manejar_repetir()
    {
        set_vuelta_val(vuelta_val + 1);
    }

    return (
        <div className="flex items-center gap-6">
            <p key={vuelta_val} className="animate-reveal-down font-titulo text-4xl font-bold ancho-125">
                Entrena sin fricción.
            </p>
            <button
                type="button"
                onClick={manejar_repetir}
                className="rounded-pildora border border-borde px-5 py-2 text-sm font-semibold transition-colors hover:border-acento"
            >
                Repetir animación
            </button>
        </div>
    );
}
