'use client';

// IMPORTACIONES
import { useState } from 'react'; // Estado de los formularios
import Link from 'next/link'; // Navegación interna
import clsx from 'clsx'; // Composición de clases condicionales
import Boton from '@/componentes/ui/Boton'; // Botones de la marca
import CampoFormulario, { ConUnidad, Selector } from '@/componentes/ui/CampoFormulario'; // Campos
import EstadoVacio from '@/componentes/ui/EstadoVacio'; // Lista vacía
import { RejillaKpi } from '@/componentes/ui/Kpi'; // Rejilla de indicadores
import ResumenSesion from '@/componentes/entrenamiento/ResumenSesion'; // Indicadores de una sesión
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { guardar_bloque_hyrox } from '@/servicios/hyrox'; // Bloque HYROX en Supabase
import { guardar_carrera, mensaje_carrera_guardada } from '@/servicios/running'; // Carrera rápida
import { calc_calorias, carrera_a_historial, carreras_ordenadas, tipo_desde_titulo } from '@/lib/calculos_running'; // Running
import { mejor_simulacro, tiempo_total } from '@/lib/calculos_hyrox'; // HYROX
import { dia_plan } from '@/lib/calculos_entrenamiento'; // Plan del día
import { clave_fecha, formatear_fecha } from '@/lib/fechas'; // Fechas
import { formatear_tiempo, parsear_tiempo } from '@/lib/formato_tiempo'; // Tiempos
import { crear_uuid } from '@/lib/numeros'; // Ids
import type { UsuarioAtleta } from '@/tipos/dominio'; // Atleta

// TIPOS
interface PropsFormulario
{
    atleta: UsuarioAtleta;
    hoy: Date;
}

interface PropsBloque extends PropsFormulario
{
    titulo: string;
}

// FUNCIONES
// Formulario rápido de salida de running en Hoy (logRunForm + saveRun de legacy)
export function FormularioSalida({ atleta, hoy }: PropsFormulario)
{
    const [campos_val, set_campos_val] = useState({ km: '', tiempo: '', pulso: '' }); // Valores
    const [error_val, set_error_val] = useState({ campo: '', mensaje: '' }); // Error visible
    const ultima_val = carreras_ordenadas(atleta.datos.carreras)[0]; // Carrera más reciente

    // Actualiza un campo y limpia el error
    function cambiar(campo_val: string, valor_val: string)
    {
        set_error_val({ campo: '', mensaje: '' });
        set_campos_val({ ...campos_val, [campo_val]: valor_val });
    }

    // Valida y guarda la salida
    async function manejar_envio(evento_val: React.FormEvent)
    {
        evento_val.preventDefault();

        const km_val = parseFloat(campos_val.km); // Distancia
        const tiempo_val = parsear_tiempo(campos_val.tiempo); // Segundos
        const pulso_val = parseInt(campos_val.pulso, 10) || 0; // Pulso opcional

        if (!(km_val > 0))
        {
            set_error_val({ campo: 'km', mensaje: 'Escribe la distancia en km.' });

            return;
        }

        if (!(tiempo_val > 0))
        {
            set_error_val({ campo: 'tiempo', mensaje: 'Escribe el tiempo como mm:ss o h:mm:ss.' });

            return;
        }

        const [tipo_dia, titulo_dia] = dia_plan(atleta.disciplina, hoy); // Plan de hoy
        const titulo_val = tipo_dia === 'running' ? titulo_dia : 'Salida libre'; // Nombre de la salida
        const metas_val = await guardar_carrera({ id: crear_uuid(), fecha: clave_fecha(hoy), km: km_val, tiempo_seg: tiempo_val, pulso: pulso_val, titulo: titulo_val, tipo: tipo_desde_titulo(titulo_val), calorias: calc_calorias(km_val, atleta.peso), calorias_auto: true, notas: '', sensaciones: 8 }); // Metas cumplidas

        if (!metas_val)
        {
            return;
        }

        notificar(mensaje_carrera_guardada('Salida guardada', metas_val));
    }

    return (
        <div className="two-col">
            <form className="card log-form" id="run-form" noValidate onSubmit={manejar_envio}>
                <p className="card-t" style={{ margin: 0 }}>Registrar salida</p>
                <div className="grid2">
                    <CampoFormulario etiqueta="Distancia">
                        <ConUnidad unidad="km"><input className={clsx('input', error_val.campo === 'km' && 'is-invalid')} aria-invalid={error_val.campo === 'km' || undefined} name="km" type="number" step="0.01" min="0.1" inputMode="decimal" placeholder="8.0" required value={campos_val.km} onChange={(evento_val) => cambiar('km', evento_val.target.value)} /></ConUnidad>
                    </CampoFormulario>
                    <CampoFormulario etiqueta="Tiempo">
                        <input className={clsx('input', error_val.campo === 'tiempo' && 'is-invalid')} aria-invalid={error_val.campo === 'tiempo' || undefined} name="time" type="text" inputMode="numeric" placeholder="42:30" required value={campos_val.tiempo} onChange={(evento_val) => cambiar('tiempo', evento_val.target.value)} />
                    </CampoFormulario>
                </div>
                <CampoFormulario etiqueta="Pulso medio">
                    <ConUnidad unidad="lpm"><input className="input" name="hr" type="number" min="60" max="220" inputMode="numeric" placeholder="152" value={campos_val.pulso} onChange={(evento_val) => cambiar('pulso', evento_val.target.value)} /></ConUnidad>
                </CampoFormulario>
                <p className="form-msg" role="status" aria-live="polite">{error_val.mensaje}</p>
                <Boton type="submit">Guardar salida</Boton>
                <Link className="small muted" href="/atleta/running/registrar">¿Más detalles? Usa el formulario completo →</Link>
            </form>
            <div className="card">
                <p className="card-t">Última salida</p>
                {ultima_val ? (
                    <RejillaKpi columnas={3} style={{ gridTemplateColumns: '1fr' }}><ResumenSesion sesion={carrera_a_historial(ultima_val)} /></RejillaKpi>
                ) : <EstadoVacio>Aún no registras salidas.</EstadoVacio>}
            </div>
        </div>
    );
}

