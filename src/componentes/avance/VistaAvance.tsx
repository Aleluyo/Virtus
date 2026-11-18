'use client';

// IMPORTACIONES
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import Kpi, { RejillaKpi } from '@/componentes/ui/Kpi'; // Indicadores
import NuevoRegistroAvance from '@/componentes/avance/NuevoRegistroAvance'; // Subir fotos y peso
import ComparadorFotos from '@/componentes/avance/ComparadorFotos'; // Antes y después
import LineaTiempoFotos from '@/componentes/avance/LineaTiempoFotos'; // Historial de fotos
import { useAtletaActivo } from '@/servicios/cuenta'; // Atleta con sesión
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import { quitar_foto_avance } from '@/servicios/avance'; // Quitar fotos
import { cambio_entre, dias_recordatorio, dias_sin_registro, registros_avance } from '@/lib/calculos_avance'; // Registros y cambios
import { dias_entre, fecha_de_clave, formatear_fecha_anio } from '@/lib/fechas'; // Fechas
import { formatear_numero, plural } from '@/lib/formato'; // Números

// COMPONENTE PRINCIPAL
// Avance del atleta (todas las disciplinas): registro de fotos en 4 ángulos, comparador y línea de tiempo
export default function VistaAvance()
{
    const atleta_val = useAtletaActivo(); // Atleta con sesión
    const hoy_val = useHoy(); // Fecha de referencia

    if (!atleta_val)
    {
        return null;
    }

    const atleta = atleta_val; // Atleta no nulo
    const { fotos, pesos } = atleta.datos; // Fotos y pesajes
    const registros_val = registros_avance(fotos, pesos); // Días con fotos (reciente primero)
    const primero_val = registros_val[registros_val.length - 1]; // Primer registro
    const ultimo_val = registros_val[0]; // Último registro
    const sin_registro = dias_sin_registro(fotos, hoy_val); // Días desde las últimas fotos
    const cambio_val = primero_val && ultimo_val && primero_val !== ultimo_val ? cambio_entre(primero_val.fecha, ultimo_val.fecha, pesos) : null; // Desde el inicio
    const seguimiento_val = primero_val ? dias_entre(fecha_de_clave(primero_val.fecha), hoy_val) : 0; // Días desde la primera foto

    return (
        <>
            <EncabezadoVista antetitulo="Avance" titulo="Tu historial de avance." entradilla="Fotos en 4 ángulos para ver tu cambio con el tiempo. Solo tú y tu coach pueden verlas." />
            <div className="stack">
                {sin_registro !== null && sin_registro >= dias_recordatorio ? (
                    <section className="card av-aviso" role="status">
                        <b>Toca registrar tu avance.</b>
                        <span className="muted small">Tus últimas fotos son de hace {sin_registro} días. Lo ideal es cada 2 a 4 semanas.</span>
                    </section>
                ) : null}
                <RejillaKpi>
                    <Kpi etiqueta="Registros" valor={registros_val.length} unidad={plural(registros_val.length, 'día', 'días')} nota={primero_val ? `Desde ${formatear_fecha_anio(primero_val.fecha)}` : 'Aún sin fotos'} />
                    <Kpi etiqueta="Seguimiento" valor={seguimiento_val} unidad={plural(seguimiento_val, 'día', 'días')} nota="Desde tu primera foto" />
                    <Kpi etiqueta="Cambio de peso" valor={cambio_val?.diferencia_kg !== null && cambio_val?.diferencia_kg !== undefined ? `${cambio_val.diferencia_kg > 0 ? '+' : cambio_val.diferencia_kg < 0 ? '−' : ''}${formatear_numero(Math.abs(cambio_val.diferencia_kg), 1)}` : '—'} unidad={cambio_val?.diferencia_kg !== null && cambio_val?.diferencia_kg !== undefined ? 'kg' : undefined} nota="Entre tu primer y último registro" />
                    <Kpi etiqueta="Último registro" valor={ultimo_val ? formatear_fecha_anio(ultimo_val.fecha) : '—'} nota={sin_registro !== null ? (sin_registro <= 0 ? 'Hoy' : `Hace ${sin_registro} ${plural(sin_registro, 'día', 'días')}`) : 'Sube tu primer registro'} />
                </RejillaKpi>
                <NuevoRegistroAvance atleta={atleta} hoy={hoy_val} />
                <ComparadorFotos fotos={fotos} pesos={pesos} />
                <LineaTiempoFotos fotos={fotos} pesos={pesos} al_quitar={(foto_val) => quitar_foto_avance(atleta, foto_val)} />
            </div>
        </>
    );
}
