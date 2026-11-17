// IMPORTACIONES
import type { Disciplina, Nivel, Objetivo } from '@/tipos/dominio'; // Tipos del perfil

// TIPOS
interface AtletaDemo
{
    nombre: string;
    correo: string;
    disciplina: Disciplina;
    nivel: Nivel;
    objetivo: Objetivo;
    peso: number;
    estatura: number;
}

// VARIABLES
// Clientes de ejemplo que aparecen al entrar como coach (DEMO de legacy)
export const atletas_demo: readonly AtletaDemo[] = [
    { nombre: 'Daniela R.', correo: 'daniela@demo.virtus', disciplina: 'Hipertrofia', nivel: 'Intermedio', objetivo: 'Volumen', peso: 62, estatura: 165 },
    { nombre: 'Marco L.', correo: 'marco@demo.virtus', disciplina: 'HYROX', nivel: 'Avanzado', objetivo: 'Resistencia', peso: 82, estatura: 180 },
    { nombre: 'Sofía G.', correo: 'sofia@demo.virtus', disciplina: 'Running', nivel: 'Principiante', objetivo: 'Resistencia', peso: 58, estatura: 162 },
    { nombre: 'Pedro S.', correo: 'pedro@demo.virtus', disciplina: 'Hipertrofia', nivel: 'Avanzado', objetivo: 'Volumen', peso: 88, estatura: 182 },
    { nombre: 'María L.', correo: 'maria@demo.virtus', disciplina: 'Hipertrofia', nivel: 'Intermedio', objetivo: 'Definición', peso: 60, estatura: 166 },
];

// Fotos de progreso de ejemplo: [días atrás, ángulo, archivo]
export const fotos_demo = [
    [56, 'Frontal', '/assets/imagenes/foto_8.png'],
    [26, 'Perfil derecho', '/assets/imagenes/foto_10.png'],
    [3, 'Espalda', '/assets/imagenes/foto_12.png'],
] as const;
