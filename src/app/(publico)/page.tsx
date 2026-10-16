// IMPORTACIONES
import ExperienciaLanding from '@/componentes/landing/ExperienciaLanding'; // Hero con preloader y portal
import SeccionesLanding from '@/componentes/landing/SeccionesLanding'; // Secciones estáticas
import '@/estilos/landing.css'; // Estilos portados de legacy/index.html

// COMPONENTE PRINCIPAL
// Landing pública (legacy/index.html): estática, el hero se anima en el navegador
export default function Inicio()
{
    return (
        <ExperienciaLanding>
            <SeccionesLanding />
        </ExperienciaLanding>
    );
}
