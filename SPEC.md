# Spec: Módulo de acceso (`acceso`)

Estado: **aprobada con decisiones** (paso 1 en curso). Fecha: 2026-11-01. Archivo local, no se commitea. Al cerrar el módulo, lo importante pasa a `adr/0001-rol-de-cuenta.md`.

## Objetivo

Reemplazar las cuentas que hoy viven en `localStorage` (`virtus.cuentas`, store `useCuenta` con `persist`) por Supabase Auth con sesión en cookies. El módulo cubre login, registro, recuperación de contraseña, onboarding y protección de rutas por rol.

Usuarios:
- **Visitante:** se registra como atleta o coach, o inicia sesión.
- **Atleta:** entra a `/atleta/hoy`.
- **Coach:** entra a `/coach/bandeja`.

El éxito se mide así: nadie entra a un área privada sin una sesión válida y verificada en el servidor; cada rol solo ve su área; y no queda código de cuentas en `localStorage`.

### Flujos

| Flujo | Pasos | Resultado |
|---|---|---|
| Registro | nombre, correo, contraseña, confirmar contraseña, rol → `signUp({ options: { data: { nombre, rol } } })` | Con confirmación de correo: pantalla "Revisa tu correo" (el mismo mensaje exista o no la cuenta). Sin confirmación: `/onboarding`. |
| Confirmación de correo | el enlace del correo → `/acceso/callback?code=…` → `exchangeCodeForSession` | `/onboarding`, o el destino según el rol |
| Login | correo y contraseña → `signInWithPassword` | Destino según el rol y el onboarding, o `siguiente` si es válido |
| Recuperar | correo → `resetPasswordForEmail(redirectTo: /acceso/callback?siguiente=/acceso/recuperar/nueva)` | Mensaje genérico "Si la cuenta existe, te enviamos un enlace" |
| Nueva contraseña | `/acceso/recuperar/nueva` con la sesión de recuperación → `updateUser({ password })` | Destino según el rol |
| Onboarding atleta | disciplinas (si elige varias, debe marcar la principal para continuar; sin selección automática), objetivo, nivel (obligatorio), peso y estatura (opcionales, editables en Perfil). Unidades: se guarda `metrico` sin preguntar. Modo de rutina: `plantilla` por defecto, sin preguntar. | `onboarding_completado = true` → `/atleta/hoy` con el plan de plantilla según disciplina principal y nivel (lógica existente en `calculos_entrenamiento.ts`) |
| Onboarding coach | especialidad. `dias_inactividad` usa el default de la BD (5), editable en Perfil. | `onboarding_completado = true` → `/coach/bandeja` |
| Cerrar sesión | `signOut()` y limpieza del store | `/acceso/login` |

### Redirecciones (en `proxy.ts` y en el servidor; `GuardiaSesion` solo agrega UX)

