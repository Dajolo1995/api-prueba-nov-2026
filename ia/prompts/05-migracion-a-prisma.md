# 06 · Cambio de TypeORM a Prisma 6

- **Herramienta:** Claude → Claude Code.
- **Decisión mía:** con el back ya funcionando sobre TypeORM, decidí pasarlo a Prisma. TypeORM lo propuso la IA, pero yo trabajo con Prisma (`findMany`, `findUnique`, `create`, `update`, SQL cuando hace falta). En la defensa tengo que hacer un cambio en vivo, y prefiero un código que pueda explicar línea por línea. Fijé la **versión 6**, la que conozco, sin los cambios de configuración de la 7.
- **Condición que puse:** el comportamiento externo de la API tenía que quedar **idéntico**.
- **Revisión:** el agente comparó las respuestas con el mismo script de curl antes y después: idénticas. En esa comparación apareció un bug real (`contains` de Prisma no escapa `%` ni `_`, y `?search=%` devolvía todo), que se corrigió. Quedó un punto a tener en cuenta: `prisma migrate dev` intenta borrar los índices parciales que no están en el schema, así que las migraciones nuevas se generan con `--create-only` y se revisan antes de aplicarlas.

Extracto del prompt:

```text
GOAL: replace TypeORM with Prisma 6 as the ONLY data access layer. The API's external behavior must stay EXACTLY the same: same endpoints, same request/response shapes, same status codes, same messages, same business rules.

- prisma@6.19.3 and @prisma/client@6.19.3, EXACT versions. Do NOT use Prisma 7 or 8.
- Remove typeorm completely: `grep -ri typeorm src package.json` must return nothing.
- schema.prisma with @@map/@map so the DB keeps snake_case names.
- One baseline migration + the SQL Prisma can't express, appended by hand: CHECK on upc_code and the partial unique indexes WHERE deleted_at IS NULL.
- PrismaService with a global omit so passwordHash never comes back by default; only the login asks for it.
- Plain Prisma calls: findMany, findFirst, findUnique, count, create, update, createMany. Pagination with $transaction([findMany, count]).
- Soft delete done EXPLICITLY (deletedAt: null in every read; delete = update deletedAt). No extensions or middleware.
- No $queryRaw in services. The only raw SQL is the migration.
- ErrorService.handle: P2002 → 409, P2025 → 404.
- Same tests, rewritten with PrismaService mocks.
- Verification: the same curls as the previous module must give the same results. Leave the DB clean at the end.
```
