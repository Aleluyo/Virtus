// IMPORTACIONES
import clsx from 'clsx'; // Composición de clases condicionales

// TIPOS
interface PropsEtiqueta
{
    destacada?: boolean;
    children: React.ReactNode;
}

// COMPONENTE PRINCIPAL
// Etiqueta corta (.tag de legacy); destacada usa el fondo lima
export default function Etiqueta({ destacada, children }: PropsEtiqueta)
{
    return <span className={clsx('tag', destacada && 'neon')}>{children}</span>;
}
