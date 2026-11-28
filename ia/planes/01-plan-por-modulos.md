# Plan de trabajo por módulos

Cada módulo se hizo con un prompt cerrado al agente y no pasaba al siguiente sin mi revisión y aprobación.

| # | Módulo | Historias | Prompt |
|---|---|---|---|
| 1 | Docker de la API y variables de entorno | Infraestructura | [01](../prompts/01-docker-api.md) |
| 2 | Servidor base: config, conexión a la BD, CORS, validación, filtro de errores | Base | [02](../prompts/02-servidor-base.md) |
| 3 | `ErrorService` por status | Validaciones y errores | [03](../prompts/03-error-service.md) |
| 4 | Modelo, migración y carga del CSV (unifiqué dos módulos en uno) | HU-01 | [04](../prompts/04-modelo-y-carga.md) |
| 5 | Auth con permisos + CRUD de usuarios, roles y productos, paginación y borrado lógico | HU-02, HU-03, HU-04 | [05](../prompts/05-auth-y-cruds.md) |
| 6 | Cambio de TypeORM a Prisma 6 | Calidad / mantenibilidad | [06](../prompts/06-migracion-a-prisma.md) |
| 7 | `/health` + healthcheck en docker-compose | HU-E2 | [07](../prompts/07-health.md) |
| 8 | Front: setup (Next 15, yarn 4, shadcn/ui) | Base | [08](../prompts/08-web-setup.md) |
| 9 | Front: cliente de API, sesión, login, logout y layout protegido | HU-03 | [09](../prompts/09-web-auth.md) |
| 10 | Front: listado paginado, detalle, formulario con selects dependientes y eliminar | HU-02, HU-04, HU-E3 | [10](../prompts/10-web-productos.md) |

Los tests (HU-E1) se fueron agregando dentro de cada módulo del back: al final hay 90 tests unitarios.

## Revisión por módulo

Por cada reporte del agente revisé:

1. Que la verificación del prompt se cumpliera, con los números esperados (por ejemplo, la carga del CSV: 111 / 7 / 1 / 1 / 6).
2. Las decisiones que tomó por su cuenta: aprobarlas, corregirlas o revertirlas.
3. Comprobación manual en la terminal (git, psql, docker compose, tests) y en el navegador.
4. Commits agrupados por módulo, hechos por mí.
