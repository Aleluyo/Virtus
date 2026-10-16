'use client';

// IMPORTACIONES
import { useState } from 'react'; // Fecha fija durante la vida del componente
import { obtener_hoy } from '@/lib/fechas'; // Hoy a medianoche

// COMPONENTE PRINCIPAL
// Hoy a medianoche, calculado una vez por componente (TODAY de legacy)
export function useHoy()
{
    const [hoy_val] = useState(obtener_hoy); // Fecha de referencia

    return hoy_val;
}
