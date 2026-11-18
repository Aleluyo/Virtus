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
    serie?: number[]; // Progreso (por ejemplo 1RM estimado por sesión) para la minigráfica
}

// FUNCIONES
// Línea de progreso sin ejes; el último punto va resaltado
function Minigrafica({ valores, nombre }: { valores: number[]; nombre: string })
{
    const minimo_val = Math.min(...valores); // Valor más bajo
    const rango_val = Math.max(...valores) - minimo_val || 1; // Evita dividir entre 0
    const puntos_val = valores.map((valor_val, indice_val) => [indice_val / (valores.length - 1) * 100, 28 - (valor_val - minimo_val) / rango_val * 24] as const); // Coordenadas en 100 × 32
    const [x_ultimo, y_ultimo] = puntos_val[puntos_val.length - 1]; // Marca actual

    return (
        <svg className="pr-linea" viewBox="0 0 100 32" preserveAspectRatio="none" role="img" aria-label={`Progreso de ${nombre} en ${valores.length} sesiones`}>
            <polyline points={puntos_val.map(([x_val, y_val]) => `${x_val},${y_val}`).join(' ')} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={x_ultimo} cy={y_ultimo} r="2.5" fill="var(--color-acento)" vectorEffect="non-scaling-stroke" />
        </svg>
    );
}

// COMPONENTE PRINCIPAL
// Récord con su fecha y la mejora contra la marca anterior (card() de legacy)
export default function TarjetaRecord({ nombre, valor, unidad, fecha, mejora, detalle, serie }: PropsTarjetaRecord)
{
    return (
        <article className="pr">
            <span className="k">{nombre}</span>
            <span className="val">{valor}{unidad ? <small>{unidad}</small> : null}</span>
            {detalle ? <span className="muted small">{detalle}</span> : null}
            {serie && serie.length >= 2 ? <Minigrafica valores={serie} nombre={nombre} /> : null}
            <div className="meta"><span>{fecha ? formatear_fecha(fecha) : '—'}</span>{mejora ? <b>{mejora}</b> : null}</div>
        </article>
    );
}
