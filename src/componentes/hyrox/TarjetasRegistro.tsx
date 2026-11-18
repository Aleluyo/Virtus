'use client';

// IMPORTACIONES
import clsx from 'clsx'; // Composición de clases condicionales
import FiguraEstacion from '@/componentes/hyrox/FiguraEstacion'; // Figura animada de la estación
import { escena_estacion } from '@/datos/figuras_hyrox'; // Escena de cada estación
import { formatear_ritmo, parsear_tiempo } from '@/lib/formato_tiempo'; // Tiempos

// TIPOS
interface PropsTiempoDeslizable
{
    id: string;
    etiqueta: string;
    ayuda?: string; // Texto del ícono de información
    segundos: number | null; // null = sin capturar
    minimo: number;
    maximo: number;
    invalido?: boolean;
    al_cambiar: (segundos_val: number | null) => void;
}

interface PropsTarjetaEstacion
{
    numero: number;
    nombre: string;
    detalle: string; // Peso o distancia de la estación
    nota_coach?: string; // Última indicación del coach
    texto: string; // Tiempo capturado (mm:ss) o vacío
    invalido?: boolean;
    al_cambiar: (texto_val: string) => void;
}

interface PropsTarjetaCarrera
{
    ritmo: number | null; // Ritmo medio en segundos por km
    roxzone: number | null; // Roxzone total en segundos
    al_cambiar_ritmo: (segundos_val: number | null) => void;
    al_cambiar_roxzone: (segundos_val: number | null) => void;
}

// FUNCIONES
// Segundos de un texto mm:ss; null si está vacío o no es válido
export function segundos_de(texto_val: string)
{
    const segundos_val = texto_val.trim() ? parsear_tiempo(texto_val) : NaN; // Segundos capturados

    return Number.isFinite(segundos_val) && segundos_val > 0 ? segundos_val : null;
}

// Segundos a texto m:ss para el formulario; 0 o null queda vacío
function texto_de(segundos_val: number | null)
{
    return segundos_val && segundos_val > 0 ? formatear_ritmo(segundos_val) : '';
}

// COMPONENTES
// Ícono de información con su texto como ayuda
function IconoInfo({ texto }: { texto: string })
{
    return (
        <span className="reg-info" title={texto} aria-label={texto} role="img">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.4" /><line x1="8" y1="7" x2="8" y2="11.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /><circle cx="8" cy="4.6" r="1" fill="currentColor" /></svg>
        </span>
    );
}

// Tiempo con valor grande, deslizador entre mínimo y máximo y campos MIN : SEG sincronizados
export function TiempoDeslizable({ id, etiqueta, ayuda, segundos, minimo, maximo, invalido, al_cambiar }: PropsTiempoDeslizable)
{
    const valor_val = Math.min(Math.max(segundos ?? minimo, minimo), maximo); // Posición del deslizador
    const minutos_txt = segundos === null ? '' : String(Math.floor(segundos / 60)); // Campo MIN
    const segundos_txt = segundos === null ? '' : String(Math.round(segundos % 60)); // Campo SEG

    // Recompone el tiempo desde los campos MIN y SEG; ambos vacíos lo borran
    function cambiar_campos(minutos_nuevo: string, segundos_nuevo: string)
    {
        if (minutos_nuevo === '' && segundos_nuevo === '')
        {
            al_cambiar(null);

            return;
        }

        const minutos_val = Math.max(0, Math.floor(Number(minutos_nuevo) || 0)); // Minutos enteros
        const resto_val = Math.min(59, Math.max(0, Math.floor(Number(segundos_nuevo) || 0))); // Segundos de 0 a 59

        al_cambiar(minutos_val * 60 + resto_val || null);
    }

    return (
        <div className={clsx('reg-tiempo', invalido && 'is-invalid')}>
            <div className="reg-label">{etiqueta}:{ayuda ? <IconoInfo texto={ayuda} /> : null}</div>
            <div className="reg-valor">{segundos === null ? '--:--' : formatear_ritmo(segundos)}</div>
            <input
                className="reg-range"
                type="range"
                min={minimo}
                max={maximo}
                step={5}
                value={valor_val}
                aria-label={etiqueta}
                aria-valuetext={segundos === null ? 'Sin capturar' : formatear_ritmo(segundos)}
                style={{ '--v': `${segundos === null ? 0 : (valor_val - minimo) / (maximo - minimo) * 100}%` } as React.CSSProperties}
                onChange={(evento) => al_cambiar(Number(evento.target.value) || null)}
            />
            <div className="reg-limites"><span>{formatear_ritmo(minimo)}</span><span>{formatear_ritmo(maximo)}</span></div>
            <div className="reg-mmss">
                <label htmlFor={`${id}-min`}>Min:</label>
                <input id={`${id}-min`} className="reg-campo" type="number" inputMode="numeric" min={0} max={99} placeholder="0" value={minutos_txt} aria-invalid={invalido || undefined} onChange={(evento) => cambiar_campos(evento.target.value, segundos_txt)} />
                <span className="reg-sep" aria-hidden="true">:</span>
                <label htmlFor={`${id}-seg`}>Seg:</label>
                <input id={`${id}-seg`} className="reg-campo" type="number" inputMode="numeric" min={0} max={59} placeholder="0" value={segundos_txt} aria-invalid={invalido || undefined} onChange={(evento) => cambiar_campos(minutos_txt, evento.target.value)} />
            </div>
        </div>
    );
}

// Tarjeta de una estación: figura animada a la izquierda y tiempo de estación a la derecha
export function TarjetaEstacion({ numero, nombre, detalle, nota_coach, texto, invalido, al_cambiar }: PropsTarjetaEstacion)
{
    return (
        <div className={clsx('reg-card', invalido && 'is-invalid')}>
            <div className="reg-visual"><FiguraEstacion escena={escena_estacion[numero]} etiqueta={`Figura animada: ${nombre}`} /></div>
            <div className="reg-panel">
                <div className="reg-head">
                    <span className="reg-num">{numero}</span>
                    <span className="reg-name">{nombre}</span>
                    <IconoInfo texto={detalle} />
                </div>
                <div className="reg-sub">{detalle}</div>
                {nota_coach ? <div className="reg-sub reg-coach">Coach: {nota_coach}</div> : null}
                <TiempoDeslizable id={`estacion-${numero}`} etiqueta="Tiempo de estación" segundos={segundos_de(texto)} minimo={0} maximo={600} invalido={invalido} al_cambiar={(segundos_val) => al_cambiar(texto_de(segundos_val))} />
            </div>
        </div>
    );
}

// Tarjeta de carrera: ritmo medio por km y Roxzone total, con la figura corriendo
export function TarjetaCarrera({ ritmo, roxzone, al_cambiar_ritmo, al_cambiar_roxzone }: PropsTarjetaCarrera)
{
    return (
        <div className="reg-card">
            <div className="reg-visual"><FiguraEstacion escena="carrera" etiqueta="Figura animada: carrera" /></div>
            <div className="reg-panel">
                <TiempoDeslizable id="ritmo-carrera" etiqueta="Ritmo prom. de carrera" ayuda="Ritmo medio por km; se aplica a los 8 km" segundos={ritmo} minimo={180} maximo={900} al_cambiar={al_cambiar_ritmo} />
                <TiempoDeslizable id="roxzone-total" etiqueta="Roxzone total" ayuda="Suma de las 8 transiciones; se reparte a partes iguales" segundos={roxzone} minimo={0} maximo={720} al_cambiar={al_cambiar_roxzone} />
            </div>
        </div>
    );
}
