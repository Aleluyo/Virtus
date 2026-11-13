// IMPORTACIONES
import { formatear_fecha } from '@/lib/fechas'; // Fecha corta

// TIPOS
interface PropsTarjetaRecord
{
    nombre: string;
    valor: string;
    unidad?: string;
    fecha?: string | null;
    mejora?: string;
    detalle?: string;
}

// COMPONENTE PRINCIPAL
// Récord con su fecha y la mejora contra la marca anterior (card() de legacy)
export default function TarjetaRecord({ nombre, valor, unidad, fecha, mejora, detalle }: PropsTarjetaRecord)
{
    return (
        <article className="pr">
            <span className="k">{nombre}</span>
            <span className="val">{valor}{unidad ? <small>{unidad}</small> : null}</span>
            {detalle ? <span className="muted small">{detalle}</span> : null}
            <div className="meta"><span>{fecha ? formatear_fecha(fecha) : '—'}</span>{mejora ? <b>{mejora}</b> : null}</div>
        </article>
    );
}
