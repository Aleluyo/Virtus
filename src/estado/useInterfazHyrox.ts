// IMPORTACIONES
import { create } from 'zustand'; // Store global sin persistencia
import type { ModoComparacion } from '@/lib/calculos_hyrox'; // Modo de la tabla
import type { CategoriaHyrox } from '@/tipos/dominio'; // Categorías de carrera

// TIPOS
interface EstadoInterfazHyrox
{
    categoria: CategoriaHyrox;
    comparacion: ModoComparacion;
}

// COMPONENTE PRINCIPAL
// Categoría y modo de comparación del dashboard HYROX; se conservan entre secciones (currentCat de legacy)
export const useInterfazHyrox = create<EstadoInterfazHyrox>(() => ({
    categoria: 'Open',
    comparacion: 'anterior',
}));
