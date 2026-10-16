// VARIABLES
const carpeta_videos = '/assets/videos/'; // Ruta pública de los videos
const pixeles_ligero = 1600; // Hasta este ancho físico basta la versión de 720p

// FUNCIONES
// Ruta del video: versión ligera (720p) si la ventana no necesita más resolución
export function ruta_video(nombre_val: string, ancho_ventana: number, densidad_val: number)
{
    const ligero_val = ancho_ventana * densidad_val <= pixeles_ligero; // ¿Alcanza con 720p?

    return `${carpeta_videos}${nombre_val}${ligero_val ? '-ligero' : ''}.mp4`;
}

// Ruta del póster WebP (primer cuadro del video)
export function ruta_poster(nombre_val: string)
{
    return `${carpeta_videos}${nombre_val}.webp`;
}

// Ruta del video para la ventana actual del navegador
export function ruta_video_ventana(nombre_val: string)
{
    return ruta_video(nombre_val, window.innerWidth, Math.min(window.devicePixelRatio || 1, 2));
}
