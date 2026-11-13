'use client';

// IMPORTACIONES
import { useState } from 'react'; // Filtro activo
import { useRouter } from 'next/navigation'; // Ir al registro para editar
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import EstadoVacio from '@/componentes/ui/EstadoVacio'; // Lista vacía
import GrupoChips from '@/componentes/ui/GrupoChips'; // Filtros
import FilaHistorial from '@/componentes/entrenamiento/FilaHistorial'; // Fila de sesión
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { editar_sesion, useBorradorGuardado } from '@/servicios/entrenamiento'; // Corregir una sesión
import { titulo_marca } from '@/datos/plantillas_rutina'; // Las marcas sueltas no se editan aquí
import type { SesionHistorial } from '@/tipos/dominio'; // Sesión del historial

// VARIABLES
const filtros_historial = ['Todo', 'Fuerza', 'Running', 'HYROX']; // Opciones del filtro

// COMPONENTE PRINCIPAL
// Todas las sesiones, de la más reciente a la más antigua, con filtro por tipo (VIEWS.historial de legacy)
export default function VistaHistorial()
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const router = useRouter(); // Navegación
    const guardado_val = useBorradorGuardado(); // Registro en curso
    const [filtro_val, set_filtro_val] = useState('Todo'); // Tipo elegido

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

    const sesiones_val = atleta_val.datos.historial
        .slice()
        .sort((a_val, b_val) => b_val.fecha.localeCompare(a_val.fecha))
        .filter((sesion_val) => filtro_val === 'Todo' || sesion_val.tipo === filtro_val); // Sesiones visibles

    return (
        <>
            <EncabezadoVista
                antetitulo="Historial"
                titulo="Tus sesiones."
                entradilla={`${atleta_val.datos.historial.length} sesiones registradas.`}
                derecha={<GrupoChips opciones={filtros_historial} valor={filtro_val} etiqueta_aria="Filtrar sesiones" al_cambiar={set_filtro_val} />}
            />
            <div className="card" style={{ paddingTop: 8, paddingBottom: 8 }}>
                <ul className="list">
                    {sesiones_val.length ? sesiones_val.map((sesion_val, indice_val) => <FilaHistorial key={sesion_val.fecha + sesion_val.titulo + indice_val} sesion={sesion_val} al_editar={sesion_val.tipo === 'Fuerza' && sesion_val.id_sesion && sesion_val.titulo !== titulo_marca ? () => editar(sesion_val) : undefined} />) : <EstadoVacio>No hay sesiones con este filtro.</EstadoVacio>}
                </ul>
            </div>
        </>
    );
}
