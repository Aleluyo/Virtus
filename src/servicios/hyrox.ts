'use client';

// IMPORTACIONES
import { useInterfazHyrox } from '@/estado/useInterfazHyrox'; // Categoría elegida
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { modificar_activo } from '@/servicios/cuenta'; // Escritura del usuario activo
import { crear_simulacro } from '@/lib/calculos_hyrox'; // Fábrica de simulacros
import { crear_id } from '@/lib/numeros'; // Ids
import type { Simulacro, UsuarioAtleta } from '@/tipos/dominio'; // Tipos de dominio

// FUNCIONES
// Guarda un simulacro en la cuenta del atleta y cambia a su categoría (submitModal de legacy, ahora persistente)
export function guardar_simulacro(datos_val: Omit<Simulacro, 'id'>)
{
    const simulacro_val = crear_simulacro(datos_val); // Simulacro validado y completo

    modificar_activo<UsuarioAtleta>((copia_val) =>
    {
        copia_val.datos.simulacros.push({ ...simulacro_val, id: crear_id('s') });
    });
    useInterfazHyrox.setState({ categoria: datos_val.categoria });
    notificar('Simulacro guardado correctamente');
}
