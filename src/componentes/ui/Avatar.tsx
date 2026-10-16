// IMPORTACIONES
import clsx from 'clsx'; // Composición de clases condicionales
import { iniciales } from '@/lib/formato'; // Iniciales del nombre

// TIPOS
interface PropsAvatar
{
    nombre: string;
    foto?: string | null;
    grande?: boolean;
}

// COMPONENTE PRINCIPAL
// Foto del usuario o sus iniciales (.avatar de legacy)
export default function Avatar({ nombre, foto, grande }: PropsAvatar)
{
    return (
        <span className={clsx('avatar', grande && 'avatar-lg')}>
            {/* La foto es un data URL local; next/image no aporta nada aquí */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {foto ? <img src={foto} alt="" /> : iniciales(nombre)}
        </span>
    );
}
