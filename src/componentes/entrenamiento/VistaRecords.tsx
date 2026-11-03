'use client';

// IMPORTACIONES
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import TarjetaRecord from '@/componentes/ui/TarjetaRecord'; // Tarjeta de récord
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { mejor_simulacro, tiempo_total } from '@/lib/calculos_hyrox'; // Mejor simulacro
import { mejor_tiempo_distancia } from '@/lib/calculos_running'; // Mejor marca de running
import { formatear_numero } from '@/lib/formato'; // Formato de números
import { formatear_tiempo } from '@/lib/formato_tiempo'; // Tiempos

// COMPONENTE PRINCIPAL
// Récords de fuerza y de resistencia (VIEWS.records de legacy)
export default function VistaRecords()
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión

    if (!atleta_val)
    {
        return null;
    }

    const mejor_5k = mejor_tiempo_distancia(atleta_val.datos.carreras, 5); // Mejor 5 km
    const mejor_10k = mejor_tiempo_distancia(atleta_val.datos.carreras, 10); // Mejor 10 km
    const simulacro_val = mejor_simulacro(atleta_val.datos.simulacros); // Mejor simulacro

    return (
        <>
            <EncabezadoVista antetitulo="Récords personales" titulo="Tus mejores marcas." entradilla="Se actualizan solas cuando superas un peso en tu sesión." />
            <p className="card-t">Fuerza</p>
            <div className="prs">
                {atleta_val.datos.records.map((record_val) =>
                {
                    const diferencia_val = record_val.valor - record_val.previo; // Mejora contra la anterior

                    return (
                        <TarjetaRecord
                            key={record_val.nombre}
                            nombre={record_val.nombre}
                            valor={formatear_numero(record_val.valor, record_val.valor % 1 ? 1 : 0)}
                            unidad="kg"
                            fecha={record_val.fecha}
                            mejora={diferencia_val > 0 ? `+${formatear_numero(diferencia_val, diferencia_val % 1 ? 1 : 0)} kg` : ''}
                        />
                    );
                })}
            </div>
            <p className="card-t" style={{ marginTop: 32 }}>Resistencia</p>
            <div className="prs">
                <TarjetaRecord nombre="5 km" valor={mejor_5k ? formatear_tiempo(mejor_5k.estimado_seg) : '—'} fecha={mejor_5k?.carrera.fecha} />
                <TarjetaRecord nombre="10 km" valor={mejor_10k ? formatear_tiempo(mejor_10k.estimado_seg) : '—'} fecha={mejor_10k?.carrera.fecha} />
                <TarjetaRecord nombre="Simulacro HYROX" valor={simulacro_val ? formatear_tiempo(tiempo_total(simulacro_val)) : '—'} fecha={simulacro_val?.fecha} />
            </div>
        </>
    );
}
