-- STORAGE
-- Los archivos (videos y fotos) no van en las tablas: se guardan en Supabase Storage y la tabla solo
-- guarda su ruta (revisiones.video_ruta, fotos_progreso.foto_ruta, escaneos.foto_ruta).
-- Cada archivo es una fila de storage.objects, así que se protege con políticas RLS igual que una tabla.
-- Proceso de subida:
--   1. El frontend sube el archivo: supabase.storage.from('videos_tecnica').upload(`${user_id}/${id}.mp4`, archivo).
--   2. Guarda la ruta en su tabla (por ejemplo, inserta la revisión con video_ruta).
--   3. Para mostrarlo pide una URL firmada temporal: createSignedUrl(ruta, segundos).
-- La primera carpeta de la ruta es siempre el id del dueño; las políticas se basan en eso.

-- BUCKETS
-- Privados: sin URL pública; solo se accede con URLs firmadas. Ruta de cada archivo: {user_id}/{id}.{ext}
-- file_size_limit en bytes (50 MB y 10 MB) y allowed_mime_types limitan qué se puede subir.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos_tecnica', 'videos_tecnica', false, 52428800, array['video/mp4', 'video/webm', 'video/quicktime']),
    ('fotos_progreso', 'fotos_progreso', false, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
    ('escaneos', 'escaneos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- POLÍTICAS
-- El dueño trabaja solo dentro de su carpeta ({user_id}/...)
create policy "storage: dueño lee su carpeta" on storage.objects for select to authenticated
using (bucket_id in ('videos_tecnica', 'fotos_progreso', 'escaneos') and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "storage: dueño sube a su carpeta" on storage.objects for insert to authenticated
with check (bucket_id in ('videos_tecnica', 'fotos_progreso', 'escaneos') and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "storage: dueño reemplaza en su carpeta" on storage.objects for update to authenticated
using (bucket_id in ('videos_tecnica', 'fotos_progreso', 'escaneos') and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id in ('videos_tecnica', 'fotos_progreso', 'escaneos') and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "storage: dueño borra en su carpeta" on storage.objects for delete to authenticated
using (bucket_id in ('videos_tecnica', 'fotos_progreso', 'escaneos') and (storage.foldername(name))[1] = (select auth.uid())::text);

-- El coach solo ve el video de una revisión que puede leer (asignada y con vínculo activo, por la RLS de revisiones)
create policy "storage: coach ve videos de revisiones asignadas" on storage.objects for select to authenticated
using (bucket_id = 'videos_tecnica'
    and exists (select 1 from public.revisiones r where r.video_ruta = objects.name and r.coach_id = (select auth.uid())));
