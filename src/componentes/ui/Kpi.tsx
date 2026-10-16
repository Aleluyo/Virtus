// IMPORTACIONES
import clsx from 'clsx'; // Composición de clases condicionales

// TIPOS
interface PropsKpi
{
    etiqueta: React.ReactNode;
    valor: React.ReactNode;
    unidad?: string;
    nota?: React.ReactNode;
    nota_destacada?: boolean;
    style?: React.CSSProperties;
}

interface PropsRejillaKpi
{
    columnas?: 3 | 4;
    className?: string;
    style?: React.CSSProperties;
    children: React.ReactNode;
}

// FUNCIONES
// Rejilla de indicadores de 3 o 4 columnas
export function RejillaKpi({ columnas = 4, className, style, children }: PropsRejillaKpi)
{
    return <div className={clsx('stats', columnas === 3 && 'three', className)} style={style}>{children}</div>;
}

// COMPONENTE PRINCIPAL
export default function Kpi({ etiqueta, valor, unidad, nota, nota_destacada, style }: PropsKpi)
{
    return (
        <div className="stat" style={style}>
            <span>{etiqueta}</span>
            <b>
                {valor}
                {unidad ? <small>{unidad}</small> : null}
            </b>
            {nota ? <em className={clsx(nota_destacada && 'up')}>{nota}</em> : null}
        </div>
    );
}
