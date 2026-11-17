-- VIRTUS · Registro a medias en la nube y notas del coach
-- 1. borradores_sesion: el registro de fuerza que el atleta va llenando antes de finalizar, para verlo en otro
--    dispositivo. Se guarda como un documento (jsonb) y no como una sesión en estado 'borrador' porque lleva
--    estado de pantalla que la sesión no tiene: la clave del split elegido, las series aún vacías (peso y reps sin
--    capturar), el peso asignado de cada serie y, si corrige una sesión ya finalizada, cuál es. Uno por atleta.
-- 2. notas_coach: indicaciones del coach a un atleta vinculado, para un ejercicio o para todo el entrenamiento
--    (ejercicio null). El atleta las ve al registrar.

-- 1. BORRADOR DEL REGISTRO
create table public.borradores_sesion
(
    atleta_id uuid primary key references public.perfiles_atleta (id) on delete cascade,
    contenido jsonb not null,
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    check (pg_column_size(contenido) < 200000) -- Un registro normal pesa unos pocos KB
);

create trigger tocar_actualizado_en before update on public.borradores_sesion
    for each row execute function privado.tocar_actualizado_en();

alter table public.borradores_sesion enable row level security;
revoke all on public.borradores_sesion from anon;
revoke truncate, references, trigger on public.borradores_sesion from authenticated;

create policy "borradores_sesion: solo el dueño" on public.borradores_sesion for all to authenticated
using (atleta_id = (select auth.uid()))
with check (atleta_id = (select auth.uid()));

-- 2. NOTAS DEL COACH
create table public.notas_coach
(
    id uuid primary key default gen_random_uuid(),
    vinculo_id uuid not null references public.vinculos (id) on delete cascade,
    atleta_id uuid not null references public.perfiles_atleta (id) on delete cascade,
    coach_id uuid not null references public.perfiles_coach (id) on delete cascade,
    ejercicio text check (char_length(btrim(ejercicio)) between 1 and 80), -- null = indicación general
    texto text not null check (char_length(btrim(texto)) between 2 and 300),
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now()
);

create index on public.notas_coach (atleta_id, creado_en desc);
create index on public.notas_coach (coach_id);
create index on public.notas_coach (vinculo_id);

create trigger tocar_actualizado_en before update on public.notas_coach
    for each row execute function privado.tocar_actualizado_en();

alter table public.notas_coach enable row level security;
revoke all on public.notas_coach from anon;
revoke truncate, references, trigger, update on public.notas_coach from authenticated; -- Una nota no se edita: se borra y se escribe otra

-- El atleta lee las suyas; el coach, las que escribió
create policy "notas_coach: leer propias" on public.notas_coach for select to authenticated
using (atleta_id = (select auth.uid()) or coach_id = (select auth.uid()));

-- Solo el coach, para un atleta con el que tiene un vínculo ACTIVO (el vínculo debe ser de esos dos)
create policy "notas_coach: el coach escribe a su atleta" on public.notas_coach for insert to authenticated
with check (coach_id = (select auth.uid())
    and exists (select 1 from public.vinculos v
        where v.id = vinculo_id and v.coach_id = notas_coach.coach_id and v.atleta_id = notas_coach.atleta_id and v.estado = 'activa'));

create policy "notas_coach: el coach borra las suyas" on public.notas_coach for delete to authenticated
using (coach_id = (select auth.uid()));
