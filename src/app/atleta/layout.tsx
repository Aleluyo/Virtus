// IMPORTACIONES
import GuardiaSesion from '@/componentes/acceso/GuardiaSesion'; // Solo atletas con sesión

// COMPONENTE PRINCIPAL
// Toda el área del atleta exige sesión de atleta
export default function LayoutAtleta({ children }: { children: React.ReactNode })
{
    return <GuardiaSesion rol="atleta">{children}</GuardiaSesion>;
}
