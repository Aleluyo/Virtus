'use client';

// IMPORTACIONES
import { useState } from 'react'; // Ángulo, fechas y modo elegidos
import GrupoChips from '@/componentes/ui/GrupoChips'; // Ángulo y modo
import { Selector } from '@/componentes/ui/CampoFormulario'; // Fechas
import { useUrlsFotos } from '@/servicios/avance'; // URL de cada foto
import { angulos_avance, cambio_entre, comparacion_inicial, fechas_con_angulo } from '@/lib/calculos_avance'; // Comparación
import { formatear_fecha_anio } from '@/lib/fechas'; // Fechas
import { formatear_numero, plural } from '@/lib/formato'; // Números
import type { AnguloFoto, FotoProgreso, RegistroPeso } from '@/tipos/dominio'; // Tipos de dominio

// TIPOS
interface PropsComparadorFotos
{
    fotos: readonly FotoProgreso[];
    pesos: readonly RegistroPeso[];
    nombre?: string; // Para el texto alternativo cuando lo ve el coach
}

interface PropsPanelFoto
{
    url: string | undefined;
    texto: string;
    etiqueta: string;
}

// VARIABLES
const modos_vista = [['lado', 'Lado a lado'], ['deslizar', 'Deslizar']] as const; // Formas de comparar

