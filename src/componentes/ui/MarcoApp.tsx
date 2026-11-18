'use client';

// IMPORTACIONES
import { usePathname } from 'next/navigation'; // Ruta actual
import clsx from 'clsx'; // Composición de clases condicionales
import AvisoEscritorio from '@/componentes/ui/AvisoEscritorio'; // Aviso bajo 1024 px
import { es_ruta_movil } from '@/datos/navegacion'; // Secciones disponibles en celular
import ChipUsuario from '@/componentes/ui/ChipUsuario'; // Acceso al perfil
import Marca from '@/componentes/ui/Marca'; // Logo
import NavegacionLateral from '@/componentes/ui/NavegacionLateral'; // Menú lateral
import Notificacion from '@/componentes/ui/Notificacion'; // Toast
import VistaAnimada from '@/componentes/ui/VistaAnimada'; // Contenedor de la vista
import type { SeccionNavegacion } from '@/componentes/ui/NavegacionLateral'; // Enlaces del menú

// TIPOS
interface PropsMarcoApp
{
    secciones: SeccionNavegacion[];
    titulo_menu?: string;
    etiqueta_menu: string;
    nombre: string;
    foto: string | null;
    href_perfil: string;
    children: React.ReactNode;
}

// COMPONENTE PRINCIPAL
// Barra superior, menú lateral y vista de la App (atleta y coach), dentro de la zona de estilos de la App
export default function MarcoApp({ secciones, titulo_menu, etiqueta_menu, nombre, foto, href_perfil, children }: PropsMarcoApp)
{
    const ruta_val = usePathname(); // Ruta actual

    return (
        <div className={clsx('zona-app', es_ruta_movil(ruta_val) && 'movil-ok')}>
            <AvisoEscritorio />
            <div id="app">
                <header className="topbar">
                    <Marca etiqueta_aria="VIRTUS, ir al sitio" />
                    <ChipUsuario nombre={nombre} foto={foto} href={href_perfil} />
                </header>
                <div className="shell">
                    <NavegacionLateral secciones={secciones} etiqueta_aria={etiqueta_menu} titulo={titulo_menu} />
                    <VistaAnimada>{children}</VistaAnimada>
                </div>
            </div>
            <Notificacion />
        </div>
    );
}
