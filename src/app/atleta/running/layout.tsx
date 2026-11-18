// IMPORTACIONES
import MarcoRunning from '@/componentes/running/MarcoRunning'; // Barra, menú y vista del dashboard
import '@/estilos/running.css'; // Estilos portados de legacy/VIRTUS Running.html

// COMPONENTE PRINCIPAL
// Dashboard Running: Mi actividad, Registrar, Bitácora, Objetivos, Análisis y Avance
export default function LayoutRunning({ children }: { children: React.ReactNode })
{
    return <MarcoRunning>{children}</MarcoRunning>;
}
