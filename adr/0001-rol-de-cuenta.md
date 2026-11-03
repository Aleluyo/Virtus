# ADR 0001: Cómo se asigna y protege el rol de la cuenta

- **Estado:** aceptada
- **Fecha:** 2026-11-01
- **Módulo:** acceso

## Contexto

VIRTUS tiene dos roles, `atleta` y `coach`, y cada uno ve un área distinta (`/atleta/**` y `/coach/**`). Antes el rol se guardaba como `null` al registrarse y el cliente lo escribía después con un `UPDATE` a `perfiles.rol`. Esto tenía dos problemas:

- La decisión dependía del cliente.
- El rol no estaba en el JWT, así que el servidor tenía que consultar la base de datos en cada petición para redirigir.

`user_metadata` (lo que se manda en `signUp({ options: { data } })`) lo puede editar el propio usuario con `updateUser`, así que no sirve para autorizar.

## Decisión

1. El rol viaja en `signUp` como dato de entrada (`options.data.rol`).
2. Un trigger `BEFORE INSERT` en `auth.users` (`privado.normalizar_rol_registro`) acepta solo el texto exacto `'coach'`. Cualquier otro valor, o ninguno, da `'atleta'`. El resultado se copia a `raw_app_meta_data.rol`, que el usuario no puede editar.
3. El trigger `AFTER INSERT` (`privado.crear_perfil`) crea `perfiles` con ese rol y la fila de `perfiles_atleta` o `perfiles_coach`.
4. El rol es inmutable:
   - `authenticated` no tiene `UPDATE` sobre `perfiles.rol`; solo sobre `nombre`, `avatar_ruta`, `unidades` y `onboarding_completado`.
   - Además, `privado.fijar_rol` rechaza cualquier cambio.
5. `proxy.ts` valida la sesión con `auth.getClaims()` y lee el rol **solo** de `app_metadata`. Lo usa únicamente para redirigir.
6. La autorización real sigue en la RLS (`auth.uid()` y los vínculos). Los layouts de servidor revisan el onboarding con el perfil de la base de datos.

Migración: `supabase/migrations/20261101000006_rol_en_registro.sql`, con backfill de las cuentas existentes. Pruebas: sección 3 de `supabase/tests/rls.sql`.

## Alternativas descartadas

- **Rol desde `user_metadata` en el JWT:** el usuario lo puede cambiar.
- **Consultar `perfiles.rol` en `proxy` en cada petición:** Next recomienda no consultar la base de datos en `proxy`, porque corre en cada ruta e incluso en el prefetch.
- **Custom Access Token Hook:** también funciona, pero agrega una pieza de configuración en el panel. Queda como respaldo si Auth llegara a sobrescribir `app_metadata.rol`.

## Consecuencias

- Una cuenta no puede cambiar de rol. Si alguien se equivoca, la solución es crear otra cuenta.
- Cualquiera puede registrarse como coach. Es intencional: la landing ofrece "Quiero ser coach VIRTUS".
- El JWT trae el rol desde el primer login.
