// TIPOS
interface PropsMedidor
{
    porcentaje: number;
    etiqueta_aria: string;
}

// COMPONENTE PRINCIPAL
// Barra de avance con rol de progressbar (.meter de legacy)
export default function Medidor({ porcentaje, etiqueta_aria }: PropsMedidor)
{
    return (
        <div className="meter" role="progressbar" aria-label={etiqueta_aria} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(porcentaje)}>
            <i style={{ width: `${porcentaje}%` }} />
        </div>
    );
}
