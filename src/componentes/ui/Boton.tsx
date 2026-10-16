// IMPORTACIONES
import Link from 'next/link'; // Navegación interna sin recargar
import clsx from 'clsx'; // Composición de clases condicionales

// TIPOS
type VarianteBoton = 'principal' | 'fantasma' | 'contorno' | 'peligro';

interface PropsBoton extends React.ButtonHTMLAttributes<HTMLButtonElement>
{
    variante?: VarianteBoton;
    chico?: boolean;
    ancho_completo?: boolean;
    href?: string;
}

// VARIABLES
// Clase de legacy para cada variante
const clases_variante: Record<VarianteBoton, string> = {
    principal: 'btn-primary',
    fantasma: 'btn-ghost',
    contorno: 'btn-outline',
    peligro: 'btn-danger',
};

// COMPONENTE PRINCIPAL
export default function Boton({ variante = 'principal', chico, ancho_completo, href, className, type, children, ...resto }: PropsBoton)
{
    const clases_boton = clsx('btn', clases_variante[variante], chico && 'btn-sm', ancho_completo && 'btn-full', className); // Clases finales

    // Con href se comporta como enlace con forma de botón
    if (href)
    {
        return <Link href={href} className={clases_boton} style={resto.style} aria-label={resto['aria-label']}>{children}</Link>;
    }

    return <button type={type ?? 'button'} className={clases_boton} {...resto}>{children}</button>;
}
