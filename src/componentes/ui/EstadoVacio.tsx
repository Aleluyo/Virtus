// TIPOS
interface PropsEstadoVacio
{
    style?: React.CSSProperties;
    children: React.ReactNode;
}

// COMPONENTE PRINCIPAL
// Mensaje cuando una lista no tiene elementos (.empty de legacy)
export default function EstadoVacio({ style, children }: PropsEstadoVacio)
{
    return <p className="empty" style={style}>{children}</p>;
}
