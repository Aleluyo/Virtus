// IMPORTACIONES
import Image from 'next/image'; // Imagen optimizada
import { useUrlVideo } from '@/servicios/revisiones'; // Video local o firmado
import type { VideoTecnica } from '@/tipos/dominio'; // Video de técnica

// TIPOS
interface PropsMiniaturaVideo
{
    video: VideoTecnica;
}

// COMPONENTE PRINCIPAL
// Miniatura del video: el archivo subido, su imagen de ejemplo o vacío (thumb de legacy)
export default function MiniaturaVideo({ video }: PropsMiniaturaVideo)
{
    const url_val = useUrlVideo(video); // Video local o URL firmada de Supabase

    return (
        <div className="thumb">
            {url_val ? <video src={url_val} muted playsInline preload="metadata" /> : video.imagen ? <Image src={video.imagen} alt="" fill sizes="240px" /> : null}
            <span className="ph" />
        </div>
    );
}
