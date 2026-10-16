// IMPORTACIONES
import clsx from 'clsx'; // Composición de clases condicionales

// TIPOS
interface PropsGrupoPildoras
{
    nombre: string;
    opciones: readonly string[] | readonly (readonly [string, string])[];
    valor?: string;
    valor_inicial?: string;
    plano?: boolean;
    al_cambiar?: (valor_nuevo: string) => void;
}

// FUNCIONES
// Normaliza una opción a [valor, texto]
function par_opcion(opcion: string | readonly [string, string])
{
    return typeof opcion === 'string' ? [opcion, opcion] : opcion;
}

// COMPONENTE PRINCIPAL
// Radios con forma de píldora (.pills de legacy); controlado con valor o libre con valor_inicial
export default function GrupoPildoras({ nombre, opciones, valor, valor_inicial, plano, al_cambiar }: PropsGrupoPildoras)
{
    return (
        <div className={clsx('pills', plano && 'flat')}>
            {opciones.map((opcion) =>
            {
                const [valor_opcion, texto_opcion] = par_opcion(opcion); // Valor y texto visibles

                return (
                    <label key={valor_opcion} className="pill">
                        <input
                            type="radio"
                            name={nombre}
                            value={valor_opcion}
                            checked={valor === undefined ? undefined : valor === valor_opcion}
                            defaultChecked={valor === undefined ? valor_inicial === valor_opcion : undefined}
                            onChange={() => al_cambiar?.(valor_opcion)}
                        />
                        <span>{texto_opcion}</span>
                    </label>
                );
            })}
        </div>
    );
}
