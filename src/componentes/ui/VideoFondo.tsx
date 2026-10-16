'use client';

// IMPORTACIONES
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'; // Ref del video y carga diferida
import { ruta_poster, ruta_video_ventana } from '@/lib/medios'; // Rutas de video y póster

// TIPOS
interface PropsVideoFondo extends Omit<React.VideoHTMLAttributes<HTMLVideoElement>, 'src' | 'poster'>
{
    nombre: string;
    diferido?: boolean;
}

// COMPONENTE PRINCIPAL
// Video sin audio con su póster mientras carga. Con diferido (por defecto) no descarga nada hasta acercarse a la pantalla;
// elige la versión ligera de 720p cuando la ventana no necesita más resolución.
const VideoFondo = forwardRef<HTMLVideoElement, PropsVideoFondo>(function VideoFondo({ nombre, diferido = true, ...resto }, ref_externa)
{
    const ref_video = useRef<HTMLVideoElement>(null); // Elemento de video
    const [src_val, set_src_val] = useState<string | undefined>(undefined); // Ruta elegida en el navegador

    useImperativeHandle(ref_externa, () => ref_video.current as HTMLVideoElement);

    // Asigna la ruta al montar o al acercarse a la vista
    useEffect(() =>
    {
        const video_val = ref_video.current; // Video montado

        if (!video_val)
        {
            return;
        }

        // Sin diferir: la ruta va de inmediato
        if (!diferido)
        {
            set_src_val(ruta_video_ventana(nombre));

            return;
        }

        const observador_val = new IntersectionObserver(([entrada_val]) =>
        {
            if (entrada_val.isIntersecting)
            {
                set_src_val(ruta_video_ventana(nombre));
                observador_val.disconnect();
            }
        }, { rootMargin: '200px' }); // Empieza a cargar un poco antes

        observador_val.observe(video_val);

        return () => observador_val.disconnect();
    }, [nombre, diferido]);

    return <video ref={ref_video} src={src_val} poster={ruta_poster(nombre)} preload={diferido ? 'none' : 'auto'} muted playsInline {...resto} />;
});

export default VideoFondo;
