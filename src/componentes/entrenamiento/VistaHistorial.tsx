'use client';

// IMPORTACIONES
import { useState } from 'react'; // Filtro por split
import { useRouter } from 'next/navigation'; // Ir al registro para editar
import clsx from 'clsx'; // Composición de clases condicionales
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import EstadoVacio from '@/componentes/ui/EstadoVacio'; // Lista vacía
import FilaHistorial from '@/componentes/entrenamiento/FilaHistorial'; // Fila de sesión
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { editar_sesion, useBorradorGuardado } from '@/servicios/entrenamiento'; // Corregir una sesión
import { titulo_marca } from '@/datos/plantillas_rutina'; // Las marcas sueltas no se editan aquí
import { sesiones_de_disciplina } from '@/lib/disciplina'; // Solo la disciplina del atleta
import { cambio_volumen } from '@/lib/calculos_entrenamiento'; // Volumen contra la sesión anterior
import { clave_fecha, fecha_de_clave, lunes_de } from '@/lib/fechas'; // Semanas
import type { SesionHistorial } from '@/tipos/dominio'; // Sesión del historial

// FUNCIONES
// Fecha del lunes en texto: "16 de noviembre"
function formatear_semana(clave_val: string)
{
    return fecha_de_clave(clave_val).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' });
}

// COMPONENTE PRINCIPAL
// Sesiones de la disciplina del atleta, de la más reciente a la más antigua (VIEWS.historial de legacy)
export default function VistaHistorial()
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const router = useRouter(); // Navegación
    const guardado_val = useBorradorGuardado(); // Registro en curso
    const [filtro_val, set_filtro_val] = useState('Todas'); // Split a mostrar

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
    const titulos_val = [...new Set(sesiones_val.map((sesion_val) => sesion_val.titulo))]; // Splits registrados
    const filtro_activo = titulos_val.includes(filtro_val) ? filtro_val : 'Todas'; // El filtro deja de aplicar si ya no existe
    const visibles_val = filtro_activo === 'Todas' ? sesiones_val : sesiones_val.filter((sesion_val) => sesion_val.titulo === filtro_activo); // Sesiones filtradas
    const semanas_val: [string, SesionHistorial[]][] = []; // Sesiones agrupadas por semana (lunes)

    for (const sesion_val of visibles_val)
    {
        const lunes_val = clave_fecha(lunes_de(fecha_de_clave(sesion_val.fecha))); // Semana de la sesión
        const grupo_val = semanas_val.find(([clave_val]) => clave_val === lunes_val); // Grupo existente

        if (grupo_val)
        {
            grupo_val[1].push(sesion_val);
        }
        else
        {
            semanas_val.push([lunes_val, [sesion_val]]);
        }
    }

    return (
        <>
            <EncabezadoVista
                antetitulo="Historial"
                titulo="Tus sesiones."
                entradilla={`${atleta_val.disciplina} · ${sesiones_val.length} ${sesiones_val.length === 1 ? 'sesión registrada' : 'sesiones registradas'}.`}
            />
            {titulos_val.length > 1 ? (
                <div className="chips" role="group" aria-label="Filtrar por split" style={{ marginBottom: 16 }}>
                    {['Todas', ...titulos_val].map((titulo_val) => <button key={titulo_val} type="button" className={clsx(filtro_activo === titulo_val && 'on')} aria-pressed={filtro_activo === titulo_val} onClick={() => set_filtro_val(titulo_val)}>{titulo_val}</button>)}
                </div>
            ) : null}
            {semanas_val.length ? (
                <div className="stack">
                    {semanas_val.map(([lunes_val, grupo_val]) => (
                        <section key={lunes_val} className="card" style={{ paddingTop: 16, paddingBottom: 8 }} aria-label={`Semana del ${formatear_semana(lunes_val)}`}>
                            <p className="card-t" style={{ margin: '0 0 8px' }}>Semana del {formatear_semana(lunes_val)} · {grupo_val.length} {grupo_val.length === 1 ? 'sesión' : 'sesiones'}</p>
                            <ul className="list">
                                {grupo_val.map((sesion_val, indice_val) => <FilaHistorial key={sesion_val.fecha + sesion_val.titulo + indice_val} sesion={sesion_val} cambio={sesion_val.tipo === 'Fuerza' ? cambio_volumen(sesion_val, atleta.datos.historial) : null} al_editar={sesion_val.tipo === 'Fuerza' && sesion_val.id_sesion && sesion_val.titulo !== titulo_marca ? () => editar(sesion_val) : undefined} />)}
                            </ul>
                        </section>
                    ))}
                </div>
            ) : <div className="card"><EstadoVacio>Aún no registras sesiones de {atleta_val.disciplina}.</EstadoVacio></div>}
        </>
    );
}
