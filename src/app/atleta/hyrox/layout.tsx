// IMPORTACIONES
import MarcoHyrox from '@/componentes/hyrox/MarcoHyrox'; // Barra, menú y vista del dashboard
import '@/estilos/hyrox.css'; // Estilos portados de legacy/VIRTUS HYROX.html
import '@/estilos/figuras.css'; // Figuras animadas del atleta

// COMPONENTE PRINCIPAL
// Dashboard HYROX: Resumen, Simulacro y Analytics
export default function LayoutHyrox({ children }: { children: React.ReactNode })
{
    return <MarcoHyrox>{children}</MarcoHyrox>;
}
