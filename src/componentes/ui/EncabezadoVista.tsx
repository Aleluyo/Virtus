// TIPOS
interface PropsEncabezadoVista
{
    antetitulo: React.ReactNode;
    titulo: React.ReactNode;
    entradilla?: React.ReactNode;
    derecha?: React.ReactNode;
}

// COMPONENTE PRINCIPAL
// Antetítulo, título y entradilla de cada vista (head() de legacy)
export default function EncabezadoVista({ antetitulo, titulo, entradilla, derecha }: PropsEncabezadoVista)
{
    return (
        <div className="view-head">
            <div>
                <p className="eyebrow">{antetitulo}</p>
                <h1 className="h1">{titulo}</h1>
                {entradilla ? <p className="lead">{entradilla}</p> : null}
            </div>
            {derecha}
        </div>
    );
}
