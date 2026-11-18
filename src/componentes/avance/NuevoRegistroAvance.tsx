'use client';

// IMPORTACIONES
import { useState } from 'react'; // Fecha, peso y estado de cada casilla
import clsx from 'clsx'; // Composición de clases condicionales
import Boton from '@/componentes/ui/Boton'; // Botones de la marca
import { ConUnidad } from '@/componentes/ui/CampoFormulario'; // Campo con unidad
import { guardar_foto_avance, registrar_pesaje_avance, useUrlsFotos } from '@/servicios/avance'; // Fotos y pesaje
import { angulos_avance } from '@/lib/calculos_avance'; // Los 4 ángulos
import { clave_fecha } from '@/lib/fechas'; // Fechas
import { formatear_numero } from '@/lib/formato'; // Números
import type { AnguloFoto, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsNuevoRegistroAvance
{
    atleta: UsuarioAtleta;
    hoy: Date;
}

// VARIABLES
const consejos_foto = ['Misma luz y mismo lugar cada vez.', 'El celular a la altura del pecho y a unos 2 metros.', 'A la misma hora, de preferencia en ayunas.'] as const;

// Indicación de cada ángulo debajo de la silueta
const guia_angulo: Record<AnguloFoto, string> = {
    Frontal: 'De frente, brazos relajados',
    'Perfil izquierdo': 'Tu lado izquierdo a la cámara',
    'Perfil derecho': 'Tu lado derecho a la cámara',
    Espalda: 'De espaldas, brazos relajados',
};

// COMPONENTE PRINCIPAL
// Registro de un día: una casilla por ángulo (sube o reemplaza al momento) y el peso de ese día
export default function NuevoRegistroAvance({ atleta, hoy }: PropsNuevoRegistroAvance)
{
    const hoy_clave = clave_fecha(hoy); // Fecha máxima
    const [fecha_val, set_fecha_val] = useState(hoy_clave); // Día del registro
    const [subiendo_val, set_subiendo_val] = useState<AnguloFoto | null>(null); // Casilla en proceso
    const [errores_val, set_errores_val] = useState<Partial<Record<AnguloFoto, string>>>({}); // Error por casilla
    const [peso_val, set_peso_val] = useState(''); // Peso capturado
    const [error_peso, set_error_peso] = useState(''); // Error del peso
    const fotos_dia = angulos_avance.map((angulo_val) => atleta.datos.fotos.find((foto_val) => foto_val.fecha === fecha_val && foto_val.angulo === angulo_val)); // Foto de cada ángulo ese día
    const urls_val = useUrlsFotos(fotos_dia.filter((foto_val) => foto_val !== undefined)); // Miniaturas
    const pesaje_dia = atleta.datos.pesos.find((pesaje_val) => pesaje_val.fecha === fecha_val); // Peso ya registrado ese día
    const hechas_val = fotos_dia.filter(Boolean).length; // Ángulos listos

    // Sube la foto elegida para un ángulo
    async function subir(angulo_val: AnguloFoto, evento_val: React.ChangeEvent<HTMLInputElement>)
    {
        const archivo_val = evento_val.target.files?.[0]; // Foto elegida
        evento_val.target.value = '';

        if (!archivo_val)
        {
            return;
        }

        set_subiendo_val(angulo_val);
        const error_val = await guardar_foto_avance(atleta, archivo_val, angulo_val, fecha_val); // '' si salió bien
        set_subiendo_val(null);
        set_errores_val((previos_val) => ({ ...previos_val, [angulo_val]: error_val }));
    }

    // Valida y guarda el peso del día
    async function guardar_peso(evento_val: React.FormEvent)
    {
        evento_val.preventDefault();

        const kg_val = parseFloat(peso_val); // Peso capturado

        if (!(kg_val >= 30 && kg_val <= 250))
        {
            set_error_peso('Revisa el peso (30 a 250 kg).');

            return;
        }

        set_error_peso('');

        if (await registrar_pesaje_avance(atleta, fecha_val, kg_val))
        {
            set_peso_val('');
        }
    }

    return (
        <section className="card">
            <div className="row between wrap" style={{ marginBottom: 6 }}>
                <p className="card-t" style={{ margin: 0 }}>Nuevo registro</p>
                <span className={clsx('tag', hechas_val === angulos_avance.length && 'neon')}>{hechas_val} de {angulos_avance.length} fotos</span>
            </div>
            <p className="muted small" style={{ marginBottom: 16 }}>Sube las 4 fotos el mismo día. Si vuelves a subir un ángulo, se reemplaza.{atleta.datos.fotos.length ? '' : ' Tu coach las verá en tu ficha.'}</p>
            <div className="row wrap" style={{ marginBottom: 18, alignItems: 'flex-end' }}>
                <label className="field" style={{ minWidth: 180 }}>
                    <span className="legend">Día de las fotos</span>
                    <input className="input" type="date" max={hoy_clave} value={fecha_val} onChange={(evento_val) => evento_val.target.value && set_fecha_val(evento_val.target.value > hoy_clave ? hoy_clave : evento_val.target.value)} />
                </label>
                <form className="row wrap" noValidate onSubmit={guardar_peso} style={{ alignItems: 'flex-end' }}>
                    <label className="field" style={{ width: 150 }}>
                        <span className="legend">Peso de ese día</span>
                        <ConUnidad unidad="kg"><input className={clsx('input', error_peso && 'is-invalid')} aria-invalid={Boolean(error_peso) || undefined} type="number" step="0.1" min="30" max="250" inputMode="decimal" placeholder={pesaje_dia ? formatear_numero(pesaje_dia.kg, 1) : formatear_numero(atleta.peso, 1)} value={peso_val} onChange={(evento_val) => { set_error_peso(''); set_peso_val(evento_val.target.value); }} /></ConUnidad>
                    </label>
                    <Boton variante="fantasma" chico type="submit" disabled={!peso_val}>{pesaje_dia ? 'Actualizar peso' : 'Guardar peso'}</Boton>
                </form>
            </div>
            <p className="form-msg" role="status" aria-live="polite">{error_peso}</p>
            <div className="av-casillas">
                {angulos_avance.map((angulo_val, indice_val) =>
                {
                    const foto_val = fotos_dia[indice_val]; // Foto de este ángulo ese día
                    const url_val = foto_val ? urls_val[foto_val.id] : undefined; // Miniatura

                    return (
                        <div className={clsx('av-casilla', foto_val && 'lista')} key={angulo_val}>
                            <div className="av-casilla-img">
                                {/* URL firmada de Storage o imagen local; next/image no aporta nada aquí */}
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                {url_val ? <img src={url_val} alt={`${angulo_val} del día elegido`} /> : <span className={clsx('av-silueta', `av-silueta-${indice_val}`)} aria-hidden="true" />}
                                {subiendo_val === angulo_val ? <span className="av-subiendo">Subiendo…</span> : null}
                            </div>
                            <b>{angulo_val}</b>
                            <span className="muted small">{guia_angulo[angulo_val]}</span>
                            <label className={clsx('btn btn-sm photo-btn', foto_val ? 'btn-ghost' : 'btn-outline')} aria-disabled={subiendo_val !== null}>
                                {foto_val ? 'Reemplazar' : 'Subir foto'}
                                <input type="file" accept="image/jpeg,image/png,image/webp" title={`Subir foto ${angulo_val.toLowerCase()}`} aria-label={`Subir foto ${angulo_val.toLowerCase()}`} disabled={subiendo_val !== null} onChange={(evento_val) => void subir(angulo_val, evento_val)} />
                            </label>
                            {errores_val[angulo_val] ? <p className="form-msg small" role="alert" style={{ color: 'var(--color-peligro)' }}>{errores_val[angulo_val]}</p> : null}
                        </div>
                    );
                })}
            </div>
            <ul className="av-consejos">
                {consejos_foto.map((consejo_val) => <li key={consejo_val}>{consejo_val}</li>)}
            </ul>
        </section>
    );
}
