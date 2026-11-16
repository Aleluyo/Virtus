'use client';

// IMPORTACIONES
import Link from 'next/link'; // Navegación interna
import AvisoEscritorio from '@/componentes/ui/AvisoEscritorio'; // Aviso bajo 1024 px
import Marca from '@/componentes/ui/Marca'; // Logo
import NavegacionLateral from '@/componentes/ui/NavegacionLateral'; // Menú lateral
import Notificacion from '@/componentes/ui/Notificacion'; // Toast
import VistaAnimada from '@/componentes/ui/VistaAnimada'; // Contenedor de la vista
import { navegacion_running } from '@/datos/navegacion'; // Secciones del dashboard
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { progreso_meta } from '@/lib/calculos_running'; // Avance de la meta
import { formatear_numero } from '@/lib/formato'; // Formato de números
import { cuenta_atleta } from '@/lib/disciplina'; // Destino de "Volver a mi cuenta"

// TIPOS
interface PropsMarcoRunning
{
    children: React.ReactNode;
}

// COMPONENTE PRINCIPAL
// Barra superior, menú con la meta semanal y vista del dashboard Running (shell de legacy/VIRTUS Running.html)
export default function MarcoRunning({ children }: PropsMarcoRunning)
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const hoy_val = useHoy(); // Fecha de referencia

    if (!atleta_val)
    {
        return null;
    }

    const meta_semanal = atleta_val.datos.metas_carrera.find((meta_val) => meta_val.clase === 'km' && meta_val.periodo === 'semana'); // Meta de km semanal
    const progreso_val = meta_semanal ? progreso_meta(meta_semanal, atleta_val.datos.carreras, hoy_val) : null; // Avance

    return (
        <div className="zona-running">
            <AvisoEscritorio />
            <header className="topbar">
                <Marca etiqueta_aria="VIRTUS inicio" />
                <div className="top-r">
                    <span className="who" id="who">{atleta_val.nombre}</span>
                    <Link className="btn btn-ghost btn-sm" href={cuenta_atleta(atleta_val.disciplina)}>← Volver a mi cuenta</Link>
                </div>
            </header>
            <div className="shell">
                <NavegacionLateral secciones={navegacion_running} etiqueta_aria="Navegación Running">
                    <hr />
                    <div className="side-goal" id="side-goal">
                        {meta_semanal && progreso_val ? (
                            <>
                                <span>Meta semanal</span>
                                <b>{formatear_numero(progreso_val.actual ?? 0, 1)} / {formatear_numero(meta_semanal.objetivo, meta_semanal.objetivo % 1 ? 1 : 0)} km</b>
                                <div className="meter"><i style={{ width: `${progreso_val.porcentaje}%` }} /></div>
                            </>
                        ) : <span>Sin meta semanal</span>}
                    </div>
                </NavegacionLateral>
                <VistaAnimada>{children}</VistaAnimada>
            </div>
            <Notificacion estilo="dashboard" />
        </div>
    );
}
