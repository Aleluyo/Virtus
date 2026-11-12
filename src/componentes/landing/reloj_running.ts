// IMPORTACIONES
import { formatear_ritmo } from '@/lib/formato_tiempo'; // Formato m:ss

// COMPONENTE PRINCIPAL
// Reloj simulado del panel Running: devuelve la función que lo enciende o lo apaga
export function crear_reloj_running(raiz: HTMLElement)
{
    const buscar = (selector_val: string) => raiz.querySelector(selector_val) as HTMLElement; // Elemento del panel
    let intervalo_running: ReturnType<typeof setInterval> | 0 = 0; // Intervalo en curso
    let segundos_km = 104; // Segundos del km en curso
    let segundos_totales = 27 * 60 + 48; // Tiempo total
    let pulso_val = 156; // Pulso simulado

    // Enciende o apaga el intervalo de un segundo
    return function reloj_running(encendido_val: boolean)
    {
        if (encendido_val && !intervalo_running)
        {
            intervalo_running = setInterval(() =>
            {
                segundos_km = segundos_km >= 311 ? 0 : segundos_km + 1;
                segundos_totales = segundos_totales + 1;
                pulso_val = Math.max(148, Math.min(164, pulso_val + Math.round(Math.random() * 4 - 2)));
                buscar('#run-clock').textContent = formatear_ritmo(segundos_totales);
                buscar('#run-split').textContent = formatear_ritmo(segundos_km);
                buscar('#run-dist').textContent = (4 + 1 + segundos_km / 312).toFixed(2);
                buscar('#run-bar').style.width = (segundos_km / 312 * 100) + '%';
                buscar('#run-hr').textContent = String(pulso_val);
            }, 1000);
        }
        else if (!encendido_val && intervalo_running)
        {
            clearInterval(intervalo_running);
            intervalo_running = 0;
        }
    };
}
