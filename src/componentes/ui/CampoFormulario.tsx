// TIPOS
interface PropsCampoFormulario
{
    etiqueta: React.ReactNode;
    style?: React.CSSProperties;
    className?: string;
    children: React.ReactNode;
}

interface PropsConUnidad
{
    unidad: string;
    children: React.ReactNode;
}

interface PropsSelector extends React.SelectHTMLAttributes<HTMLSelectElement>
{
    children: React.ReactNode;
}

// FUNCIONES
// Input con la unidad a la derecha (.input-unit de legacy)
export function ConUnidad({ unidad, children }: PropsConUnidad)
{
    return (
        <span className="input-unit">
            {children}
            <em>{unidad}</em>
        </span>
    );
}

// Select con la flecha de la marca (.select-wrap de legacy)
export function Selector({ children, className, ...resto }: PropsSelector)
{
    return (
        <span className="select-wrap">
            <select className={className ?? 'input'} {...resto}>{children}</select>
        </span>
    );
}

// COMPONENTE PRINCIPAL
// Campo con su etiqueta visible (.field de legacy); el label envuelve al control para asociarlos
export default function CampoFormulario({ etiqueta, style, className, children }: PropsCampoFormulario)
{
    return (
        <label className={className ? `field ${className}` : 'field'} style={style}>
            <span>{etiqueta}</span>
            {children}
        </label>
    );
}
