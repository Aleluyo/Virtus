'use client';

// IMPORTACIONES
import { useRouter } from 'next/navigation'; // Ir al registro para editar
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import EstadoVacio from '@/componentes/ui/EstadoVacio'; // Lista vacía
import FilaHistorial from '@/componentes/entrenamiento/FilaHistorial'; // Fila de sesión
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { editar_sesion, useBorradorGuardado } from '@/servicios/entrenamiento'; // Corregir una sesión
import { titulo_marca } from '@/datos/plantillas_rutina'; // Las marcas sueltas no se editan aquí
import { sesiones_de_disciplina } from '@/lib/disciplina'; // Solo la disciplina del atleta
import type { SesionHistorial } from '@/tipos/dominio'; // Sesión del historial

// COMPONENTE PRINCIPAL
// Sesiones de la disciplina del atleta, de la más reciente a la más antigua (VIEWS.historial de legacy)
export default function VistaHistorial()
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const router = useRouter(); // Navegación
    const guardado_val = useBorradorGuardado(); // Registro en curso

    if (!atleta_val)
    {
        return null;
    }

    const atleta = atleta_val; // Atleta no nulo

    // Abre la sesión en el registro; si hay otro registro a medias, pide confirmación
    function editar(sesion_val: SesionHistorial)
    {
        if (guardado_val && guardado_val.id_sesion !== sesion_val.id_sesion && !confirm('Tienes un registro sin terminar. ¿Descartarlo para editar esta sesión?'))
        {
            return;
        }

        editar_sesion(sesion_val, atleta);
        router.push('/atleta/registro');
    }

    const sesiones_val = sesiones_de_disciplina(atleta_val.datos.historial, atleta_val.disciplina).sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha)); // Solo su disciplina

    return (
        <>
            <EncabezadoVista
                antetitulo="Historial"
                titulo="Tus sesiones."
                entradilla={`${atleta_val.disciplina} · ${sesiones_val.length} sesion${sesiones_val.length === 1 ? '' : 'es'} registrada${sesiones_val.length === 1 ? '' : 's'}.`}
            />
            <div className="card" style={{ paddingTop: 8, paddingBottom: 8 }}>
                <ul className="list">
                    {sesiones_val.length ? sesiones_val.map((sesion_val, indice_val) => <FilaHistorial key={sesion_val.fecha + sesion_val.titulo + indice_val} sesion={sesion_val} al_editar={sesion_val.tipo === 'Fuerza' && sesion_val.id_sesion && sesion_val.titulo !== titulo_marca ? () => editar(sesion_val) : undefined} />) : <EstadoVacio>Aún no registras sesiones de {atleta_val.disciplina}.</EstadoVacio>}
                </ul>
            </div>
        </>
    );
}
