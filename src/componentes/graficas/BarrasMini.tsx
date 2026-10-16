// IMPORTACIONES
import { formatear_numero } from '@/lib/formato'; // Formato de números

// TIPOS
interface PropsBarrasMini
{
    valores: number[];
    etiqueta_aria: string;
}

// COMPONENTE PRINCIPAL
// Barras verticales con su valor; la última va en lima (.mini-bars de legacy)
export default function BarrasMini({ valores, etiqueta_aria }: PropsBarrasMini)
{
    const maximo_val = Math.max(...valores, 1); // Valor más alto

    return (
        <div className="mini-bars" role="img" aria-label={etiqueta_aria}>
            {valores.map((valor_val, indice_val) => (
                <div key={indice_val}>
                    <i style={{ height: `${Math.max(8, valor_val / maximo_val * 100)}%` }} />
                    <span>{formatear_numero(valor_val, valor_val % 1 ? 1 : 0)}</span>
                </div>
            ))}
        </div>
    );
}
