// IMPORTACIONES
import clsx from 'clsx'; // Composición de clases condicionales

// TIPOS
interface PropsKpiDashboard
{
    etiqueta: React.ReactNode;
    valor: React.ReactNode;
    nota?: React.ReactNode;
    estilo_nota?: string;
    interno?: boolean;
}

// COMPONENTE PRINCIPAL
// Indicador de los dashboards Running y HYROX (stat() de legacy): etiqueta, valor y nota con color opcional
export default function KpiDashboard({ etiqueta, valor, nota, estilo_nota, interno }: PropsKpiDashboard)
{
    return (
        <div className={clsx('stat', interno && 'in')}>
            <span className="s-label">{etiqueta}</span>
            <div className="s-val tnum">{valor}</div>
            {nota ? <div className={clsx('s-sub', estilo_nota)}>{nota}</div> : null}
        </div>
    );
}
