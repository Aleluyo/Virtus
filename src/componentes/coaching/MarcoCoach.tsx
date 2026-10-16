'use client';

// IMPORTACIONES
import MarcoApp from '@/componentes/ui/MarcoApp'; // Barra, menú y vista
import { navegacion_coach } from '@/datos/navegacion'; // Menú del coach
import { useDatosCoach } from '@/servicios/coach'; // Pendientes del coach
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia

// TIPOS
interface PropsMarcoCoach
{
    children: React.ReactNode;
}

// COMPONENTE PRINCIPAL
// Marco de la App para el coach; Bandeja muestra los videos pendientes (renderShell de legacy)
export default function MarcoCoach({ children }: PropsMarcoCoach)
{
    const hoy_val = useHoy(); // Fecha de referencia
    const datos_val = useDatosCoach(hoy_val); // Coach y pendientes

    if (!datos_val)
    {
        return null;
    }

    return (
        <MarcoApp
            secciones={navegacion_coach.map((seccion_val) => (seccion_val.href === '/coach/bandeja' ? { ...seccion_val, contador: datos_val.pendientes } : seccion_val))}
            titulo_menu="Coach"
            etiqueta_menu="Secciones del coach"
            nombre={datos_val.coach.nombre}
            foto={datos_val.coach.foto}
            href_perfil="/coach/perfil"
        >
            {children}
        </MarcoApp>
    );
}
