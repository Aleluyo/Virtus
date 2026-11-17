'use client';

// IMPORTACIONES
import { useCuenta } from '@/estado/useCuenta'; // Cuenta activa

// TIPOS
export type ClaveImportado = (typeof claves_importado)[number];

// VARIABLES
// Marcas de "datos locales ya subidos" de cada módulo (correo → true). eliminar_cuenta las recorre todas.
export const claves_importado = ['virtus.fuerza.importado', 'virtus.running.importado', 'virtus.hyrox.importado'] as const;

// FUNCIONES
// Correos marcados en una clave; vacío si no hay almacenamiento o el valor está dañado
function leer_marcas(clave_val: ClaveImportado): Record<string, boolean>
{
    if (typeof window === 'undefined')
    {
        return {};
    }

    try
    {
        return JSON.parse(window.localStorage.getItem(clave_val) ?? '{}') as Record<string, boolean>;
    }
    catch
    {
        return {};
    }
}

// Guarda las marcas; sin almacenamiento no se marca y la importación se reintenta en la próxima carga
function guardar_marcas(clave_val: ClaveImportado, marcas_val: Record<string, boolean>)
{
    try
    {
        window.localStorage.setItem(clave_val, JSON.stringify(marcas_val));
    }
    catch
    {
        // Sin almacenamiento disponible
    }
}

// ¿Este correo ya subió sus datos locales del módulo?
export function ya_importado(clave_val: ClaveImportado, correo_val: string)
{
    return leer_marcas(clave_val)[correo_val] === true;
}

// Marca que el correo ya subió sus datos locales del módulo
export function marcar_importado(clave_val: ClaveImportado, correo_val: string)
{
    const marcas_val = leer_marcas(clave_val); // Marcas previas

    marcas_val[correo_val] = true;
    guardar_marcas(clave_val, marcas_val);
}

// Quita el correo de todas las marcas: si alguien se vuelve a registrar con él, empieza de cero
export function olvidar_importado(correo_val: string)
{
    for (const clave_val of claves_importado)
    {
        const marcas_val = leer_marcas(clave_val); // Marcas de este módulo

        if (correo_val in marcas_val)
        {
            delete marcas_val[correo_val];
            guardar_marcas(clave_val, marcas_val);
        }
    }
}

// ¿La cuenta que pidió la carga sigue abierta? Si entró otra, las lecturas ya usaron la sesión nueva
// (la RLS devuelve listas vacías) y no deben escribirse en la cuenta anterior.
export function sigue_activa(correo_val: string)
{
    return useCuenta.getState().correo_activo === correo_val;
}

// Una sola carga a la vez por cuenta. Cada carga recibe el correo con el que empezó y escribe solo en esa cuenta:
// si en medio se cierra la sesión y entra otra persona, la carga vieja no toca sus datos ni bloquea la suya.
export function una_carga_por_cuenta(cargas_val: Map<string, Promise<boolean>>,
    cargar_val: (correo_val: string) => Promise<boolean>
)
{
    const correo_val = useCuenta.getState().correo_activo; // Cuenta que pide la carga

    if (!correo_val)
    {
        return Promise.resolve(false);
    }

    const en_curso_val = cargas_val.get(correo_val); // Carga de esta misma cuenta, si ya hay una

    if (en_curso_val)
    {
        return en_curso_val;
    }

    const nueva_val = cargar_val(correo_val).finally(() =>
    {
        cargas_val.delete(correo_val);
    }); // Carga nueva

    cargas_val.set(correo_val, nueva_val);

    return nueva_val;
}
