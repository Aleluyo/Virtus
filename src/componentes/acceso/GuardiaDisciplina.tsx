'use client';

// IMPORTACIONES
import { useEffect } from 'react'; // Redirección
import { usePathname, useRouter } from 'next/navigation'; // Ruta actual y navegación
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { inicio_atleta, ruta_permitida } from '@/lib/disciplina'; // Secciones de cada disciplina

// COMPONENTE PRINCIPAL
// Cada atleta solo ve el módulo de su disciplina: una sección de otra disciplina lo lleva a su inicio.
// Va dentro de GuardiaSesion, así que el atleta ya está cargado.
export default function GuardiaDisciplina({ children }: { children: React.ReactNode })
{
    const router = useRouter(); // Navegación
    const ruta_val = usePathname(); // Sección actual
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const permitida_val = Boolean(atleta_val) && ruta_permitida(atleta_val!.disciplina, ruta_val); // Es de su disciplina

    // Fuera de su disciplina: a su inicio
    useEffect(() =>
    {
        if (atleta_val && !permitida_val)
        {
            router.replace(inicio_atleta(atleta_val.disciplina));
        }
    }, [atleta_val, permitida_val, router]);

    return permitida_val ? children : null;
}
