// IMPORTACIONES
import clsx from 'clsx'; // Composición de clases condicionales

// TIPOS
interface PropsTarjeta extends React.HTMLAttributes<HTMLElement>
{
    titulo?: React.ReactNode;
    como?: 'section' | 'div' | 'article';
}

// COMPONENTE PRINCIPAL
export default function Tarjeta({ titulo, como = 'section', className, children, ...resto }: PropsTarjeta)
{
    const Etiqueta_html = como; // Elemento contenedor elegido

    return (
        <Etiqueta_html className={clsx('card', className)} {...resto}>
            {titulo ? <p className="card-t">{titulo}</p> : null}
            {children}
        </Etiqueta_html>
    );
}
