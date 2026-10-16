// IMPORTACIONES
import { crear_aleatorio } from './numeros'; // Azar con semilla

// TIPOS
export type ResultadoEscaner = { reconocida: false } | { reconocida: true; indice_maquina: number; confianza: number };

// COMPONENTE PRINCIPAL
// Resultado simulado y repetible para una foto: 20 % no reconocida; si no, una máquina con 88–97 % de confianza
// shortcut: el escáner no usa IA real (igual que legacy); se conecta a la API de IA en la siguiente etapa.
export function analizar_foto(nombre_archivo: string, tamano_bytes: number, total_maquinas: number): ResultadoEscaner
{
    const azar_val = crear_aleatorio(nombre_archivo + tamano_bytes)(); // Valor 0–1 de la foto

    if (azar_val < 0.2)
    {
        return { reconocida: false };
    }

    return {
        reconocida: true,
        indice_maquina: Math.floor(azar_val * total_maquinas),
        confianza: Math.round(88 + crear_aleatorio(nombre_archivo + 'c')() * 9),
    };
}
