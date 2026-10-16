// IMPORTACIONES
import Link from 'next/link'; // Navegación interna sin recargar
import Isotipo from '@/componentes/ui/Isotipo'; // Isotipo de la marca

// TIPOS
interface PropsMarca
{
    href?: string;
    etiqueta_aria?: string;
}

// COMPONENTE PRINCIPAL
// Isotipo + palabra VIRTUS que lleva al inicio (.brandmark de legacy)
export default function Marca({ href = '/', etiqueta_aria = 'VIRTUS, volver al inicio' }: PropsMarca)
{
    return (
        <Link className="brandmark" href={href} aria-label={etiqueta_aria}>
            <Isotipo />
            <span>VIRTUS</span>
        </Link>
    );
}
