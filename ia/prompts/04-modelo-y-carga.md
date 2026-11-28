# 04 · Modelo de datos, migración y carga del CSV

- **Herramienta:** Claude → Claude Code. Esta versión usaba TypeORM; en el prompt 06 lo cambié a Prisma.
- **Decisiones mías:**
  - Unifiqué en un solo prompt dos módulos que estaban planeados por separado (modelo y carga).
  - Roles como tabla propia con **peso y permisos**, el mismo esquema que uso en otro proyecto.
  - **Carga automática al arrancar** si no hay datos, más un comando manual.
  - Mi idea inicial era un admin con contraseña `1234`; la descarté y mantuve las credenciales del PDF, porque el evaluador entra con esas.
- **Revisión:** los números coincidieron exactamente (111 / 7 / 1 / 1 / 6). El agente había traducido un comentario original del `docker-compose.yml` de la empresa: **lo revertí**. Verifiqué en psql que los roles quedaron con sus pesos y permisos.

Extracto del prompt (en inglés, como los demás prompts al agente desde este punto):

```text
RULES
- yarn only, never npm or pnpm.
- Code comments and JSDoc ALWAYS in English. User-facing messages (API errors, validation messages, load report reasons) in Spanish.
- Every service method wrapped in try/catch calling this.errors.handle(error); throw HTTP errors only through ErrorService.
- Do not ask me about structure, names or configuration. Ask me ONLY if you are going to delete code I wrote.

STEP 0: Translate every code comment to English. Delete the temporary endpoint GET /api/prueba/error/:status.

STEP 1: Data model
- categories (code unique), subcategories (code unique, FK category), products (upc_code CHAR(12) with CHECK '^[0-9]{12}$', source_id not unique, nullable audit dates, FK subcategory; no category_id: the category comes through the subcategory), roles (code, name, weight, permissions TEXT[]), users (username unique, password_hash with select: false, FK role).
- Comment on upcCode: CHAR(12), not numeric, because UPCs can start with 0 (010433218194). Deliberate deviation from the PO's request.

STEP 2: One hand-written initial migration with down(); migrations run on startup.

STEP 3: CSV analyzer as a PURE function (testable, no DB):
 a) Unexpected header → throw.
 b) REJECT: column count != 9; UPC not /^\d{12}$/ (NEVER auto-fix); empty category or subcategory; subcategory under a category other than its owner (the category it appears with most often).
 c) NORMALIZE with warning: trim; codes to uppercase.
 d) WARNING (row loaded): invalid or impossible date (2026-02-30: check round-trip with toISOString) → null; UpdatedDate < DateAdded; empty description → null.
 e) DUPLICATES by UPC: identical row → skipped; different data → keep the most recent UpdatedDate and report the other.

STEP 4: Seed service
- One transaction, idempotent: re-running never duplicates and never overwrites app changes.
- Roles: admin (weight 1, all permissions), manager (weight 2, catalog.read + products.read).
- Users admin@prueba.local / Admin123! and manager@prueba.local / Manager123!, hashed with bcrypt (NEVER plain text, even though the PO asks for it).
- Summary with every row accounted for + load-report.json.
- Automatic load on startup if the products table is empty (SEED_ON_STARTUP), plus a manual `yarn seed` command.

VERIFICATION (expected numbers):
  Rows in file: 120 | Valid products: 111 (6 warnings) | Rejected: 7 | Exact duplicates: 1 | Conflicts: 1 | Accounted 120/120
  Rejected Ids: 103, 104, 105, 112, 113, 114, 118. Duplicate: 2. Conflict: 9 vs 101 (101 kept).
  Warnings: 107, 108, 111, 115, 116, 117.
  Second run inserts 0. source_id 102 → 010433218194 (leading zero kept).
```
