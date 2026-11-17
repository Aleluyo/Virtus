-- VIRTUS · Eliminar la propia cuenta
-- El navegador no puede borrar usuarios de Supabase Auth con la clave pública (y no debe poder).
-- Esta función corre como su dueño (security definer) para borrar en auth.users, pero SOLO la fila del
-- usuario que la llama (auth.uid()); no recibe parámetros, así que nadie puede pedir borrar a otro.
-- Al borrar el usuario, la cascada ya definida en las tablas elimina todo lo demás:
--   auth.users → perfiles → perfiles_atleta / perfiles_coach → sesiones, series, rutinas, carreras,
--   simulacros, pesajes, vínculos, revisiones, mensajes, fotos…
-- Las FK a ejercicios propios son diferibles justo para que esta cascada no choque con el orden de borrado.
-- Uso desde el cliente: supabase.rpc('eliminar_mi_cuenta')
create or replace function public.eliminar_mi_cuenta()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
    usuario_val uuid := (select auth.uid()); -- Quien llama
begin
    if usuario_val is null then
        raise exception 'Se necesita una sesión para eliminar la cuenta' using errcode = '28000';
    end if;

    delete from auth.users where id = usuario_val;
end;
$$;

-- Solo usuarios con sesión pueden ejecutarla; los visitantes no
revoke all on function public.eliminar_mi_cuenta() from public, anon;
grant execute on function public.eliminar_mi_cuenta() to authenticated;
