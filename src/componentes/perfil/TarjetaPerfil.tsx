'use client';

// IMPORTACIONES
import { iniciales } from '@/lib/formato'; // Iniciales del nombre
import { notificar } from '@/estado/useNotificacion'; // Avisos
import { actualizar_foto_perfil } from '@/servicios/cuenta'; // Foto de perfil

// TIPOS
interface PropsTarjetaPerfil
{
    nombre: string;
    correo: string;
    foto: string | null;
    etiquetas: { texto: string; destacada?: boolean }[];
}

// COMPONENTE PRINCIPAL
// Foto, nombre, correo y etiquetas del perfil, con el botón para cambiar la foto
export default function TarjetaPerfil({ nombre, correo, foto, etiquetas }: PropsTarjetaPerfil)
{
    // Recorta la foto y la guarda en Supabase
    async function cambiar_foto(evento_val: React.ChangeEvent<HTMLInputElement>)
    {
        const archivo_val = evento_val.target.files?.[0]; // Imagen elegida

        if (!archivo_val)
        {
            return;
        }

        try
        {
            if (await actualizar_foto_perfil(archivo_val))
            {
                notificar('Foto actualizada');
            }
            else
            {
                notificar('No se pudo guardar la foto. Revisa tu conexión e inténtalo de nuevo.', 'aviso');
            }
        }
        catch
        {
            notificar('No se pudo leer la imagen');
        }
    }

    return (
        <section className="card">
            <div className="profile">
                {/* Foto de 256 px ya recortada (URL de Supabase Storage o data URL antiguo); next/image no aporta nada aquí */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <div className="avatar-lg">{foto ? <img src={foto} alt="" /> : iniciales(nombre)}</div>
                <div style={{ flex: 1, minWidth: 200 }}>
                    <h2>{nombre}</h2>
                    <p className="muted" style={{ margin: '6px 0 0' }}>{correo}</p>
                    <div className="profile-tags">{etiquetas.map((etiqueta_val) => <span key={etiqueta_val.texto} className={etiqueta_val.destacada ? 'tag neon' : 'tag'}>{etiqueta_val.texto}</span>)}</div>
                </div>
                <label className="btn btn-ghost btn-sm photo-btn">
                    Cambiar foto
                    <input type="file" accept="image/*" id="photo-input" aria-label="Cambiar foto de perfil" onChange={cambiar_foto} />
                </label>
            </div>
        </section>
    );
}
