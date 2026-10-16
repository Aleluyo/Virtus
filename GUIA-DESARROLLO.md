# VIRTUS · Guía de desarrollo

Documento de consulta del proyecto: arquitectura, convenciones y guía de estilo de código. Proyecto: migración del frontend de VIRTUS (HTML + JS vanilla en `legacy/`) a **Next.js (App Router) + TypeScript + Tailwind CSS + Zustand**, con paridad visual y funcional. `legacy/` es solo referencia: no se edita, no se lintea y no se importa.

## Orden de prioridad cuando haya conflicto

1. Esta guía y el prompt de migración.
2. La paridad con `legacy/`.
3. Las sugerencias de los plugins (Graphify, Agent Skills, Ponytail).

Ningún plugin puede quitar comentarios, cambiar la convención de nombres ni alterar el orden de secciones de la guía de estilo.

## Ciclo de cada fase

`/plan` → implementación → `/test` (si hubo cambios en `src/lib/`) → `npm run lint`, `typecheck`, `test` y `build` → `/ponytail-review` → mensaje de commit propuesto → **checkpoint (detente y espera revisión)**.

- Rama de trabajo: `main` (la migración ya se integró y `migracion-next` se eliminó). Claude no hace push sin que el usuario lo pida.
- **Los commits los hace el usuario.** Claude no ejecuta `git commit` ni deja archivos en staging; solo propone el mensaje en español (ej. `feat(landing): migrar preloader y portal de módulos`).
- Los reportes de Claude (`docs/`, `.claude/`) y `graphify-out/` están en `.gitignore` y no se suben al repo.
- Si algo es ambiguo o no está cubierto, pregunta. No supongas.
- Antes de mover o eliminar una función o componente, consulta sus dependencias con `graphify query "<pregunta>"` o `graphify path "A" "B"`.
- Atajos pendientes: comentario `shortcut:` en español que explique qué falta.

---

## GUÍA DE ESTILO DE CÓDIGO (OBLIGATORIA)

### 1. Nombres
- **snake_case en español** para variables, constantes, funciones, props, parámetros, claves de objetos propios y nombres de archivo que no sean componentes. Se permiten abreviaturas si el nombre es muy largo. Si hay números, también van unidos con guion bajo: `meta_5_km`, `split_km_3`, `calc_ritmo_km`, `vec_tiempos`.
- **PascalCase** solo donde React o TypeScript lo exigen: componentes (`TarjetaEjercicio`) y tipos o interfaces (`Simulacro`, `PropsBoton`). Los archivos de componente llevan el nombre del componente: `TarjetaEjercicio.tsx`.
- **Excepción obligatoria:** los hooks personalizados y los stores de Zustand empiezan con `use` en camelCase (`useSesionEntrenamiento`), porque ESLint de React solo los reconoce así.
- Sin `ñ` ni acentos en identificadores ni en nombres de archivo (`Pestanas`, `configuracion`).
- Carpetas de rutas en español, minúsculas y con guion medio: `preguntas-frecuentes`, `como-funciona`.
- Los archivos especiales de Next (`page.tsx`, `layout.tsx`, `globals.css`, etc.) y las variables CSS (`--color-acento`) conservan su formato obligatorio.

### 2. Orden de cada archivo (secciones con comentario en MAYÚSCULAS)
1. `'use client'`, solo si aplica. Siempre va en la primera línea.
2. `// IMPORTACIONES`: imports con nombre completo, **sin renombrar con `as`** y sin `import * as`. Cada import lleva su comentario a la derecha. Se permite el alias de ruta `@/`.
3. `// TIPOS`: interfaces y tipos. Es el equivalente a la sección de clases y estructuras. Se omite si no aplica.
4. `// VARIABLES`: constantes del módulo, `metadata` de Next, listas y diccionarios de configuración.
5. `// FUNCIONES`: funciones auxiliares y subcomponentes. **Las más simples (las últimas en llamarse) van arriba y las más complejas (las que llaman a otras) van abajo.** Así el flujo se lee desde el fondo hacia arriba.
6. `// COMPONENTE PRINCIPAL`: el `export default`, al final. Es el equivalente al punto de partida. Dentro sigue este orden: estado y hooks, luego manejadores (simples arriba, complejos abajo), y al final el `return` con el JSX.

Ejemplo de referencia:

```tsx
'use client'

// IMPORTACIONES
import { useState } from 'react'; // Estado local del componente
import Boton from '@/componentes/ui/Boton'; // Botón con variantes de la marca

// TIPOS
interface PropsRegistroCarrera
{
    peso_perfil: number;
}

// VARIABLES
const tipos_carrera = ['Rodaje', 'Series', 'Tempo', 'Fondo']; // Tipos de carrera disponibles

// FUNCIONES
// Convierte segundos a formato mm:ss
function formatear_tiempo(segundos_val: number)
{
    const minutos_val = Math.floor(segundos_val / 60); // Minutos completos
    const resto_val = segundos_val % 60; // Segundos restantes

    return `${minutos_val}:${String(resto_val).padStart(2, '0')}`;
}

// Calcula el ritmo por kilómetro a partir de distancia y tiempo
function calc_ritmo_km(distancia_km: number, tiempo_seg: number)
{
    return formatear_tiempo(Math.round(tiempo_seg / distancia_km));
}

// COMPONENTE PRINCIPAL
export default function RegistroCarrera({ peso_perfil }: PropsRegistroCarrera)
{
    const [distancia_km, set_distancia_km] = useState(0); // Distancia capturada

    // Guardar carrera y limpiar formulario
    function manejar_guardar()
    {
        set_distancia_km(0);
    }

    return (
        <form onSubmit={manejar_guardar}>
            ...
        </form>
    );
}
```

