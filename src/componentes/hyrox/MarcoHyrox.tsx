'use client';

// IMPORTACIONES
import Link from 'next/link'; // Navegación interna
import AvisoEscritorio from '@/componentes/ui/AvisoEscritorio'; // Aviso bajo 1024 px
import Marca from '@/componentes/ui/Marca'; // Logo
import NavegacionLateral from '@/componentes/ui/NavegacionLateral'; // Menú lateral
import Notificacion from '@/componentes/ui/Notificacion'; // Toast
import VistaAnimada from '@/componentes/ui/VistaAnimada'; // Contenedor de la vista
import { navegacion_hyrox } from '@/datos/navegacion'; // Secciones del dashboard

// TIPOS
interface PropsMarcoHyrox
{
    children: React.ReactNode;
}

// COMPONENTE PRINCIPAL
// Barra superior, menú y vista del dashboard HYROX (shell de legacy/VIRTUS HYROX.html)
export default function MarcoHyrox({ children }: PropsMarcoHyrox)
{
    return (
        <div className="zona-hyrox">
            <AvisoEscritorio />
            <header className="topbar">
                <Marca etiqueta_aria="VIRTUS inicio" />
                <Link className="btn btn-ghost btn-sm" href="/atleta/hoy">← Volver a mi cuenta</Link>
            </header>
            <div className="shell">
                <NavegacionLateral secciones={navegacion_hyrox} etiqueta_aria="Navegación HYROX" />
                <VistaAnimada>{children}</VistaAnimada>
            </div>
            <Notificacion estilo="dashboard" />
        </div>
    );
}
