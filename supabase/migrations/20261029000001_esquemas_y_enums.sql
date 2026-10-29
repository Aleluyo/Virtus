-- VIRTUS · BASE DE DATOS (Supabase, PostgreSQL 17)
-- Orden del script (cada parte depende de la anterior):
--   1. Esquemas y enums:          el esquema privado y los tipos con valores cerrados (rol, nivel, estado...).
--   2. Tablas:                    las 27 tablas con sus llaves, restricciones e índices.
--   3. Funciones y triggers:      lógica automática (alta de perfil, rol, vínculos, revisiones), RPC y vistas.
--   4. Seguridad (RLS):           quién puede leer y escribir cada fila y cada columna.
--   5. Storage:                   buckets privados para videos y fotos, y quién puede ver cada archivo.
--
-- Procesos principales que resuelve la base de datos:
--   - Registro:      signUp en Supabase Auth → trigger crea el perfil → el usuario elige rol → se crea su subtipo.
--   - Vinculación:   solicitar_vinculo(código) → el otro acepta o rechaza → el coach lee el historial del atleta
--                    mientras el vínculo esté activo.
--   - Entrenamiento: sesión (borrador → completada) → ejercicios → series. Récords, "última vez" e historial
--                    se calculan con vistas.
--   - Running:       carreras (el ritmo se calcula solo), calendario y metas.
--   - HYROX:         crear_simulacro guarda el simulacro y sus 24 tramos; la vista resume los tiempos.
--   - Escáner:       foto en Storage + resultado de la IA; el ejercicio se puede añadir a una sesión.
--   - Técnica:       video en Storage → revisión para el coach activo → calificación y comentarios por segundo.
--
-- Roles de Postgres que usa Supabase:
--   anon          = visitante sin sesión. No tiene acceso a nada.
--   authenticated = cualquier usuario con sesión (atleta o coach). La RLS decide qué filas ve.
--   service_role  = llave de servidor; ignora la RLS. Nunca va en el frontend.

-- ESQUEMAS
-- privado: funciones de apoyo para RLS y triggers. No se expone en la API (PostgREST solo publica "public").
create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated; -- Las políticas llaman a privado.* como el usuario autenticado

-- ENUMS
-- Valores en minúsculas y snake_case sin acentos; el frontend los traduce a la etiqueta visible
create type public.rol_usuario as enum ('atleta', 'coach');
create type public.sistema_unidades as enum ('metrico', 'imperial');
create type public.disciplina as enum ('hipertrofia', 'running', 'hyrox');
create type public.nivel as enum ('principiante', 'intermedio', 'avanzado');
create type public.objetivo as enum ('volumen', 'definicion', 'resistencia');
create type public.especialidad as enum ('fuerza', 'running', 'hyrox');
create type public.tipo_dia as enum ('fuerza', 'running', 'hyrox', 'descanso');
create type public.estado_sesion as enum ('borrador', 'completada');
create type public.tipo_carrera as enum ('rodaje', 'series', 'tempo', 'tirada_larga', 'competencia', 'libre');
create type public.clase_meta as enum ('km', 'carreras', 'tiempo');
create type public.periodo_meta as enum ('semana', 'mes');
create type public.categoria_hyrox as enum ('open', 'pro', 'doubles', 'relay');
create type public.tipo_tramo as enum ('carrera', 'estacion', 'roxzone');
create type public.unidad_estacion as enum ('erg', 'sled', 'body', 'carry');
create type public.resolucion_escaneo as enum ('pendiente', 'confirmada', 'manual', 'descartada');
create type public.estado_vinculo as enum ('pendiente', 'activa', 'rechazada', 'finalizada');
create type public.estado_revision as enum ('pendiente', 'revisada');
create type public.angulo_foto as enum ('frontal', 'lateral', 'espalda');

-- FUNCIONES BASE
-- Código de vinculación de 8 caracteres; reintenta si choca con uno existente
create or replace function privado.generar_codigo_vinculo()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
    codigo_val text;
begin
    loop
        codigo_val := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)); -- gen_random_uuid usa un generador seguro
        exit when not exists (select 1 from public.perfiles p where p.codigo_vinculo = codigo_val);
    end loop;

    return codigo_val;
end;
$$;
