// IMPORTACIONES
import type { Disciplina, SesionHistorial, TipoSesion } from '@/tipos/dominio'; // Tipos de dominio

// VARIABLES
// Cada disciplina solo ve su módulo: el tipo de sesión que le corresponde en Historial y Récords
export const tipo_sesion_de: Record<Disciplina, TipoSesion> = { Hipertrofia: 'Fuerza', Running: 'Running', HYROX: 'HYROX' };

// Pantalla de inicio de cada disciplina
const inicio_de: Record<Disciplina, string> = { Hipertrofia: '/atleta/hoy', Running: '/atleta/running/actividad', HYROX: '/atleta/hyrox/resumen' };

// Secciones comunes a todas las disciplinas
const rutas_comunes = ['/atleta/historial', '/atleta/records', '/atleta/avance', '/atleta/coach', '/atleta/perfil'];

// Secciones propias de cada disciplina
const rutas_de: Record<Disciplina, string[]> = {
    Hipertrofia: ['/atleta/hoy', '/atleta/registro', '/atleta/escaner', '/atleta/plan'],
    Running: ['/atleta/running'],
    HYROX: ['/atleta/hyrox'],
};

// FUNCIONES
// Pantalla de inicio de la disciplina
export function inicio_atleta(disciplina_val: Disciplina)
{
    return inicio_de[disciplina_val] ?? inicio_de.Hipertrofia;
}

// Destino de "Volver a mi cuenta" desde los dashboards de Running y HYROX
export function cuenta_atleta(disciplina_val: Disciplina)
{
    return disciplina_val === 'Hipertrofia' ? inicio_de.Hipertrofia : '/atleta/perfil';
}

// ¿La ruta pertenece a la disciplina del atleta (o es común)?
export function ruta_permitida(disciplina_val: Disciplina, ruta_val: string)
{
    const propias_val = rutas_de[disciplina_val] ?? rutas_de.Hipertrofia; // Secciones de la disciplina

    return [...propias_val, ...rutas_comunes].some((prefijo_val) => ruta_val === prefijo_val || ruta_val.startsWith(prefijo_val + '/'));
}

// Sesiones del historial que son de la disciplina
export function sesiones_de_disciplina(historial_val: SesionHistorial[], disciplina_val: Disciplina)
{
    return historial_val.filter((sesion_val) => sesion_val.tipo === (tipo_sesion_de[disciplina_val] ?? 'Fuerza'));
}
