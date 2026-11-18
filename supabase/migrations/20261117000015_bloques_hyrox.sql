-- VIRTUS · Bloques HYROX rápidos
-- El formulario "Registrar bloque" de Hoy guarda un entrenamiento de HYROX con su tiempo total, tipo y pulso,
-- sin el desglose por estación (eso es un simulacro o bloque parcial y va en simulacros).
-- Antes solo vivía en el navegador; esta tabla lo guarda en la nube y lo comparte con el coach.

create table public.bloques_hyrox
(
    id uuid primary key default gen_random_uuid(),
    atleta_id uuid not null references public.perfiles_atleta (id) on delete cascade,
    fecha date not null default current_date,
    titulo text not null check (char_length(titulo) between 1 and 80),
    tiempo_seg integer not null check (tiempo_seg between 1 and 14400), -- Hasta 4 horas
    pulso_medio smallint check (pulso_medio between 60 and 220),
    sensaciones smallint check (sensaciones between 1 and 10),
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now()
);

create index bloques_hyrox_atleta_fecha on public.bloques_hyrox (atleta_id, fecha);

create trigger tocar_actualizado_en before update on public.bloques_hyrox
    for each row execute function privado.tocar_actualizado_en();

alter table public.bloques_hyrox enable row level security;
revoke all on public.bloques_hyrox from anon;
revoke truncate, references, trigger on public.bloques_hyrox from authenticated;

-- El atleta administra sus bloques; su coach activo solo los lee
create policy "bloques_hyrox: leer propio o como coach" on public.bloques_hyrox for select to authenticated
using (atleta_id = (select auth.uid()) or atleta_id in (select privado.atletas_del_coach()));

create policy "bloques_hyrox: crear propio" on public.bloques_hyrox for insert to authenticated
with check (atleta_id = (select auth.uid()));

create policy "bloques_hyrox: editar propio" on public.bloques_hyrox for update to authenticated
using (atleta_id = (select auth.uid()))
with check (atleta_id = (select auth.uid()));

create policy "bloques_hyrox: borrar propio" on public.bloques_hyrox for delete to authenticated
using (atleta_id = (select auth.uid()));