// Formulario rápido de bloque HYROX en Hoy; solo va al historial (logHyroxForm + saveHyrox de legacy)
export function FormularioBloque({ atleta, titulo }: PropsBloque)
{
    const [campos_val, set_campos_val] = useState({ tiempo: '', tipo: titulo, pulso: '' }); // Valores
    const [error_val, set_error_val] = useState(''); // Error visible
    const [guardando_val, set_guardando_val] = useState(false); // Escritura en Supabase en curso
    const mejor_val = mejor_simulacro(atleta.datos.simulacros); // Mejor simulacro completo

    // Valida y guarda el bloque en Supabase; si se guarda, limpia el tiempo y el pulso
    async function manejar_envio(evento_val: React.FormEvent)
    {
        evento_val.preventDefault();

        if (guardando_val)
        {
            return;
        }

        const tiempo_val = parsear_tiempo(campos_val.tiempo); // Segundos

        if (!(tiempo_val > 0))
        {
            set_error_val('Escribe el tiempo como mm:ss o h:mm:ss.');

            return;
        }

        set_guardando_val(true);
        const guardado_val = await guardar_bloque_hyrox(campos_val.tipo, tiempo_val, parseInt(campos_val.pulso, 10) || 0); // Si falla, lo capturado se queda
        set_guardando_val(false);

        if (guardado_val)
        {
            set_campos_val({ ...campos_val, tiempo: '', pulso: '' });
        }
    }

    return (
        <div className="two-col">
            <form className="card log-form" id="hyrox-form" noValidate onSubmit={manejar_envio}>
                <p className="card-t" style={{ margin: 0 }}>Registrar bloque</p>
                <CampoFormulario etiqueta="Tiempo total">
                    <input className={clsx('input', error_val && 'is-invalid')} aria-invalid={Boolean(error_val) || undefined} name="time" type="text" inputMode="numeric" placeholder="38:20" required value={campos_val.tiempo} onChange={(evento_val) => { set_error_val(''); set_campos_val({ ...campos_val, tiempo: evento_val.target.value }); }} />
                </CampoFormulario>
                <CampoFormulario etiqueta="Tipo">
                    <Selector name="tipo" value={campos_val.tipo} onChange={(evento_val) => set_campos_val({ ...campos_val, tipo: evento_val.target.value })}>
                        <option>{titulo}</option>
                        <option>Simulacro completo</option>
                        <option>WOD parcial</option>
                    </Selector>
                </CampoFormulario>
                <CampoFormulario etiqueta="Pulso medio">
                    <ConUnidad unidad="lpm"><input className="input" name="hr" type="number" min="60" max="220" inputMode="numeric" placeholder="160" value={campos_val.pulso} onChange={(evento_val) => set_campos_val({ ...campos_val, pulso: evento_val.target.value })} /></ConUnidad>
                </CampoFormulario>
                <p className="form-msg" role="status" aria-live="polite">{error_val}</p>
                <Boton type="submit" disabled={guardando_val}>{guardando_val ? 'Guardando…' : 'Guardar'}</Boton>
            </form>
            <div className="card">
                <p className="card-t">Tu mejor simulacro</p>
                {mejor_val ? (
                    <div className="stat" style={{ border: 0, padding: 0, background: 'none' }}><b style={{ fontSize: 48 }}>{formatear_tiempo(tiempo_total(mejor_val))}</b><em>{formatear_fecha(mejor_val.fecha)}</em></div>
                ) : <EstadoVacio>Sin simulacros.</EstadoVacio>}
            </div>
        </div>
    );
}
