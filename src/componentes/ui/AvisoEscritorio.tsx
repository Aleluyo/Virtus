// IMPORTACIONES
import Isotipo from '@/componentes/ui/Isotipo'; // Isotipo de la marca

// COMPONENTE PRINCIPAL
// Aviso que el CSS muestra debajo de 1024 px de ancho (.desktop-only de legacy)
export default function AvisoEscritorio()
{
    return (
        <div className="desktop-only" role="alert">
            <Isotipo ancho={48} alto={45} />
            <h1 className="h1">VIRTUS es solo para computadora.</h1>
            <p>Por ahora la plataforma está disponible en escritorio. Ábrela desde una pantalla de al menos 1024 px de ancho.</p>
        </div>
    );
}
