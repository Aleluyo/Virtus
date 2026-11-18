'use client';

// IMPORTACIONES
import { Fragment } from 'react'; // Agrupar separador y enlace
import Link from 'next/link'; // Navegación interna sin recargar
import { usePathname } from 'next/navigation'; // Ruta actual para marcar la sección activa
import clsx from 'clsx'; // Composición de clases condicionales
import { rellenar_2 } from '@/lib/formato_tiempo'; // Número de sección con dos dígitos
import { es_ruta_movil } from '@/datos/navegacion'; // Secciones disponibles en celular

// TIPOS
export interface SeccionNavegacion
{
    href: string;
    etiqueta: string;
    separador_antes?: boolean;
    contador?: number;
    activa_en?: string;
}

interface PropsNavegacionLateral
{
    secciones: SeccionNavegacion[];
    etiqueta_aria: string;
    titulo?: string;
    children?: React.ReactNode;
}

// FUNCIONES
// Una sección está activa si la ruta actual empieza con su prefijo
function esta_activa(ruta_actual: string, seccion: SeccionNavegacion)
{
    const prefijo_ruta = seccion.activa_en ?? seccion.href; // Prefijo que la marca como activa

    return ruta_actual === prefijo_ruta || ruta_actual.startsWith(prefijo_ruta + '/');
}

// COMPONENTE PRINCIPAL
// Menú lateral pegajoso con secciones numeradas (.sidenav de legacy); recibe la lista según el rol
export default function NavegacionLateral({ secciones, etiqueta_aria, titulo, children }: PropsNavegacionLateral)
{
    const ruta_actual = usePathname(); // Ruta para marcar la sección activa

    return (
        <nav className="sidenav" aria-label={etiqueta_aria}>
            {titulo ? <p className="nav-cap">{titulo}</p> : null}
            {secciones.map((seccion, indice_val) =>
            {
                const activa_val = esta_activa(ruta_actual, seccion); // Sección actual

                return (
                    <Fragment key={seccion.href}>
                        {seccion.separador_antes ? <hr /> : null}
                        <Link href={seccion.href} className={clsx(activa_val && 'active', !es_ruta_movil(seccion.href) && 'solo-escritorio')} aria-current={activa_val ? 'page' : undefined}>
                            <span className="n">{rellenar_2(indice_val + 1)}</span>
                            <span>{seccion.etiqueta}{seccion.contador ? ` (${seccion.contador})` : ''}</span>
                        </Link>
                    </Fragment>
                );
            })}
            {children}
        </nav>
    );
}
