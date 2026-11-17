'use client';

// IMPORTACIONES
import { useState } from 'react'; // Preferencias editadas
import EncabezadoVista from '@/componentes/ui/EncabezadoVista'; // Encabezado de la vista
import Kpi, { RejillaKpi } from '@/componentes/ui/Kpi'; // Indicadores
import FormularioCuenta from '@/componentes/perfil/FormularioCuenta'; // Ajustes de cuenta
import TarjetaPerfil from '@/componentes/perfil/TarjetaPerfil'; // Foto y datos
import { guardar_preferencias, preferencias_de, useDatosCoach } from '@/servicios/coach'; // Datos y preferencias del coach
import { useHoy } from '@/servicios/fecha_actual'; // Fecha de referencia
import type { PreferenciasCoach } from '@/tipos/dominio'; // Preferencias

// TIPOS
type AvisoPreferencia = 'videos' | 'entrenos' | 'alertas' | 'fotos';

// VARIABLES
// Casillas de notificación: [clave, texto]
const casillas_aviso: [AvisoPreferencia, string][] = [
    ['videos', 'Videos nuevos de mis clientes'],
    ['entrenos', 'Entrenamientos registrados'],
    ['alertas', 'Alertas: peso no logrado e inactividad'],
    ['fotos', 'Fotos de progreso nuevas'],
];
const dias_inactividad = [3, 5, 7, 10]; // Opciones de días sin registrar

// COMPONENTE PRINCIPAL
// Perfil del coach: datos, totales, preferencias de notificación y cuenta (cperfil y cajustes de legacy, D5)
export default function VistaPerfilCoach()
{
    const hoy_val = useHoy(); // Fecha de referencia
    const datos_val = useDatosCoach(hoy_val); // Coach, clientes y videos
    const [preferencias_val, set_preferencias_val] = useState<PreferenciasCoach | null>(null); // Cambios sin guardar

    if (!datos_val)
    {
        return null;
    }

    const { coach } = datos_val; // Coach con sesión
    const actuales_val = preferencias_val ?? preferencias_de(coach); // Preferencias en el formulario
    const revisados_val = datos_val.solicitudes.filter((solicitud_val) => solicitud_val.video.coach === coach.nombre).length; // Revisados por este coach

    // Guarda las preferencias
    function manejar_guardar(evento_val: React.FormEvent<HTMLFormElement>)
    {
        evento_val.preventDefault();
        guardar_preferencias(actuales_val);
        set_preferencias_val(null);
    }

    return (
        <>
            <EncabezadoVista antetitulo="Coach" titulo="Perfil" />
            <div className="stack" style={{ maxWidth: 760 }}>
                <TarjetaPerfil nombre={coach.nombre} correo={coach.correo} foto={coach.foto} etiquetas={[{ texto: 'Coach', destacada: true }, { texto: coach.especialidad || 'Fuerza' }]} />
                <section className="card">
                    <div className="row between wrap" style={{ gap: 12 }}>
                        <div>
                            <p className="card-t" style={{ margin: 0 }}>Código de vínculo</p>
                            <p className="muted small" style={{ margin: '4px 0 0' }}>Compártelo con tus atletas para que te encuentren.</p>
                        </div>
                        <span className="tag neon" style={{ fontSize: 15, letterSpacing: 1 }}>{coach.codigo_vinculo ?? '—'}</span>
                    </div>
                </section>
                <RejillaKpi columnas={3}>
                    <Kpi etiqueta="Clientes" valor={datos_val.clientes.length} />
                    <Kpi etiqueta="Pendientes" valor={datos_val.pendientes} />
                    <Kpi etiqueta="Revisados por ti" valor={revisados_val} />
                </RejillaKpi>
                <form className="card log-form" id="cprefs-form" noValidate onSubmit={manejar_guardar}>
                    <p className="card-t" style={{ margin: 0 }}>Preferencias de notificación</p>
                    {casillas_aviso.map(([clave_val, texto_val]) => (
                        <label key={clave_val} className="check">
                            <input type="checkbox" name={clave_val} checked={actuales_val[clave_val]} onChange={(evento) => set_preferencias_val({ ...actuales_val, [clave_val]: evento.target.checked })} />
                            <span className="check-box"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 7l3.5 3.5L12 4" /></svg></span>
                            {texto_val}
                        </label>
                    ))}
                    <label className="field">
                        <span>Avisar si un cliente lleva sin registrar</span>
                        <span className="select-wrap">
                            <select className="input" name="inactividad" value={actuales_val.inactividad} onChange={(evento) => set_preferencias_val({ ...actuales_val, inactividad: Number(evento.target.value) })}>
                                {dias_inactividad.map((dias_val) => <option key={dias_val} value={dias_val}>{dias_val} días</option>)}
                            </select>
                        </span>
                    </label>
                    <button className="btn btn-primary" type="submit" style={{ width: 'max-content' }}>Guardar ajustes</button>
                </form>
                <FormularioCuenta usuario={coach} />
            </div>
        </>
    );
}
