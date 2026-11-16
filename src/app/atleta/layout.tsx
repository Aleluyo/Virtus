// IMPORTACIONES
import GuardiaSesion from '@/componentes/acceso/GuardiaSesion'; // Solo atletas con sesión
import GuardiaDisciplina from '@/componentes/acceso/GuardiaDisciplina'; // Solo el módulo de su disciplina

// COMPONENTE PRINCIPAL
// Toda el área del atleta exige sesión de atleta y muestra solo el módulo de su disciplina
export default function LayoutAtleta({ children }: { children: React.ReactNode })
{
    return <GuardiaSesion rol="atleta"><GuardiaDisciplina>{children}</GuardiaDisciplina></GuardiaSesion>;
}
