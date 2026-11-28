# 08 · Front: creación y configuración

- **Herramienta:** Claude → Claude Code.
- **Decisiones mías:** el front corre **local, sin Docker** (la primera propuesta lo metía en Docker), con **yarn 4**, y primero solo configuración e instalación de dependencias, sin pantallas.
- **Revisión:** el componente `form` de shadcn está deprecado en la versión actual; el agente usó su reemplazo `field`. Lo acepté.

Extracto del prompt:

```text
GOAL: ONLY create and configure web/ and install its dependencies. No screens, no business components, no API calls.

RULES
- YARN 4 via corepack with nodeLinker: node-modules (NEVER Plug'n'Play).
- Components and pages ALWAYS: const ComponentName = () => { ... }; export default ComponentName; at the end. NEVER `export default function`.
- Code comments in English; UI texts in Spanish.
- Do NOT make git commits. Do NOT create any .md file.

STEPS
- create-next-app@15 (TypeScript, Tailwind, App Router, src/), scripts on port 3001.
- web/.env with NEXT_PUBLIC_API_URL=http://localhost:3000. Do NOT create NEXT_PUBLIC_JWT_SECRET: the JWT secret lives only in the API (a NEXT_PUBLIC_ variable ends up in the browser bundle).
- Dependencies: @tanstack/react-query, react-hook-form, zod, @hookform/resolvers, jwt-decode, sonner, lucide-react.
- shadcn/ui: button, input, label, select, table, card, alert-dialog, badge, sonner, skeleton, pagination, dropdown-menu.

VERIFICATION: yarn 4.19.0, node_modules without .pnp.cjs, yarn lint and yarn build pass, yarn dev shows the home page.
```
