// IMPORTACIONES
import type { SeccionNavegacion } from '@/componentes/ui/NavegacionLateral'; // Forma de cada enlace
import type { Disciplina } from '@/tipos/dominio'; // Disciplinas del atleta

// VARIABLES
// Secciones de Hipertrofia que también funcionan en celular (se registran en el gimnasio); el resto pide computadora
export const rutas_movil = ['/atleta/hoy', '/atleta/registro', '/atleta/plan', '/atleta/historial', '/atleta/records'];

// Menú del atleta (NAV_A de legacy); Running y HYROX abren sus dashboards
export const navegacion_atleta: SeccionNavegacion[] = [
    { href: '/atleta/hoy', etiqueta: 'Hoy' },
    { href: '/atleta/registro', etiqueta: 'Registro' },
    { href: '/atleta/escaner', etiqueta: 'Escáner IA' },
    { href: '/atleta/plan', etiqueta: 'Plan' },
    { href: '/atleta/historial', etiqueta: 'Historial' },
    { href: '/atleta/records', etiqueta: 'Récords' },
    { href: '/atleta/avance', etiqueta: 'Avance' },
    { href: '/atleta/running/actividad', etiqueta: 'Running', activa_en: '/atleta/running' },
    { href: '/atleta/hyrox/resumen', etiqueta: 'HYROX', activa_en: '/atleta/hyrox' },
    { href: '/atleta/coach', etiqueta: 'Coach' },
    { href: '/atleta/perfil', etiqueta: 'Perfil', separador_antes: true },
];

// Menú del atleta según su disciplina: solo su módulo más las secciones comunes
export const navegacion_por_disciplina: Record<Disciplina, SeccionNavegacion[]> = {
    Hipertrofia: navegacion_atleta.filter((seccion_val) => !seccion_val.href.startsWith('/atleta/running') && !seccion_val.href.startsWith('/atleta/hyrox')),
    Running: ['/atleta/running/actividad', '/atleta/historial', '/atleta/records', '/atleta/avance', '/atleta/coach', '/atleta/perfil'].map((href_val) => navegacion_atleta.find((seccion_val) => seccion_val.href === href_val)!),
    HYROX: ['/atleta/hyrox/resumen', '/atleta/historial', '/atleta/records', '/atleta/avance', '/atleta/coach', '/atleta/perfil'].map((href_val) => navegacion_atleta.find((seccion_val) => seccion_val.href === href_val)!),
};

// Secciones del dashboard Running
export const navegacion_running: SeccionNavegacion[] = [
    { href: '/atleta/running/actividad', etiqueta: 'Mi actividad' },
    { href: '/atleta/running/registrar', etiqueta: 'Registrar' },
    { href: '/atleta/running/bitacora', etiqueta: 'Bitácora' },
    { href: '/atleta/running/objetivos', etiqueta: 'Objetivos' },
    { href: '/atleta/running/analisis', etiqueta: 'Análisis' },
    { href: '/atleta/avance', etiqueta: 'Avance', separador_antes: true }, // Fotos de progreso y peso (sección de la cuenta)
];

// Secciones del dashboard HYROX
export const navegacion_hyrox: SeccionNavegacion[] = [
    { href: '/atleta/hyrox/resumen', etiqueta: 'Resumen' },
    { href: '/atleta/hyrox/simulacro', etiqueta: 'Simulacro' },
    { href: '/atleta/hyrox/analytics', etiqueta: 'Analytics' },
    { href: '/atleta/coach', etiqueta: 'Coach', separador_antes: true }, // Vínculo, evidencias y mensajes del coach (sección de la cuenta)
];

// Menú del coach (D5: Bandeja reúne videos y notificaciones; Atletas, la búsqueda, la ficha y los mensajes)
export const navegacion_coach: SeccionNavegacion[] = [
    { href: '/coach/bandeja', etiqueta: 'Bandeja' },
    { href: '/coach/atletas', etiqueta: 'Atletas' },
    { href: '/coach/perfil', etiqueta: 'Perfil', separador_antes: true },
];

// FUNCIONES
// ¿La ruta (o una subruta) funciona en celular?
export function es_ruta_movil(ruta_val: string)
{
    return rutas_movil.some((ruta_item) => ruta_val === ruta_item || ruta_val.startsWith(ruta_item + '/'));
}
