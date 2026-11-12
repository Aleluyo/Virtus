// TIPOS
export type Medio = HTMLVideoElement | HTMLImageElement;

// FUNCIONES
// Curva ease-in-out cúbica
export function suavizar(tiempo_val: number)
{
    return tiempo_val < 0.5 ? 4 * tiempo_val * tiempo_val * tiempo_val : 1 - Math.pow(-2 * tiempo_val + 2, 3) / 2;
}

// Ancho y alto natural de un video o imagen
export function tamano_medio(medio_val: Medio): [number, number]
{
    return medio_val instanceof HTMLVideoElement ? [medio_val.videoWidth, medio_val.videoHeight] : [medio_val.naturalWidth, medio_val.naturalHeight];
}

// ¿El medio ya tiene un cuadro para dibujar?
export function medio_listo(medio_val: Medio)
{
    return medio_val instanceof HTMLVideoElement ? medio_val.readyState >= 2 : medio_val.complete && medio_val.naturalWidth > 0;
}

// Puntos de un rectángulo redondeado centrado en el origen (11 por esquina)
export function puntos_redondeados(ancho_val: number, alto_val: number, radio_val: number)
{
    const radio_final = Math.min(radio_val, ancho_val / 2, alto_val / 2); // Radio que cabe
    const puntos_val: [number, number][] = []; // Contorno
    const arcos_val = [
        [ancho_val / 2 - radio_final, -alto_val / 2 + radio_final, -Math.PI / 2, 0],
        [ancho_val / 2 - radio_final, alto_val / 2 - radio_final, 0, Math.PI / 2],
        [-ancho_val / 2 + radio_final, alto_val / 2 - radio_final, Math.PI / 2, Math.PI],
        [-ancho_val / 2 + radio_final, -alto_val / 2 + radio_final, Math.PI, Math.PI * 1.5],
    ]; // Centro y ángulos de cada esquina

    // Cada esquina
    for (const [centro_x, centro_y, angulo_ini, angulo_fin] of arcos_val)
    {
        for (let indice_val = 0; indice_val <= 10; indice_val++)
        {
            const angulo_val = angulo_ini + (angulo_fin - angulo_ini) * indice_val / 10; // Ángulo del punto

            puntos_val.push([centro_x + Math.cos(angulo_val) * radio_final, centro_y + Math.sin(angulo_val) * radio_final]);
        }
    }

    return puntos_val;
}

// Proyección en perspectiva de un punto rotado en X e Y (distancia focal 850)
export function proyectar(x_val: number, y_val: number, rot_x: number, rot_y: number, centro_x: number, centro_y: number): [number, number]
{
    const rad_x = rot_x * Math.PI / 180; // Rotación X en radianes
    const rad_y = rot_y * Math.PI / 180; // Rotación Y en radianes
    const x_rot = x_val * Math.cos(rad_y); // X tras rotar
    const y_rot = y_val * Math.cos(rad_x); // Y tras rotar
    const z_val = x_val * Math.sin(rad_y) - y_val * Math.sin(rad_x); // Profundidad
    const factor_val = 850 / (850 + z_val); // Perspectiva

    return [centro_x + x_rot * factor_val, centro_y + y_rot * factor_val];
}

// Dibuja un medio cubriendo toda la ventana
export function dibujar_cubriendo(contexto_val: CanvasRenderingContext2D, medio_val: Medio | null)
{
    if (!medio_val || !medio_listo(medio_val))
    {
        return;
    }

    const [ancho_medio, alto_medio] = tamano_medio(medio_val); // Tamaño natural

    if (!ancho_medio || !alto_medio)
    {
        return;
    }

    const escala_val = Math.max(innerWidth / ancho_medio, innerHeight / alto_medio); // Escala para cubrir
    const ancho_val = ancho_medio * escala_val; // Ancho dibujado
    const alto_val = alto_medio * escala_val; // Alto dibujado

    contexto_val.drawImage(medio_val, (innerWidth - ancho_val) / 2, (innerHeight - alto_val) / 2, ancho_val, alto_val);
}

// Degradado oscuro en la mitad inferior
export function dibujar_sombra(contexto_val: CanvasRenderingContext2D)
{
    const degradado_val = contexto_val.createLinearGradient(0, innerHeight * 0.52, 0, innerHeight); // Sombra inferior

    degradado_val.addColorStop(0, 'rgba(18,18,18,0)');
    degradado_val.addColorStop(1, 'rgba(18,18,18,.92)');
    contexto_val.fillStyle = degradado_val;
    contexto_val.fillRect(0, innerHeight * 0.52, innerWidth, innerHeight * 0.48);
}
