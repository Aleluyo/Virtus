'use client';

// IMPORTACIONES
import { useEffect, useState } from 'react'; // Estado armado y temporizador
import clsx from 'clsx'; // Composición de clases condicionales

// TIPOS
interface PropsBotonConfirmar extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'>
{
    al_confirmar: () => void;
}

// COMPONENTE PRINCIPAL
// Botón de borrar en dos pasos: el primer clic lo arma ("Confirmar") por 3.5 s y el segundo ejecuta (arm() de legacy)
export default function BotonConfirmar({ al_confirmar, className, children, ...resto }: PropsBotonConfirmar)
{
    const [armado_val, set_armado_val] = useState(false); // true tras el primer clic

    // Desarmar solo después de 3.5 s
    useEffect(() =>
    {
        if (!armado_val)
        {
            return;
        }

        const temporizador_val = setTimeout(() => set_armado_val(false), 3500);

        return () => clearTimeout(temporizador_val);
    }, [armado_val]);

    // Primer clic arma, segundo confirma
    function manejar_clic()
    {
        if (armado_val)
        {
            al_confirmar();

            return;
        }

        set_armado_val(true);
    }

    return (
        <button
            type="button"
            {...resto}
            className={clsx(className, armado_val && 'armed')}
            aria-label={armado_val ? 'Confirmar eliminación' : resto['aria-label']}
            onClick={manejar_clic}
        >
            {armado_val ? 'Confirmar' : children}
        </button>
    );
}
