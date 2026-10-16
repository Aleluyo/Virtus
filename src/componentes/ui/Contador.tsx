'use client';

// TIPOS
interface PropsContador
{
    etiqueta: string;
    valor: number;
    paso: number;
    minimo: number;
    maximo: number;
    texto_bajar: string;
    texto_subir: string;
    al_cambiar: (valor_nuevo: number) => void;
}

// COMPONENTE PRINCIPAL
// Ajuste con botones − y + dentro de un rango; en los límites no cambia (.stepper de legacy)
export default function Contador({ etiqueta, valor, paso, minimo, maximo, texto_bajar, texto_subir, al_cambiar }: PropsContador)
{
    // Suma el paso respetando los límites
    function cambiar(direccion_val: number)
    {
        al_cambiar(Math.min(maximo, Math.max(minimo, valor + paso * direccion_val)));
    }

    return (
        <div className="stepper">
            <span className="stepper-label">{etiqueta}</span>
            <div className="stepper-ctl">
                <button type="button" aria-label={texto_bajar} onClick={() => cambiar(-1)}>−</button>
                <span className="stepper-val tnum" aria-live="polite">{valor}</span>
                <button type="button" aria-label={texto_subir} onClick={() => cambiar(1)}>+</button>
            </div>
        </div>
    );
}
