// IMPORTACIONES
import clsx from 'clsx'; // Composición de clases condicionales

// TIPOS
interface PestanaOpcion
{
    valor: string;
    texto: string;
    id?: string;
    controla?: string;
}

interface PropsPestanas
{
    opciones: PestanaOpcion[];
    valor: string;
    etiqueta_aria: string;
    al_cambiar: (valor_nuevo: string) => void;
}

// COMPONENTE PRINCIPAL
// Pestañas de dos opciones (.tabs de legacy, acceso a la cuenta)
export default function Pestanas({ opciones, valor, etiqueta_aria, al_cambiar }: PropsPestanas)
{
    return (
        <div className="tabs" role="tablist" aria-label={etiqueta_aria}>
            {opciones.map((opcion) => (
                <button
                    key={opcion.valor}
                    type="button"
                    role="tab"
                    id={opcion.id}
                    aria-controls={opcion.controla}
                    aria-selected={valor === opcion.valor}
                    className={clsx(valor === opcion.valor && 'on')}
                    onClick={() => al_cambiar(opcion.valor)}
                >
                    {opcion.texto}
                </button>
            ))}
        </div>
    );
}
