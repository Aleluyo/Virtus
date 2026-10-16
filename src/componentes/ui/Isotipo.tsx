// TIPOS
interface PropsIsotipo
{
    ancho?: number;
    alto?: number;
    color?: string;
}

// COMPONENTE PRINCIPAL
// Isotipo de VIRTUS en SVG en línea, igual que en legacy (decorativo)
export default function Isotipo({ ancho, alto, color = 'var(--color-acento)' }: PropsIsotipo)
{
    return (
        <svg viewBox="436 328 642 600" width={ancho} height={alto} aria-hidden="true">
            <g fill={color}>
                <path d="M440 376H655L800 518L690 627Z" />
                <path d="M452 636L568 524L594 548V766Z" />
                <path d="M1074 332V635L762 924L622 790Z" />
            </g>
        </svg>
    );
}
