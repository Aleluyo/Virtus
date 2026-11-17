'use client';

// IMPORTACIONES
import { useCallback, useEffect, useState } from 'react'; // Carga y formulario
import clsx from 'clsx'; // Composición de clases condicionales
import Boton from '@/componentes/ui/Boton'; // Botones de la marca
import CampoFormulario from '@/componentes/ui/CampoFormulario'; // Campos
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { cambiar_estado_vinculo, cargar_vinculos, obtener_mi_codigo, solicitar_vinculo } from '@/servicios/vinculos'; // Vínculos en Supabase
import { sincronizar_coach } from '@/servicios/coach_sincronizacion'; // Recargar atletas del coach al cambiar un vínculo
import type { EstadoVinculo, VinculoVista } from '@/servicios/vinculos'; // Tipos de vínculos

// TIPOS
interface PropsTarjetaVinculos
{
    rol: 'atleta' | 'coach';
    onCambio?: () => void;
}

// VARIABLES
// Textos según quién ve la tarjeta
const textos_rol = {
    atleta: { titulo: 'Tu coach', otro: 'tu coach', campo: 'Código de tu coach', ayuda: 'Comparte tu código con tu coach o escribe el suyo. Cuando la otra persona acepte, verá tus entrenamientos y podrá dejarte mensajes y notas.' },
    coach: { titulo: 'Vincular atletas', otro: 'el atleta', campo: 'Código del atleta', ayuda: 'Comparte tu código con tus atletas o escribe el suyo. Cuando acepten, aparecerán en tu cartera con sus entrenamientos reales.' },
};

