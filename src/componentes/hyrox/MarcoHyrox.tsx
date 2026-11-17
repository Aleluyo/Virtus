'use client';

// IMPORTACIONES
import Link from 'next/link'; // Navegación interna
import AvisoEscritorio from '@/componentes/ui/AvisoEscritorio'; // Aviso bajo 1024 px
import Marca from '@/componentes/ui/Marca'; // Logo
import NavegacionLateral from '@/componentes/ui/NavegacionLateral'; // Menú lateral
import Notificacion from '@/componentes/ui/Notificacion'; // Toast
import VistaAnimada from '@/componentes/ui/VistaAnimada'; // Contenedor de la vista
import { navegacion_hyrox } from '@/datos/navegacion'; // Secciones del dashboard
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { cuenta_atleta } from '@/lib/disciplina'; // Destino de "Volver a mi cuenta"

// TIPOS
interface PropsMarcoHyrox
{
    children: React.ReactNode;
}

// COMPONENTE PRINCIPAL
// Barra superior, menú y vista del dashboard HYROX (shell de legacy/VIRTUS HYROX.html)
export default function MarcoHyrox({ children }: PropsMarcoHyrox)
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const nuevos_coach = atleta_val ? atleta_val.datos.mensajes.filter((mensaje_val) => !mensaje_val.visto).length + atleta_val.datos.videos.filter((video_val) => video_val.estado === 'Calificado' && !video_val.visto).length : 0; // Mensajes y revisiones sin ver
    const secciones_val = navegacion_hyrox.map((seccion_val) => (seccion_val.href === '/atleta/coach' ? { ...seccion_val, contador: nuevos_coach } : seccion_val)); // Coach con su contador

    return (
        <div className="zona-hyrox">
            <AvisoEscritorio />
            <header className="topbar">
                <Marca etiqueta_aria="VIRTUS inicio" />
                <Link className="btn btn-ghost btn-sm" href={atleta_val ? cuenta_atleta(atleta_val.disciplina) : '/atleta/perfil'}>← Volver a mi cuenta</Link>
            </header>
            <div className="shell">
                <NavegacionLateral secciones={secciones_val} etiqueta_aria="Navegación HYROX" />
                <VistaAnimada>{children}</VistaAnimada>
            </div>
            <Notificacion estilo="dashboard" />
        </div>
    );
}