| Situación | Destino |
|---|---|
| Sin sesión en `/atleta/**`, `/coach/**` u `/onboarding` | `/acceso/login?siguiente=<ruta>` |
| Con sesión y onboarding incompleto, en un área privada | `/onboarding` |
| Con sesión y onboarding completo, en `/onboarding` o `/acceso/login` o `/acceso/registro` | destino de su rol |
| Atleta en `/coach/**` | `/atleta/hoy` |
| Coach en `/atleta/**` | `/coach/bandeja` |
| `siguiente` que no empieza con `/`, que empieza con `//` o con `/\`, o que apunta a otro rol | se ignora y se usa el destino del rol |

### Estados y errores de la UI

- **Envío:** el botón queda deshabilitado con estado de carga (`aria-busy`). Se ignora un segundo envío mientras hay uno en curso.
- **Credenciales:** cualquier fallo de credenciales muestra un único mensaje: "Correo o contraseña incorrectos".
- **Registro con correo existente:** muestra la misma pantalla "Revisa tu correo", para no revelar si la cuenta existe. Hoy se dice "Ya existe una cuenta"; eso **cambia**.
- **Otros errores:** sin conexión, límite de intentos, contraseña débil y correo inválido muestran mensajes en español, mapeados en `lib/cuenta.ts`.
- **Campos:** cada uno tiene `label` y su error en `aria-describedby`. Al fallar se enfoca el primer campo con error. `autocomplete` es `email`, `current-password` o `new-password`.

## Tech Stack

Next.js 16.4.2 (App Router, `cacheComponents: true`), React 19.3, TypeScript 5, Tailwind v4, Zustand 5, `@supabase/supabase-js` 2.118 y Vitest 5.

- **`@supabase/ssr` 0.12.7:** instalado (cliente con cookies para el navegador, el servidor y `proxy`).
- **Validación:** no hay librería de validación en `dependencies` (`zod` solo llega de forma transitiva por ESLint). Propuesta: validación nativa del navegador más las funciones de `lib/cuenta.ts`, sin agregar dependencias.
- **TanStack Query:** no está instalado. Este módulo no lo necesita.
- **MCP de Supabase:** no está conectado; la configuración de Auth la revisó el usuario en el panel.

## Comandos

```
Dev:        npm run dev
Lint:       npm run lint
Tipos:      npm run typecheck
Pruebas:    npm run test
Una prueba: npx vitest run src/lib/cuenta.test.ts
Build:      npm run build
Tipos BD:   supabase gen types typescript --project-id frubxebuuxiqivrkelxw --schema public > src/tipos/supabase.ts
```

## Estructura del proyecto (archivos que se tocan)

**Nuevos**
- `src/proxy.ts`: refresca la sesión (`getClaims()`), aplica las redirecciones de la tabla y el matcher de las rutas privadas y de acceso.
- `src/servicios/supabase_servidor.ts`: cliente de servidor con `createServerClient<Database>` y `cookies()`. Va aparte de `supabase.ts` porque `next/headers` no puede llegar al bundle del navegador.
- `src/componentes/acceso/FormularioLogin.tsx`, `FormularioRegistro.tsx`, `FormularioRecuperar.tsx`, `FormularioNuevaContrasena.tsx` y `Onboarding.tsx` (pasos).
- `src/app/(publico)/acceso/login/page.tsx`, `registro/page.tsx`, `recuperar/page.tsx`, `recuperar/nueva/page.tsx` y `callback/route.ts`.
- `src/app/onboarding/page.tsx` (más su `layout.tsx` con la verificación en el servidor).
- `supabase/migrations/20261101000006_rol_en_registro.sql`, más sus casos en `supabase/tests/rls.sql` (decisión 2).
- `adr/0001-rol-de-cuenta.md`.
- `src/estado/useDatosAtleta.ts`: datos del atleta persistidos por `user.id` (decisión 4).

**Modificados**
- `src/servicios/supabase.ts`: `createBrowserClient<Database>` de `@supabase/ssr`.
- `src/servicios/cuenta.ts`: todas las llamadas a Auth y a `perfiles`. **Se mantienen sus exportaciones públicas** (`useAtletaActivo`, `modificar_activo`, `cerrar_sesion`, etc.), porque 30 componentes las importan y quedan fuera del alcance.
- `src/lib/cuenta.ts` y `cuenta.test.ts`: reglas, mapeo de errores, `ruta_destino(rol, onboarding)` y `validar_siguiente(ruta)`.
- `src/estado/useCuenta.ts`: sin `persist`, con sesión (`id` y `correo`, sin tokens), perfil y `cargando`, sincronizado con `onAuthStateChange`.
- `src/tipos/dominio.ts` (**compartido, solo cambios aditivos**): agrego `Perfil`, `DatosRegistro` y `DatosOnboarding`. `Rol` pasa a derivarse de `Database['public']['Enums']['rol_usuario']`; es el mismo conjunto de valores, así que no rompe a nadie.
- `src/componentes/acceso/GuardiaSesion.tsx`: queda como capa de UX con el store nuevo.
- `src/app/atleta/layout.tsx` y `src/app/coach/layout.tsx`: verificación en el servidor (`getClaims()` y el rol) dentro de `<Suspense>`, porque `cacheComponents` exige que `cookies()` esté dentro de un límite de Suspense. **Estos archivos no estaban en tu lista**, pero la protección real en el servidor tiene que vivir ahí.
- `src/app/(publico)/acceso/page.tsx`: pasa a redirigir a `/acceso/login` o a `/acceso/registro?rol=…`. La landing enlaza a `/acceso?modo=registro&rol=coach` y no se toca.
- `src/componentes/perfil/FormularioCuenta.tsx`: solo si cambia la firma de `cerrar_sesion` o de `eliminar_cuenta`. Se intentará que no cambie.
- `package.json`: `@supabase/ssr`, si se aprueba.

**Eliminados**
- `src/componentes/acceso/FormularioAcceso.tsx`, que reemplazan los formularios separados.
- De `useCuenta`: `persist`, `usuarios`, `correo_activo`, `hidratado`, el listener de `storage` y `almacenamiento_seguro`.

**No se tocan:** `globals.css`, el `layout.tsx` raíz, `/sistema-diseno` y `componentes/landing/`. Si hiciera falta un cambio en alguno, te lo aviso antes.

## Estilo de código

Se sigue `GUIA-DESARROLLO.md`: snake_case en español, Allman, 4 espacios, punto y coma, comentarios a la derecha en los imports y secciones `TIPOS → VARIABLES → FUNCIONES → COMPONENTE PRINCIPAL`. Los atajos se marcan con `ponytail:`.

```ts
// IMPORTACIONES
import type { Rol } from '@/tipos/dominio'; // Roles de la cuenta

