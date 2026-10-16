# VIRTUS

Plataforma web de entrenamiento para **hipertrofia, running y HYROX**. El atleta registra su sesión completa al terminar de entrenar, pide la revisión de su técnica a un coach e identifica máquinas con una foto. El coach revisa videos segundo a segundo, sigue el cumplimiento de sus atletas y les escribe mensajes.

Se usa solo en escritorio (ancho mínimo de 1024 px) y tiene tres roles: visitante, atleta y coach.

## Stack

| Pieza | Versión | Uso |
|---|---|---|
| [Next.js](https://nextjs.org) (App Router, Turbopack) | 16.4 | Rutas, layouts, metadata y build |
| React | 19.3 | Interfaz |
| TypeScript | 5 | Tipos de dominio y componentes |
| Tailwind CSS (`@theme`, sin `tailwind.config.js`) | 4 | Tokens de color, tipografía y movimiento |
| Zustand (`persist`) | 5 | Cuentas, sesión y datos en `localStorage` |
| Vitest | 5 | Pruebas de los cálculos de `src/lib/` |
| ESLint + `@stylistic/eslint-plugin` | 9 | Guía de estilo (llaves Allman, 4 espacios, punto y coma) |

Hoy no hay backend: las cuentas y los datos viven en el navegador. La siguiente etapa conecta Supabase cambiando solo `src/servicios/`.

## Cómo correrlo

Requiere **Node 22** o superior.

```bash
npm install
cp .env.example .env.local   # opcional: ninguna variable es obligatoria para desarrollo
npm run dev                  # http://localhost:3000
```

| Script | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo con Turbopack |
| `npm run build` / `npm start` | Build de producción y servidor |
| `npm run lint` | ESLint con la guía de estilo |
| `npm run typecheck` | Genera los tipos de rutas y corre `tsc --noEmit` |
| `npm run test` | Pruebas de Vitest |

Con `npm run dev` existe `/sistema-diseno`: el catálogo de tokens y componentes con sus variantes y estados. En producción responde 404.

Para probar sin registrarte: crea una cuenta de atleta en `/acceso?modo=registro` (se generan 20 días de datos de ejemplo) y, en otra ventana privada, una de coach en `/acceso?modo=registro&rol=coach`, que ya trae atletas de ejemplo.

## Estructura

```
├─ GUIA-DESARROLLO.md        # Arquitectura, convenciones y guía de estilo (léela antes de contribuir)
├─ .env.example              # Variables previstas, sin valores
├─ legacy/                   # Sitio original en HTML + JS (solo referencia; no se edita ni se importa)
├─ public/assets/            # marca/, imagenes/ y videos/ (comprimidos, con versión ligera y póster)
└─ src/
   ├─ app/
   │  ├─ (publico)/          # Landing y /acceso
   │  ├─ atleta/             # hoy, registro, escaner, plan, historial, records, coach, perfil
   │  │  ├─ running/         # actividad, registrar, bitacora, objetivos, analisis
   │  │  └─ hyrox/           # resumen, simulacro, analytics
   │  ├─ coach/              # bandeja, bandeja/[id_revision], atletas, atletas/[id_atleta], perfil
   │  └─ sistema-diseno/     # Catálogo (solo en desarrollo)
   ├─ componentes/
   │  ├─ ui/                 # Sistema de diseño: Boton, Kpi, Modal, NavegacionLateral…
   │  ├─ landing/  entrenamiento/  running/  hyrox/  escaner/  coaching/  perfil/  acceso/
   │  └─ graficas/           # Gráficas SVG portadas del original
   ├─ estado/                # Stores de Zustand
   ├─ servicios/             # ÚNICA capa que lee y escribe datos de dominio
   ├─ datos/                 # Listas fijas: módulos, estaciones HYROX, plantillas, navegación
   ├─ lib/                   # Cálculos puros con sus pruebas (*.test.ts)
   ├─ estilos/               # CSS de paridad de cada zona (app, running, hyrox, landing)
   └─ tipos/                 # Tipos de dominio
```

Regla de arquitectura: las pantallas nunca leen `localStorage` ni el store para datos de dominio; siempre pasan por `src/servicios/`.

## Guía de desarrollo

[`GUIA-DESARROLLO.md`](GUIA-DESARROLLO.md) reúne la arquitectura, el ciclo de trabajo y la guía de estilo obligatoria: nombres en `snake_case` en español, orden de secciones de cada archivo, llaves Allman y comentarios. ESLint hace cumplir la parte de formato.

## Variables de entorno

Están documentadas en [`.env.example`](.env.example). Hoy el código solo usa:

- `NEXT_PUBLIC_APP_ENV`: con `preview` muestra el aviso "Entorno de pruebas".
- `NEXT_PUBLIC_SITE_URL`: base de las URLs de Open Graph.

Las de Supabase y del servicio de IA quedan listas para la siguiente etapa. Las secretas no llevan el prefijo `NEXT_PUBLIC_`, así que nunca llegan al navegador.

## CI y despliegue

GitHub Actions (`.github/workflows/ci.yml`) corre `lint`, `typecheck`, `test` y `build` con Node 22 en cada push, en cada Pull Request y de forma manual.

Para desplegar en Vercel:

1. Importa el repositorio en Vercel; detecta Next.js solo.
2. En *Settings → General → Node.js Version*, elige **22.x**.
3. En *Settings → Environment Variables*, define `NEXT_PUBLIC_APP_ENV` por entorno: `production` en Production y `preview` en Preview. Opcional: `NEXT_PUBLIC_SITE_URL` con el dominio final en Production.

## Flujo de trabajo con Claude Code

La migración se hizo con Claude Code y tres plugins:

- **Graphify**: mapa de arquitectura del código (`graphify-out/`, fuera del repo) para consultar dependencias antes de mover o borrar algo.
- **Agent Skills**: ciclo de ingeniería por fases (plan, pruebas, revisión).
- **Ponytail**: la solución más pequeña que resuelve todo; los atajos pendientes llevan un comentario `shortcut:`.

`CLAUDE.md` es un archivo local, fuera del repo, que importa `GUIA-DESARROLLO.md` para que Claude Code siga las mismas reglas.
