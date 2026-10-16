// IMPORTACIONES
import clsx from 'clsx'; // Composición de clases condicionales

// TIPOS
interface PropsGrupoChips
{
    opciones: readonly string[] | readonly (readonly [string, string])[];
    valor: string;
    etiqueta_aria: string;
    chico?: boolean;
    al_cambiar: (valor_nuevo: string) => void;
}

// COMPONENTE PRINCIPAL
// Botones de filtro con forma de chip (.chips de legacy)
export default function GrupoChips({ opciones, valor, etiqueta_aria, chico, al_cambiar }: PropsGrupoChips)
{
    return (
        <div className={clsx('chips', chico && 'sm')} role="group" aria-label={etiqueta_aria}>
            {opciones.map((opcion) =>
            {
                const [valor_opcion, texto_opcion] = typeof opcion === 'string' ? [opcion, opcion] : opcion; // Valor y texto visibles

                return (
                    <button
                        key={valor_opcion}
                        type="button"
                        className={clsx(valor === valor_opcion && 'on')}
                        aria-pressed={valor === valor_opcion}
                        onClick={() => al_cambiar(valor_opcion)}
                    >
                        {texto_opcion}
                    </button>
                );
            })}
        </div>
    );
}