// VARIABLES
const inicio_rol: Record<Rol, string> = { atleta: '/atleta/hoy', coach: '/coach/bandeja' }; // Área de inicio de cada rol

// FUNCIONES
// ¿La ruta es interna y del rol? Evita redirecciones abiertas (//evil.com, /\evil.com)
export function validar_siguiente(ruta_val: string | null, rol_val: Rol)
{
    if (!ruta_val || !ruta_val.startsWith('/') || ruta_val.startsWith('//') || ruta_val.startsWith('/\\'))
    {
        return null;
    }

    return ruta_val.startsWith(`/${rol_val}`) ? ruta_val : null;
}
```

## Estrategia de pruebas

- **Unitarias (Vitest, TDD):** `src/lib/cuenta.test.ts` se escribe **antes** de cada función. Cubre:
  - Reglas de contraseña y la coincidencia con su confirmación.
  - Correo.
  - El mapeo de cada código de `AuthError`, más uno desconocido.
  - `ruta_destino` para cada combinación de rol y onboarding.
  - `validar_siguiente` con `//`, `/\`, URL absoluta, `javascript:`, la ruta del otro rol, `null` y una ruta válida.
- **Base de datos:** casos nuevos en `supabase/tests/rls.sql`:
  - Un `signUp` con rol `coach` crea `perfiles_coach`.
  - Un rol `admin`, ausente o en mayúsculas da `atleta`.
  - El rol no se puede cambiar después.
  - Un atleta no lee el perfil de otro atleta.

  Se corren en el SQL Editor o en el Postgres local con stub.
- **Manual (paso 4):**
  - Registro → correo → callback → onboarding → login → acceso por rol.
  - Atleta en `/coach/bandeja` → redirige.
  - Sin sesión en `/atleta/hoy` → login con `siguiente`.
  - `siguiente=//evil.com` → se ignora.
  - Recuperar → nueva contraseña.
- **Revisión:** agentes test-engineer, security-auditor y code-reviewer, que no participaron en escribir el código.

## Límites

- **Siempre:**
  - En el servidor y en `proxy`, autorizar con `getClaims()` o `getUser()`, nunca con `getSession()`.
  - Solo la `anon key`.
  - Ningún token ni contraseña en `localStorage` ni en Zustand.
  - Ningún componente llama a Supabase directo.
  - Pasar lint, typecheck y pruebas antes de cada commit.
- **Preguntar antes:** dependencias nuevas, migraciones, cambios en archivos compartidos, cambios en la configuración remota de Auth y cualquier cambio en `componentes/landing/`.
- **Nunca:**
  - `service_role` en este módulo.
  - `dangerouslySetInnerHTML`.
  - Revelar si un correo existe.
  - Aceptar un `siguiente` externo.
  - Subir `.env.local`.

## Criterios de éxito

1. Sin sesión, cualquier ruta bajo `/atleta`, `/coach` u `/onboarding` responde con una redirección a `/acceso/login?siguiente=…` **desde el servidor**. Se comprueba con `curl -I` y sin JavaScript.
2. Un atleta autenticado que pide `/coach/bandeja` recibe una redirección a `/atleta/hoy`, y viceversa. También desde el servidor.
3. Un usuario con `onboarding_completado = false` que pide un área privada termina en `/onboarding`. Al completarlo, los datos quedan en `perfiles`, `perfiles_atleta` o `perfiles_coach` y `perfiles_disciplinas`.
4. Un `signUp` con `rol` distinto de `coach` deja `perfiles.rol = 'atleta'`. Un cliente no puede cambiar el rol después.
5. Un login fallido muestra exactamente "Correo o contraseña incorrectos". Un registro con un correo existente muestra la misma pantalla que uno nuevo.
6. No hay doble envío: el botón queda deshabilitado mientras la petición está en curso.
7. `grep -rn "virtus.cuentas\|correo_activo\|usuarios\[" src` no devuelve nada. Graphify no muestra referencias al sistema viejo.
8. `npm run lint`, `typecheck`, `test` y `build` pasan.
9. Los advisors de seguridad de Supabase no muestran hallazgos nuevos de severidad alta.
10. Desde el cliente de un atleta, `select` sobre el perfil de otro atleta devuelve 0 filas.

## Decisiones (2026-11-01)

1. **Dependencias:** se instaló `@supabase/ssr` 0.12.7. No se instalan TanStack Query ni zod; la validación usa el navegador y `lib/cuenta.ts`.
2. **Migración del rol** (`20261101000006_rol_en_registro.sql`), aprobada:
   - Solo `'coach'` exacto da coach; cualquier otro valor, atleta. El rol se copia a `app_metadata`.
   - Se revoca el `UPDATE` de la tabla `perfiles` y se otorgan solo `nombre`, `avatar_ruta`, `unidades` y `onboarding_completado`.
   - Incluye backfill de cuentas existentes.
   - Se aplica solo en **Virtus (`frubxebuuxiqivrkelxw`) = dev**, con `link`, `repair` y `db push`, que corre el usuario. Prod aún no existe.
   - `proxy` lee el rol solo de `app_metadata` y solo para redirigir; la autorización sigue en RLS.
   - Si el JWT real no trae `app_metadata.rol`, se detiene el trabajo y se propone un Custom Access Token Hook.
