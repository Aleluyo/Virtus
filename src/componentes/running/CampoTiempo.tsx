// IMPORTACIONES
import clsx from 'clsx'; // Composición de clases condicionales
import { ConUnidad } from '@/componentes/ui/CampoFormulario'; // Input con unidad
import { horas_maximas } from '@/datos/running'; // Límite de horas

// TIPOS
export interface ValorTiempo
{
    h: string;
    m: string;
    s: string;
}

interface PropsCampoTiempo
{
    valor: ValorTiempo;
    invalido?: boolean;
    al_cambiar: (valor_nuevo: ValorTiempo) => void;
}

// COMPONENTE PRINCIPAL
// Horas, minutos y segundos en tres campos (timeInputs de legacy)
export default function CampoTiempo({ valor, invalido, al_cambiar }: PropsCampoTiempo)
{
    return (
        <div className="time3">
            <ConUnidad unidad="h"><input className="input" name="h" type="number" min="0" max={horas_maximas} inputMode="numeric" placeholder="0" value={valor.h} aria-label="Horas" onChange={(evento_val) => al_cambiar({ ...valor, h: evento_val.target.value })} /></ConUnidad>
            <ConUnidad unidad="min"><input className={clsx('input', invalido && 'is-invalid')} aria-invalid={invalido || undefined} name="m" type="number" min="0" max="59" inputMode="numeric" placeholder="00" value={valor.m} aria-label="Minutos" onChange={(evento_val) => al_cambiar({ ...valor, m: evento_val.target.value })} /></ConUnidad>
            <ConUnidad unidad="s"><input className="input" name="s" type="number" min="0" max="59" inputMode="numeric" placeholder="00" value={valor.s} aria-label="Segundos" onChange={(evento_val) => al_cambiar({ ...valor, s: evento_val.target.value })} /></ConUnidad>
        </div>
    );
}
