'use client';

// IMPORTACIONES
import MarcoApp from '@/componentes/ui/MarcoApp'; // Barra, menú y vista
import { navegacion_atleta } from '@/datos/navegacion'; // Menú del atleta
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión

// TIPOS
interface PropsMarcoAtleta
{
    children: React.ReactNode;
}

// COMPONENTE PRINCIPAL
// Marco de la App para el atleta activo
export default function MarcoAtleta({ children }: PropsMarcoAtleta)
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión

    if (!atleta_val)
    {
        return null;
    }

    return (
        <MarcoApp secciones={navegacion_atleta} etiqueta_menu="Secciones de tu cuenta" nombre={atleta_val.nombre} foto={atleta_val.foto} href_perfil="/atleta/perfil">
            {children}
        </MarcoApp>
    );
}
