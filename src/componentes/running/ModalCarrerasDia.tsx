'use client';

// IMPORTACIONES
import ModalDashboard from '@/componentes/running/ModalDashboard'; // Modal del dashboard
import { texto_ritmo } from '@/lib/calculos_running'; // Ritmo por km
import { fecha_de_clave, formatear_fecha_larga } from '@/lib/fechas'; // Fechas
import { capitalizar, formatear_numero } from '@/lib/formato'; // Formato de texto
import type { Carrera } from '@/tipos/dominio'; // Carrera

// TIPOS
interface PropsModalCarrerasDia
{
    carreras: Carrera[];
    fecha: string;
    al_ver: (id_carrera: string) => void;
    al_cerrar: () => void;
}

// COMPONENTE PRINCIPAL
// Lista las carreras de un día cuando hay más de una en el calendario; abre la elegida
export default function ModalCarrerasDia({ carreras, fecha, al_ver, al_cerrar }: PropsModalCarrerasDia)
{
    return (
        <ModalDashboard
            antetitulo={capitalizar(formatear_fecha_larga(fecha_de_clave(fecha)))}
            titulo={`${carreras.length} carreras`}
            al_cerrar={al_cerrar}
            pie={<button type="button" className="btn btn-ghost" data-cerrar>Cerrar</button>}
        >
            <div className="stack">
                {carreras.map((carrera_val) => (
                    <button key={carrera_val.id} type="button" className="vs-item" onClick={() => al_ver(carrera_val.id)}>
                        <div><div className="vk">{carrera_val.tipo} · {texto_ritmo(carrera_val.tiempo_seg, carrera_val.km)} /km</div><div className="vv">{carrera_val.titulo}</div></div>
                        <span className="vr">{formatear_numero(carrera_val.km, 1)} km</span>
                    </button>
                ))}
            </div>
        </ModalDashboard>
    );
}