### 3. Formato
- Sangría de 4 espacios. Las sentencias terminan con punto y coma.
- **Llaves estilo Allman** en funciones, `if`/`else`, ciclos, `try`/`catch`, interfaces y componentes: la llave de apertura va en su propia línea. Los objetos literales, el JSX y las arrow functions cortas dentro de JSX conservan su forma normal.
- Cuando hay muchos parámetros extensos, cada uno va en su línea y el paréntesis de cierre en una línea propia:
  ```ts
  crear_simulacro(categoria_val,
      tiempos_estaciones,
      splits_carrera,
      tiempos_roxzone
  );
  ```
- Espacios alrededor de los operadores (`total_val = total_val + 1`). Línea en blanco entre bloques, funciones, ciclos y antes de `return`, `break` y `continue`.
- **No alinees** valores ni comentarios con espacios extra. La única excepción es un bloque continuo de comentarios.
- Comillas simples en TS. Comillas dobles en atributos JSX.

### 4. Comentarios (en español)
- **Comentario en la línea anterior:** solo para secciones, funciones, componentes, ciclos, estructuras condicionales y pasos del algoritmo.
- **Comentario a la derecha**, separado por un solo espacio: para explicar esa línea concreta. Los imports siempre se comentan así.
- El estilo es muy explícito: todo bloque relevante lleva su comentario.

### 5. Criterios
- Pasa los valores invariables directamente como parámetro, sin crear una variable previa. Solo se asigna variable cuando el valor viene del usuario o cuando es una lista o diccionario reutilizado (por ejemplo: navegación, módulos de la landing, estaciones HYROX, categorías).
- Sin código de relleno: sin barrels `index.ts` innecesarios, sin clases donde basta una función, sin abstracciones que no se usen.
- Sin `console.log` en el código final. Sin títulos ni mensajes de inicialización.
- Sin `dangerouslySetInnerHTML`. React ya escapa el texto, así que la función `esc()` del original desaparece.
- La regla de "terminar con una pausa" de la guía original no aplica en una app web.

### 6. Lint
ESLint hace cumplir lo anterior. Usa `@stylistic/eslint-plugin` con `brace-style: allman` (permitiendo una sola línea), `indent: 4` y `semi: always`, además de `eslint-config-next`. **No se usa Prettier**, porque no soporta Allman. `legacy/` y `graphify-out/` quedan excluidos de lint y de TypeScript.

---

## Arquitectura (resumen)

- `src/servicios/` es la **única** capa que lee o escribe datos de dominio (hoy Zustand con `persist`, mañana Supabase). Pantallas y componentes nunca leen `localStorage` ni el store directamente para datos de dominio.
- `src/lib/`: cálculos puros con pruebas Vitest junto al archivo (`calculos_running.test.ts`).
- `src/datos/`: listas fijas (módulos de la landing, estaciones HYROX, logros, plantillas de rutina).
- Inventario y mapeo legacy → Next: `docs/inventario-migracion.md`.
- `'use client';` se escribe con punto y coma, porque el lint lo exige (regla de punto y coma de la sección 3).
- Tailwind v4 se procesa con Turbopack (`@tailwindcss/turbopack`), decisión del usuario. Los tokens viven en `src/app/globals.css` (`@theme`), sin `tailwind.config.js`.
- **Excepción de formato en CSS:** el estilo Allman aplica a TS/TSX. En los `.css` la llave va en la misma línea, porque Tailwind v4 ignora `@theme` y `@utility` si la llave está en la línea siguiente (comprobado en la Fase 2).
- `@theme static`: Tailwind escribe siempre todas las variables de color, aunque ninguna clase las use (las gráficas y estilos en línea usan `var(--color-…)`).
- Next.js 16.4 trae cambios que no coinciden con versiones anteriores: antes de usar una API de Next, consulta `node_modules/next/dist/docs/`. `next.config.ts` tiene `agentRules: false` para que `next dev` no genere `AGENTS.md`.
- `experimental.instantInsights.validationLevel: 'manual-warning'` en `next.config.ts`: las áreas con sesión se pintan en el cliente desde `localStorage`, así que la validación de navegación instantánea solo corre en los segmentos que declaren `instant`.
- `/sistema-diseno` solo existe en desarrollo (`notFound()` en producción) y es el catálogo de tokens y componentes.
- Hidratación de `useCuenta`: el aviso de "hidratado" se registra con `useCuenta.persist.onFinishHydration` **después** de crear el store. Dentro de `onRehydrateStorage` no se puede usar `useCuenta`, porque `localStorage` es síncrono y la hidratación ocurre antes de que exista la constante; si se hace, la guardia de sesión deja en blanco todas las áreas privadas.
