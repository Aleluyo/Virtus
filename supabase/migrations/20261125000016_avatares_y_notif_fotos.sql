-- VIRTUS · Foto de perfil y aviso de fotos del coach en la nube
-- Lo último que vivía solo en el navegador; con esto la app puede borrar su copia local al cerrar sesión.
--   1. Bucket público "avatares": la foto de perfil (256 px) en <user_id>/<uuid>.jpg y su ruta en perfiles.avatar_ruta.
--      Es público para mostrarla con una URL fija; el nombre es un UUID, así que no se puede adivinar, y sin política
--      de lectura para anon nadie puede listar el bucket.
--   2. perfiles_coach.notif_fotos: la preferencia "avisarme de fotos de avance", que no tenía columna.

-- 1. AVATARES
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatares', 'avatares', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- El dueño trabaja solo dentro de su carpeta; leer hace falta para borrar la foto anterior
create policy "storage: dueño lee su avatar" on storage.objects for select to authenticated
using (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "storage: dueño sube su avatar" on storage.objects for insert to authenticated
with check (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "storage: dueño borra su avatar" on storage.objects for delete to authenticated
using (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 2. AVISO DE FOTOS DEL COACH
alter table public.perfiles_coach
    add column if not exists notif_fotos boolean not null default true;
