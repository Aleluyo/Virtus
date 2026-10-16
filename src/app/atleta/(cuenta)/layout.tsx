// IMPORTACIONES
import MarcoAtleta from '@/componentes/entrenamiento/MarcoAtleta'; // Barra, menú y vista del atleta
import '@/estilos/app.css'; // Estilos portados de legacy/VIRTUS App.html

// COMPONENTE PRINCIPAL
// Secciones del atleta dentro de la App (Hoy, Registro, Escáner, Plan, Historial, Récords, Coach, Perfil)
export default function LayoutCuentaAtleta({ children }: { children: React.ReactNode })
{
    return <MarcoAtleta>{children}</MarcoAtleta>;
}
