'use client';

// TIPOS
interface PropsDeslizador
{
    nombre: string;
    etiqueta: string;
    valor: number;
    maximo?: number;
    al_cambiar: (valor_nuevo: number) => void;
}

// COMPONENTE PRINCIPAL
// Rango de 0 a máximo con relleno lima hasta el valor (.range con --v de legacy)
export default function Deslizador({ nombre, etiqueta, valor, maximo = 10, al_cambiar }: PropsDeslizador)
{
    return (
        <input
            className="range"
            type="range"
            name={nombre}
            min={0}
            max={maximo}
            value={valor}
            aria-label={etiqueta}
            style={{ '--v': `${valor / maximo * 100}%` } as React.CSSProperties}
            onChange={(evento) => al_cambiar(Number(evento.target.value))}
        />
    );
}
