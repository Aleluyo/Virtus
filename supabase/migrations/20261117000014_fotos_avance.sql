-- VIRTUS · Fotos de avance (las 3 disciplinas)
-- El módulo Avance guarda las fotos en la tabla que ya existía (fotos_progreso) y en el bucket privado fotos_progreso.
--   1. Cuatro ángulos: frontal, perfil izquierdo, perfil derecho y espalda. "lateral" se RENOMBRA a perfil_derecho,
--      así las fotos que ya existen pasan solas (un UPDATE con un valor recién agregado falla dentro de la transacción).
--   2. Una foto por ángulo y día: si el atleta la vuelve a subir, la app borra la anterior antes de insertar.
--   3. El coach con vínculo activo ve las fotos de su atleta (la fila y el archivo), igual que su historial.
--   4. La nota de cada foto queda corta, como el resto de textos libres.

-- 1. ÁNGULOS
alter type public.angulo_foto rename value 'lateral' to 'perfil_derecho';
alter type public.angulo_foto add value if not exists 'perfil_izquierdo' after 'frontal';

-- 2. UNA FOTO POR ÁNGULO Y DÍA
create unique index if not exists fotos_progreso_una_por_angulo on public.fotos_progreso (atleta_id, fecha, angulo);

-- 4. NOTA CORTA
alter table public.fotos_progreso
    add constraint fotos_progreso_nota_corta check (nota is null or char_length(nota) <= 300);

-- 3. EL COACH VE LAS FOTOS DE SUS ATLETAS
-- La política de siempre ("solo el dueño") sigue siendo la única que permite escribir
create policy "fotos_progreso: coach lee de sus atletas" on public.fotos_progreso for select to authenticated
using (atleta_id in (select privado.atletas_del_coach()));

-- El archivo vive en <atleta_id>/<foto_id>.jpg; el coach solo lee los de las carpetas de sus atletas
create policy "storage: coach ve fotos de sus atletas" on storage.objects for select to authenticated
using (bucket_id = 'fotos_progreso'
    and (storage.foldername(name))[1] in (select a::text from privado.atletas_del_coach() as a));
