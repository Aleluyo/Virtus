'use client';

// IMPORTACIONES
import { useState } from 'react'; // Filtro y foto ampliada
import GrupoChips from '@/componentes/ui/GrupoChips'; // Filtro de ángulo
import Modal from '@/componentes/ui/Modal'; // Foto ampliada
import { useUrlsFotos } from '@/servicios/avance'; // URL de cada foto
import { angulos_avance, registros_avance } from '@/lib/calculos_avance'; // Registros por día
import { formatear_fecha_anio } from '@/lib/fechas'; // Fechas
import { formatear_numero } from '@/lib/formato'; // Números
import type { AnguloFoto, FotoProgreso, RegistroPeso } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsLineaTiempoFotos
{
    fotos: readonly FotoProgreso[];
    pesos: readonly RegistroPeso[];
    nombre?: string; // Para el texto alternativo cuando lo ve el coach
    al_quitar?: (foto_val: FotoProgreso) => Promise<boolean>; // Solo el atleta puede quitar
}

// VARIABLES
const opciones_filtro = ['Todas', ...angulos_avance]; // Todas o un solo ángulo

// COMPONENTE PRINCIPAL
// Cada día con sus 4 ángulos y el peso de ese momento; con un ángulo elegido, la secuencia de ese ángulo
export default function LineaTiempoFotos({ fotos, pesos, nombre, al_quitar }: PropsLineaTiempoFotos)
{
    const [filtro_val, set_filtro_val] = useState('Todas'); // Ángulo visible
    const [ampliada_val, set_ampliada_val] = useState<FotoProgreso | null>(null); // Foto abierta
    const [quitando_val, set_quitando_val] = useState(false); // Evita dobles clics
    const registros_val = registros_avance(fotos, pesos); // Días con fotos, del más reciente al más antiguo
    const urls_val = useUrlsFotos(fotos); // URL de cada foto
    const de_quien = nombre ? ` de ${nombre}` : ''; // Texto alternativo

    // Texto alternativo de una foto
    function texto_foto(foto_val: FotoProgreso)
    {
        return `${foto_val.angulo} del ${formatear_fecha_anio(foto_val.fecha)}${de_quien}`;
    }

    // Miniatura que abre la foto en grande
    function miniatura(foto_val: FotoProgreso | undefined, angulo_val: AnguloFoto)
    {
        if (!foto_val)
        {
            return <div className="av-mini av-vacia" key={angulo_val} aria-label={`Sin foto ${angulo_val.toLowerCase()}`}>—</div>;
        }

        return (
            <button type="button" className="av-mini" key={foto_val.id} onClick={() => set_ampliada_val(foto_val)} aria-label={`Ver en grande: ${texto_foto(foto_val)}`}>
                {/* URL firmada de Storage o imagen local; next/image no aporta nada aquí */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {urls_val[foto_val.id] ? <img src={urls_val[foto_val.id]} alt="" /> : <span className="av-hueco">…</span>}
            </button>
        );
    }

    // Quita la foto abierta y cierra el diálogo
    async function quitar()
    {
        if (!ampliada_val || !al_quitar)
        {
            return;
        }

        set_quitando_val(true);
        const correcto_val = await al_quitar(ampliada_val); // Fila y archivo
        set_quitando_val(false);

        if (correcto_val)
        {
            set_ampliada_val(null);
        }
    }

    if (!registros_val.length)
    {
        return (
            <section className="card">
                <p className="card-t">Línea de tiempo</p>
                <p className="empty" style={{ padding: 0 }}>{nombre ? `${nombre} aún no ha subido fotos de avance.` : 'Aún no has subido fotos. Empieza con tu primer registro.'}</p>
            </section>
        );
    }

    const angulo_filtro = filtro_val === 'Todas' ? null : (filtro_val as AnguloFoto); // Ángulo elegido
    const secuencia_val = angulo_filtro ? registros_val.filter((registro_val) => registro_val.fotos[angulo_filtro]).reverse() : []; // De la más antigua a la más reciente

    return (
        <section className="card">
            <div className="row between wrap" style={{ marginBottom: 16 }}>
                <p className="card-t" style={{ margin: 0 }}>Línea de tiempo</p>
                <GrupoChips chico opciones={opciones_filtro} valor={filtro_val} etiqueta_aria="Filtrar por ángulo" al_cambiar={set_filtro_val} />
            </div>
            {angulo_filtro ? (
                secuencia_val.length ? (
                    <div className="av-secuencia">
                        {secuencia_val.map((registro_val) => (
                            <figure key={registro_val.fecha}>
                                {miniatura(registro_val.fotos[angulo_filtro], angulo_filtro)}
                                <figcaption>{formatear_fecha_anio(registro_val.fecha)}{registro_val.peso !== null ? ` · ${formatear_numero(registro_val.peso, 1)} kg` : ''}</figcaption>
                            </figure>
                        ))}
                    </div>
                ) : <p className="empty" style={{ padding: 0 }}>No hay fotos de este ángulo.</p>
            ) : (
                <div className="av-tabla" role="table" aria-label="Fotos por día">
                    <div className="av-fila av-cabecera" role="row">
                        <span role="columnheader">Día</span>
                        {angulos_avance.map((angulo_val) => <span role="columnheader" key={angulo_val}>{angulo_val}</span>)}
                    </div>
                    {registros_val.map((registro_val) => (
                        <div className="av-fila" role="row" key={registro_val.fecha}>
                            <span className="av-dia" role="cell">
                                <b>{formatear_fecha_anio(registro_val.fecha)}</b>
                                <span className="muted small">{registro_val.peso !== null ? `${formatear_numero(registro_val.peso, 1)} kg` : 'Sin pesaje'}</span>
                            </span>
                            {angulos_avance.map((angulo_val) => <span role="cell" key={angulo_val}>{miniatura(registro_val.fotos[angulo_val], angulo_val)}</span>)}
                        </div>
                    ))}
                </div>
            )}
            {ampliada_val ? (
                <Modal id_titulo="titulo-foto-avance" al_cerrar={() => set_ampliada_val(null)}>
                    <div className="modal-card av-modal">
                        <div className="row between">
                            <h2 id="titulo-foto-avance" style={{ fontSize: 22 }}>{ampliada_val.angulo}</h2>
                            <button type="button" className="link-btn" onClick={() => set_ampliada_val(null)}>Cerrar</button>
                        </div>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {urls_val[ampliada_val.id] ? <img src={urls_val[ampliada_val.id]} alt={texto_foto(ampliada_val)} /> : <div className="av-hueco">Cargando…</div>}
                        <p className="muted small">{formatear_fecha_anio(ampliada_val.fecha)}{ampliada_val.nota ? ` · «${ampliada_val.nota}»` : ''}</p>
                        {al_quitar ? <button type="button" className="link-btn small del" disabled={quitando_val} onClick={quitar}>{quitando_val ? 'Quitando…' : 'Quitar esta foto'}</button> : null}
                    </div>
                </Modal>
            ) : null}
        </section>
    );
}
