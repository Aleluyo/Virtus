// IMPORTACIONES
import Link from 'next/link'; // Navegación interna sin recargar
import Avatar from '@/componentes/ui/Avatar'; // Foto o iniciales

// TIPOS
interface PropsChipUsuario
{
    nombre: string;
    foto?: string | null;
    href: string;
}

// COMPONENTE PRINCIPAL
// Acceso al perfil desde la barra superior (.user-chip de legacy)
export default function ChipUsuario({ nombre, foto, href }: PropsChipUsuario)
{
    return (
        <Link className="user-chip" href={href} aria-label="Ir a mi perfil">
            <Avatar nombre={nombre} foto={foto} />
            <b>{nombre.split(' ')[0]}</b>
        </Link>
    );
}