3. **Onboarding:** ver la tabla de flujos. Solo kg y cm; sin selector de unidades, sin conversión y sin imperial.
4. **Datos del atleta:**
   - Van en un store aparte, persistido por `user.id`, con una clave por usuario y marcado con `ponytail:`.
   - Al cerrar sesión se limpia el estado en memoria.
   - Se borra la clave vieja `virtus.cuentas` de `localStorage`, sin migrar sus datos.
   - Las exportaciones de `servicios/cuenta.ts` no cambian.
5. **Estilo:** `GUIA-DESARROLLO.md` (`TIPOS → VARIABLES`). Los atajos se marcan `// ponytail: <motivo>, revisar cuando <condición>`, y se cambia `shortcut:` por `ponytail:` en los archivos que se toquen y en la guía.
6. **Git:**
   - El usuario hace ramas, `add`, commits y push. Claude propone en cada punto la rama, el `git add` con archivos explícitos y el mensaje.
   - Primero va un commit `chore` en `main` con lo que no es del módulo; después se crea `feat/acceso`.
   - `useCuenta.ts` va en `feat/acceso`. `SPEC.md` no se commitea.
7. **ADR:** `adr/0001-rol-de-cuenta.md`, versionado. Es el único `.md` nuevo; planes y reportes van en el chat, y la deuda técnica en `docs/deuda-tecnica.md`.
8. **Auth remota** (revisada por el usuario en el panel): confirmación de correo activa; contraseña de 8 caracteres con minúscula, mayúscula y dígito (sin símbolo; el usuario lo quita en el panel); Site URL `http://localhost:3000`; Redirect URLs `http://localhost:3000/**`. No se usa la Management API.
9. **Comandos remotos:** los corre el usuario, marcados como "CORRE ESTO", con la carpeta, el momento y el resultado esperado.
10. **Pruebas:**
    - `rls.sql` se corre en el remoto de dev después del push.
    - La prueba real de `signUp` usa `l22211899@tectijuana.edu.mx`, agrupando los envíos.
    - Los usuarios de prueba se crean por Auth, nunca con `INSERT` a `auth.users`. La semilla va aparte de las migraciones.
11. **Login y registro se quedan en `/acceso` (2026-11-16).** Una sola pantalla con pestañas (`?modo=registro`) en lugar de `/acceso/login` y `/acceso/registro`. Funciona bien y separarla no le aporta nada al usuario. Las redirecciones de `/acceso` están cubiertas en `src/lib/cuenta.test.ts` y `src/proxy.test.ts`; si algún día se separan, esas pruebas avisan. Donde esta spec dice `/acceso/login` o `/acceso/registro`, léase `/acceso` y `/acceso?modo=registro`.

## Pendientes de la fase 1 (2026-11-03)

- **Prueba de redirección con sesión de coach** (`/atleta/hoy` y `/acceso` → `/coach/bandeja`): pendiente hasta registrar `l22211899+coach@tectijuana.edu.mx`. Si Supabase rechaza el correo o no llega la confirmación, pasa al paso 3. La lógica ya está cubierta en `src/lib/cuenta.test.ts`; falta la prueba con una sesión real.
- **Paso 2, onboarding y datos del atleta:** pantalla `/onboarding` que reemplaza `completar_perfil` (hoy marca `onboarding_completado` antes de guardar y no reintenta). Store aparte por `user.id` en lugar de `virtus.cuentas`, que hoy conserva perfil e historial local tras cerrar sesión. Se borra la clave vieja sin migrar sus datos.
- **Paso 3, pantallas de acceso:** recuperar contraseña, nueva contraseña y callback. Login y registro se quedan en `/acceso` (decisión del 2026-11-16).
- **Paso 4, cierre y pruebas manuales:** registro con un correo existente igual que uno nuevo (criterio 5; hoy dice "Ya existe una cuenta con ese correo"), recorrido manual completo de la estrategia de pruebas, advisors de seguridad (criterio 9), criterio 7 (`virtus.cuentas` fuera de `src`) y revisión con agentes.

## Fuera de alcance

- Seed de catálogos: el onboarding usa enums, no tablas de catálogo.
- Migrar historial, carreras y demás datos a Supabase.
- Borrar la cuenta de Auth: necesita `service_role` en una ruta de servidor y queda como atajo pendiente.
- OAuth y magic link.
