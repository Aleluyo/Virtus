-- VIRTUS · Objetivo de tiempo de HYROX
-- metas_hyrox guarda el tiempo total que el atleta quiere lograr en un simulacro, uno por categoría
-- (Open, Pro, Doubles, Relay), porque los tiempos de una categoría no se comparan con los de otra.
-- La comparación "vs. Objetivo" del dashboard usa este tiempo; sin fila se usa el objetivo por defecto de la app (1:15:00).

create table public.metas_hyrox
(
    atleta_id uuid not null references public.perfiles_atleta (id) on delete cascade,
    categoria public.categoria_hyrox not null,
    objetivo_seg integer not null check (objetivo_seg between 1200 and 14400), -- De 20 minutos a 4 horas
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now(),
    primary key (atleta_id, categoria)
);

create trigger tocar_actualizado_en before update on public.metas_hyrox
    for each row execute function privado.tocar_actualizado_en();

alter table public.metas_hyrox enable row level security;
revoke all on public.metas_hyrox from anon;
revoke truncate, references, trigger on public.metas_hyrox from authenticated;

-- El atleta administra sus objetivos; su coach activo solo los lee
create policy "metas_hyrox: leer propio o como coach" on public.metas_hyrox for select to authenticated
using (atleta_id = (select auth.uid()) or atleta_id in (select privado.atletas_del_coach()));

create policy "metas_hyrox: crear propio" on public.metas_hyrox for insert to authenticated
with check (atleta_id = (select auth.uid()));

create policy "metas_hyrox: editar propio" on public.metas_hyrox for update to authenticated
using (atleta_id = (select auth.uid()))
with check (atleta_id = (select auth.uid()));

create policy "metas_hyrox: borrar propio" on public.metas_hyrox for delete to authenticated
using (atleta_id = (select auth.uid()));
