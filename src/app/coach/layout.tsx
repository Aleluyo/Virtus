// IMPORTACIONES
import GuardiaSesion from '@/componentes/acceso/GuardiaSesion'; // Solo coaches con sesión
import MarcoCoach from '@/componentes/coaching/MarcoCoach'; // Barra, menú y vista del coach
import '@/estilos/app.css'; // Estilos portados de legacy/VIRTUS App.html

// COMPONENTE PRINCIPAL
// Área del coach: Bandeja, Atletas y Perfil
export default function LayoutCoach({ children }: { children: React.ReactNode })
{
    return (
        <GuardiaSesion rol="coach">
            <MarcoCoach>{children}</MarcoCoach>
        </GuardiaSesion>
    );
}