// FUNCIONES
// Foto con su etiqueta, o un hueco mientras llega la URL
function PanelFoto({ url, texto, etiqueta }: PropsPanelFoto)
{
    return (
        <figure className="av-panel">
            {/* URL firmada de Storage o imagen local; next/image no aporta nada aquí */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {url ? <img src={url} alt={texto} /> : <div className="av-hueco" aria-label={texto}>Cargando…</div>}
            <figcaption>{etiqueta}</figcaption>
        </figure>
    );
}

// Diferencia de peso con signo, o un guion si falta un pesaje
function texto_diferencia(diferencia_val: number | null)
{
    if (diferencia_val === null)
    {
        return '—';
    }

    return diferencia_val === 0 ? 'Sin cambio' : `${diferencia_val > 0 ? '+' : '−'}${formatear_numero(Math.abs(diferencia_val), 1)} kg`;
}

// COMPONENTE PRINCIPAL
// Antes y después del mismo ángulo: lado a lado o con una barra que descubre la foto nueva
export default function ComparadorFotos({ fotos, pesos, nombre }: PropsComparadorFotos)
{
    const con_pares = angulos_avance.filter((angulo_val) => fechas_con_angulo(fotos, angulo_val).length >= 2); // Ángulos comparables
    const [angulo_elegido, set_angulo_elegido] = useState<AnguloFoto | null>(null); // null = el primero comparable
    const [fechas_elegidas, set_fechas_elegidas] = useState<{ angulo: AnguloFoto; antes: string; despues: string } | null>(null); // Fechas cambiadas a mano
    const [modo_val, set_modo_val] = useState<'lado' | 'deslizar'>('lado'); // Forma de comparar
    const [corte_val, set_corte_val] = useState(50); // Posición de la barra (%)
    const angulo_val = angulo_elegido && con_pares.includes(angulo_elegido) ? angulo_elegido : con_pares[0]; // Ángulo visible
    const fechas_val = angulo_val ? fechas_con_angulo(fotos, angulo_val) : []; // Días con ese ángulo
    const inicial_val = angulo_val ? comparacion_inicial(fotos, angulo_val) : null; // Primera contra última
    const par_val = fechas_elegidas && fechas_elegidas.angulo === angulo_val && fechas_val.includes(fechas_elegidas.antes) && fechas_val.includes(fechas_elegidas.despues) ? fechas_elegidas : inicial_val; // Fechas a comparar
    const foto_antes = par_val ? fotos.find((foto_val) => foto_val.angulo === angulo_val && foto_val.fecha === par_val.antes) : undefined; // Foto "antes"
    const foto_despues = par_val ? fotos.find((foto_val) => foto_val.angulo === angulo_val && foto_val.fecha === par_val.despues) : undefined; // Foto "después"
    const urls_val = useUrlsFotos([foto_antes, foto_despues].filter((foto_val): foto_val is FotoProgreso => Boolean(foto_val))); // URL de las dos fotos

    if (!angulo_val || !par_val || !foto_antes || !foto_despues)
    {
        return (
            <section className="card">
                <p className="card-t">Antes y después</p>
                <p className="empty" style={{ padding: 0 }}>Necesitas fotos del mismo ángulo en dos días distintos para comparar. Sube tu siguiente registro en unas semanas.</p>
            </section>
        );
    }

    const par_actual = par_val; // Par no nulo para los manejadores
    const cambio_val = cambio_entre(par_actual.antes, par_actual.despues, pesos); // Tiempo y peso entre los dos días
    const de_quien = nombre ? ` de ${nombre}` : ''; // Texto alternativo
    const texto_antes = `${angulo_val} del ${formatear_fecha_anio(par_actual.antes)}${de_quien}`; // Alt de la foto vieja
    const texto_despues = `${angulo_val} del ${formatear_fecha_anio(par_actual.despues)}${de_quien}`; // Alt de la foto nueva

    // Cambia una de las dos fechas sin perder la otra
    function elegir_fecha(lado_val: 'antes' | 'despues', fecha_val: string)
    {
        set_fechas_elegidas({ angulo: angulo_val, antes: par_actual.antes, despues: par_actual.despues, [lado_val]: fecha_val });
    }

    return (
        <section className="card">
            <div className="row between wrap" style={{ marginBottom: 16 }}>
                <p className="card-t" style={{ margin: 0 }}>Antes y después</p>
                <GrupoChips chico opciones={modos_vista} valor={modo_val} etiqueta_aria="Forma de comparar" al_cambiar={(valor_nuevo) => set_modo_val(valor_nuevo as 'lado' | 'deslizar')} />
            </div>
            <div style={{ marginBottom: 14 }}>
                <GrupoChips chico opciones={con_pares} valor={angulo_val} etiqueta_aria="Ángulo a comparar" al_cambiar={(valor_nuevo) => set_angulo_elegido(valor_nuevo as AnguloFoto)} />
            </div>
            <div className="grid2" style={{ marginBottom: 16 }}>
                <label className="field"><span className="legend">Antes</span>
                    <Selector aria-label="Fecha de antes" value={par_actual.antes} onChange={(evento_val) => elegir_fecha('antes', evento_val.target.value)}>
                        {fechas_val.filter((fecha_val) => fecha_val < par_actual.despues).map((fecha_val) => <option key={fecha_val} value={fecha_val}>{formatear_fecha_anio(fecha_val)}</option>)}
                    </Selector>
                </label>
                <label className="field"><span className="legend">Después</span>
                    <Selector aria-label="Fecha de después" value={par_actual.despues} onChange={(evento_val) => elegir_fecha('despues', evento_val.target.value)}>
                        {fechas_val.filter((fecha_val) => fecha_val > par_actual.antes).map((fecha_val) => <option key={fecha_val} value={fecha_val}>{formatear_fecha_anio(fecha_val)}</option>)}
                    </Selector>
                </label>
            </div>
            {modo_val === 'lado' ? (
                <div className="av-lado">
                    <PanelFoto url={urls_val[foto_antes.id]} texto={texto_antes} etiqueta={`Antes · ${formatear_fecha_anio(par_actual.antes)}`} />
                    <PanelFoto url={urls_val[foto_despues.id]} texto={texto_despues} etiqueta={`Después · ${formatear_fecha_anio(par_actual.despues)}`} />
                </div>
            ) : (
                <div className="av-deslizar">
                    <div className="av-capas">
                        {/* URL firmada de Storage o imagen local; next/image no aporta nada aquí */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {urls_val[foto_despues.id] ? <img src={urls_val[foto_despues.id]} alt={texto_despues} /> : <div className="av-hueco">Cargando…</div>}
                        {/* La foto de antes va encima, recortada hasta la barra */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {urls_val[foto_antes.id] ? <img className="av-encima" src={urls_val[foto_antes.id]} alt={texto_antes} style={{ clipPath: `inset(0 ${100 - corte_val}% 0 0)` }} /> : null}
                        <span className="av-linea" style={{ left: `${corte_val}%` }} aria-hidden="true" />
                        <span className="av-marca av-marca-izq">Antes</span>
                        <span className="av-marca av-marca-der">Después</span>
                    </div>
                    <input className="av-rango" type="range" min={0} max={100} value={corte_val} aria-label="Mover la barra entre antes y después" onChange={(evento_val) => set_corte_val(Number(evento_val.target.value))} />
                </div>
            )}
            <div className="av-resumen">
                <div><span className="muted small">Tiempo</span><b>{cambio_val.dias} {plural(cambio_val.dias, 'día', 'días')}</b></div>
                <div><span className="muted small">Peso antes</span><b>{cambio_val.peso_antes !== null ? `${formatear_numero(cambio_val.peso_antes, 1)} kg` : '—'}</b></div>
                <div><span className="muted small">Peso después</span><b>{cambio_val.peso_despues !== null ? `${formatear_numero(cambio_val.peso_despues, 1)} kg` : '—'}</b></div>
                <div><span className="muted small">Cambio</span><b>{texto_diferencia(cambio_val.diferencia_kg)}</b></div>
            </div>
        </section>
    );
}