// COMPONENTE PRINCIPAL
// Vinculación atleta–coach con código: solicitar, aceptar, rechazar, cancelar y terminar (usa la tabla vinculos y solicitar_vinculo)
export default function TarjetaVinculos({ rol, onCambio }: PropsTarjetaVinculos)
{
    const [codigo_val, set_codigo_val] = useState<string | null>(null); // Código propio
    const [vinculos_val, set_vinculos_val] = useState<VinculoVista[] | null>(null); // Pendientes y activos
    const [codigo_otro, set_codigo_otro] = useState(''); // Código escrito
    const [error_val, set_error_val] = useState(''); // Error visible
    const [ocupado_val, set_ocupado_val] = useState(false); // Petición en curso
    const textos_val = textos_rol[rol]; // Textos del rol

    // Vuelve a leer los vínculos y los datos que dependen de ellos
    const recargar = useCallback(async () =>
    {
        set_vinculos_val(await cargar_vinculos() ?? []);

        if (rol === 'coach')
        {
            await sincronizar_coach();
        }

        onCambio?.();
    }, [rol, onCambio]);

    // Al abrir: código propio y vínculos
    useEffect(() =>
    {
        let vigente_val = true; // Evita actualizar si ya se desmontó

        obtener_mi_codigo().then((codigo_item) => vigente_val && set_codigo_val(codigo_item));
        cargar_vinculos().then((vinculos_item) =>
        {
            if (vigente_val)
            {
                set_vinculos_val(vinculos_item ?? []);
                onCambio?.();
            }
        });

        return () =>
        {
            vigente_val = false;
        };
    }, [onCambio]);

    // Envía la solicitud al dueño del código
    async function solicitar(evento_val: React.FormEvent)
    {
        evento_val.preventDefault();

        if (ocupado_val)
        {
            return;
        }

        set_ocupado_val(true);

        const mensaje_val = await solicitar_vinculo(codigo_otro); // Error o null

        set_ocupado_val(false);

        if (mensaje_val)
        {
            set_error_val(mensaje_val);

            return;
        }

        set_codigo_otro('');
        notificar(`Solicitud enviada. Cuando ${textos_val.otro} la acepte, quedarán vinculados.`);
        await recargar();
    }

    // Acepta, rechaza, cancela o termina un vínculo
    async function cambiar(vinculo_val: VinculoVista, estado_val: EstadoVinculo, pregunta_val?: string)
    {
        if (ocupado_val || (pregunta_val && !confirm(pregunta_val)))
        {
            return;
        }

        set_ocupado_val(true);

        const mensaje_val = await cambiar_estado_vinculo(vinculo_val.id, estado_val); // Error o null

        set_ocupado_val(false);

        if (mensaje_val)
        {
            notificar(mensaje_val, 'aviso');

            return;
        }

        notificar(estado_val === 'activa' ? `Ya estás vinculado con ${vinculo_val.otro_nombre}` : 'Vínculo actualizado');
        await recargar();
    }

    // Copia el código propio
    function copiar()
    {
        if (codigo_val)
        {
            navigator.clipboard?.writeText(codigo_val).then(() => notificar('Código copiado'), () => null);
        }
    }

    const activos_val = (vinculos_val ?? []).filter((vinculo_val) => vinculo_val.estado === 'activa'); // Vínculos activos
    const pendientes_val = (vinculos_val ?? []).filter((vinculo_val) => vinculo_val.estado === 'pendiente'); // Solicitudes

    return (
        <section className="card log-form" aria-labelledby={`vinculos-${rol}`} aria-busy={ocupado_val || vinculos_val === null}>
            <p className="card-t" id={`vinculos-${rol}`} style={{ margin: 0 }}>{textos_val.titulo}</p>
            <p className="muted small" style={{ margin: 0, lineHeight: 1.5 }}>{textos_val.ayuda}</p>

            {activos_val.length ? (
                <ul className="preview-list" aria-label="Vínculos activos">
                    {activos_val.map((vinculo_val) => (
                        <li key={vinculo_val.id}>
                            <span><b>{vinculo_val.otro_nombre}</b> · vinculado</span>
                            <button type="button" className="link-btn small" disabled={ocupado_val} onClick={() => cambiar(vinculo_val, 'finalizada', `¿Terminar el vínculo con ${vinculo_val.otro_nombre}? Dejarán de compartir entrenamientos y mensajes.`)}>Terminar</button>
                        </li>
                    ))}
                </ul>
            ) : null}

            {pendientes_val.length ? (
                <ul className="preview-list" aria-label="Solicitudes pendientes">
                    {pendientes_val.map((vinculo_val) => (
                        <li key={vinculo_val.id}>
                            <span>{vinculo_val.iniciado_por_mi ? <>Esperando a <b>{vinculo_val.otro_nombre}</b></> : <><b>{vinculo_val.otro_nombre}</b> quiere vincularse</>}</span>
                            <span className="row" style={{ gap: 12 }}>
                                {vinculo_val.iniciado_por_mi ? (
                                    <button type="button" className="link-btn small" disabled={ocupado_val} onClick={() => cambiar(vinculo_val, 'finalizada')}>Cancelar</button>
                                ) : (
                                    <>
                                        <button type="button" className="link-btn small" disabled={ocupado_val} onClick={() => cambiar(vinculo_val, 'activa')}>Aceptar</button>
                                        <button type="button" className="link-btn small" disabled={ocupado_val} onClick={() => cambiar(vinculo_val, 'rechazada')}>Rechazar</button>
                                    </>
                                )}
                            </span>
                        </li>
                    ))}
                </ul>
            ) : null}

            <div className="row wrap" style={{ gap: 12, alignItems: 'center' }}>
                <span className="muted small">Tu código:</span>
                <b style={{ fontSize: 20, letterSpacing: '.12em', fontVariantNumeric: 'tabular-nums' }}>{codigo_val ?? '········'}</b>
                {codigo_val ? <Boton variante="fantasma" chico onClick={copiar}>Copiar</Boton> : null}
            </div>

            {rol === 'atleta' && activos_val.length ? null : (
                <form className="row wrap" noValidate onSubmit={solicitar} style={{ alignItems: 'flex-end', gap: 12 }}>
                    <CampoFormulario etiqueta={textos_val.campo}>
                        <input className={clsx('input', error_val && 'is-invalid')} aria-invalid={Boolean(error_val) || undefined} type="text" maxLength={8} autoCapitalize="characters" autoComplete="off" placeholder="AB12CD34" value={codigo_otro} onChange={(evento_val) => { set_error_val(''); set_codigo_otro(evento_val.target.value.toUpperCase()); }} style={{ letterSpacing: '.12em', textTransform: 'uppercase' }} />
                    </CampoFormulario>
                    <Boton type="submit" variante="contorno" disabled={ocupado_val}>{ocupado_val ? 'Enviando…' : 'Enviar solicitud'}</Boton>
                </form>
            )}
            <p className="form-msg" role="status" aria-live="polite">{error_val}</p>
        </section>
    );
}
