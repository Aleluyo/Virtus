// IMPORTACIONES
import { colores_dona } from '@/datos/running'; // Colores de los segmentos
import { formatear_numero } from '@/lib/formato'; // Formato de números

// TIPOS
interface PropsDona
{
    valores: Record<string, number>;
}

// VARIABLES
// Centro y radios exterior e interior de la dona
const centro_val = 80;
const radio_ext = 58;
const radio_int = 38;

// FUNCIONES
// Punto "x,y" sobre un círculo del centro
function punto_circulo(radio_val: number, angulo_val: number)
{
    return `${(centro_val + radio_val * Math.cos(angulo_val)).toFixed(2)},${(centro_val + radio_val * Math.sin(angulo_val)).toFixed(2)}`;
}

// Trazo de un segmento de dona entre dos radios (también lo usa la dona de HYROX)
export function trazo_segmento(exterior_val: number, interior_val: number, inicio_val: number, barrido_val: number)
{
    const arco_largo = barrido_val > Math.PI ? 1 : 0; // Bandera de arco mayor

    return `M${punto_circulo(exterior_val, inicio_val)} A${exterior_val},${exterior_val} 0 ${arco_largo},1 ${punto_circulo(exterior_val, inicio_val + barrido_val)} L${punto_circulo(interior_val, inicio_val + barrido_val)} A${interior_val},${interior_val} 0 ${arco_largo},0 ${punto_circulo(interior_val, inicio_val)} Z`;
}

// COMPONENTE PRINCIPAL
// Dona de kilómetros por tipo con su leyenda (donut de legacy)
export default function Dona({ valores }: PropsDona)
{
    const segmentos_val = Object.entries(valores).sort((a_val, b_val) => b_val[1] - a_val[1]); // De mayor a menor
    const total_val = segmentos_val.reduce((suma_val, segmento_val) => suma_val + segmento_val[1], 0); // Km totales

    if (!total_val)
    {
        return <p className="small muted">Sin datos.</p>;
    }

    const separacion_val = segmentos_val.length > 1 ? 0.02 : 0; // Hueco entre segmentos
    let angulo_val = -Math.PI / 2; // Empieza arriba
    const trazos_val = segmentos_val.map(([tipo_val, km_val], indice_val) =>
    {
        const barrido_val = 2 * Math.PI * km_val / total_val - separacion_val; // Ángulo del segmento
        const inicio_val = angulo_val; // Ángulo inicial

        angulo_val = angulo_val + barrido_val + 0.02;

        return <path key={tipo_val} d={trazo_segmento(radio_ext, radio_int, inicio_val, barrido_val)} fill={colores_dona[indice_val % colores_dona.length]} />;
    });

    return (
        <div style={{ display: 'grid', gridTemplateColumns: '150px minmax(0,1fr)', gap: 18, alignItems: 'center' }}>
            <svg viewBox="0 0 160 160" role="img" aria-label="Distribución de kilómetros por tipo">
                {segmentos_val.length === 1
                    ? <circle cx={centro_val} cy={centro_val} r={(radio_ext + radio_int) / 2} fill="none" stroke={colores_dona[0]} strokeWidth={radio_ext - radio_int} />
                    : trazos_val}
                <text x="80" y="76" fill="var(--color-texto)" fontSize="16" fontWeight="700" textAnchor="middle">{formatear_numero(total_val, 0)}</text>
                <text x="80" y="92" fill="var(--color-texto-tenue)" fontSize="10" textAnchor="middle">km totales</text>
            </svg>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 12 }}>
                {segmentos_val.map(([tipo_val, km_val], indice_val) => (
                    <div key={tipo_val} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 10, height: 10, borderRadius: 2, background: colores_dona[indice_val % colores_dona.length], flexShrink: 0 }} />
                        <span className="muted" style={{ flex: 1 }}>{tipo_val}</span>
                        <b className="tnum">{formatear_numero(km_val, 1)} km</b>
                        <span className="muted tnum" style={{ width: 34, textAlign: 'right' }}>{Math.round(km_val / total_val * 100)}%</span>
                    </div>
                ))}
            </div>
        </div>
    );
}
