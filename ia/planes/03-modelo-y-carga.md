# 03 · Data model and initial load

Scope: English comments, entities and initial migration, users service, CSV analyzer, and an idempotent initial load (on startup and as a command).

## Decisions

### Cleanup
| # | Decision | Why |
|---|----------|-----|
| 1 | `ErrorService` methods changed from arrow properties to regular methods. | TypeScript only narrows after a `never` call when the callee is a declared method. With an arrow property, `if (!user) this.errors.notFound(...)` would not leave `user` non-null. |
| 2 | Translated the original Spanish comments in `docker-compose.yml` (on the `adminer` service) too. Only comment text changed in `db`/`adminer`. | The rule asks for every comment in English; service configuration is unchanged. |
| 3 | `PruebaService.getMessage` is a regular method wrapped in try/catch. | It follows the service rule, even though it is trivial. |

### Model and migration
| # | Decision | Why |
|---|----------|-----|
| 4 | **`upc_code CHAR(12)` with `CHECK (upc_code ~ '^[0-9]{12}$')`, not numeric.** A deliberate deviation from the PO's request. | UPCs can start with 0 (`010433218194`, Id 102); a numeric column would drop that digit. Verified in the DB. |
| 5 | `products` has no `category_id`. | The category is reached through the subcategory, so the two can never disagree. |
| 6 | Each entity exposes both the FK column (`categoryId`, `subCategoryId`, `roleId`) and the relation. | Inserts and filters can use the id without loading the relation. |
| 7 | Constraints and indexes have explicit names (`uq_*`, `fk_*`, `chk_*`, `idx_*`), and the entities use the same index names. | Readable `\d` output and error messages; entities and SQL stay consistent. |
| 8 | Extra: `CREATE UNIQUE INDEX uq_users_username_lower ON users (LOWER(username))`. | Login looks users up with `LOWER(username)`. This index serves that lookup and stops `Admin@x` and `admin@x` from both existing. |
| 9 | Extra: `CHECK (weight >= 1)` on `roles`. | 1 is the most privileged; 0 or a negative weight makes no sense. |
| 10 | `down()` drops the tables in reverse order (users → roles → products → subcategories → categories). | Indexes and constraints go with their tables. Verified with `yarn db:revert` + `yarn db:migrate`. |
| 11 | The app runs the migrations itself (`migrationsRun: true`). The glob picks `*.js` under `dist/` or `*.ts` under `src/` depending on how the code is running. | `dist/` also contains `.d.ts` files, which a `*.{ts,js}` glob would try to run as migrations. |
| 12 | `typeorm-ts-node-commonjs` **works** with this setup, so the scripts are unchanged. | The project compiles to CommonJS and Node 24 can `require` ESM packages. |
| 13 | `src/database/entities.ts` holds the explicit entity list for the CLI. | The app uses `autoLoadEntities`, while the CLI needs the list spelled out. |

### Users
| # | Decision | Why |
|---|----------|-----|
| 14 | `passwordHash` has `select: false`. Verified: `findAll` and `findById` return it as `undefined` and it does not appear in the JSON. Only `findByUsernameWithPassword` (QueryBuilder + `addSelect`) loads it. | It must never leave the service unless login needs it. |
| 15 | Passwords are **hashed with bcryptjs (10 rounds), never stored in plain text**, even though the PO asks for it. | Support resets passwords; it doesn't read them. A leaked plain-text table compromises every user, including on other sites where they reuse the password. |

### CSV analyzer
| # | Decision | Why |
|---|----------|-----|
| 16 | Normalization produces one warning per kind: trimming, and upper-casing (which lists both codes when both change). | Clear warnings; this file has 6 rows with exactly one warning each. |
| 17 | Exact duplicates are compared **after** normalization (trim and upper case). | `BEB` and ` beb ` are the same data. |
| 18 | Warnings are only reported for rows that are **loaded**. | A rejected row or a conflict loser is already reported elsewhere; that keeps "111 (6 warnings)" consistent. |
| 19 | On a conflict, the most recent `UpdatedDate` wins. A null date counts as the oldest, and on a tie the first row in the file wins. | A deterministic rule. |
| 20 | The owner of a subcategory is computed from rows that passed the per-row checks; on a tie, the first category in the file wins. | Rejected rows (bad UPC, etc.) shouldn't decide who owns a subcategory. |
| 21 | A rejected row with the wrong column count still reports any field that looks like a UPC. | Columns are shifted, so the UPC isn't in position 3. The report still identifies the row (Id 118 → `930103105183`). |
| 22 | A non-integer Id is stored as null with a warning (none in this file). | `source_id` is only for traceability. |
| 23 | Line numbers = record index + 1, assuming one line per record. | `analyzeRows` takes `string[][]` as specified. This file has no quoted line breaks. |
| 24 | Unit tests cover each rule, plus a regression test against the real `productos.csv` with the expected numbers. | If someone changes a rule, the test shows which number moved. |

### Load
| # | Decision | Why |
|---|----------|-----|
| 25 | **CSV:** it is at `api/productos.csv` (identical to `data/productos.csv`, which was in git). The api service mounts `./productos.csv:/data/productos.csv:ro`; `data/productos.csv` was removed from git and `data/.gitkeep` was added. | The prompt says not to move it. The two files are byte-for-byte identical, so nothing was lost. `.gitkeep` stays because `db` (which can't be changed) mounts `./data`. |
| 26 | Inserts go through QueryBuilder `.orIgnore().returning('id')` → `INSERT ... ON CONFLICT DO NOTHING RETURNING id`. | Postgres only returns the rows actually inserted, which gives the "inserted this run" count. |
| 27 | Products take the subcategory id **from the DB** by code. | If a subcategory was moved to another category from the app, the load respects that. |
| 28 | `seed-cli.env.ts` sets `SEED_ON_STARTUP=false` before `AppModule` is loaded. | `createApplicationContext` fires `onApplicationBootstrap`; without this, `yarn db:seed` on an empty DB would load twice (harmless, but duplicated logs). |
| 29 | If the startup load fails (bad header, CSV missing), **the app does not start** (`errors.handle` rethrows). | Better than serving an empty catalog without anyone noticing. With `restart: unless-stopped` the error repeats in the logs until it is fixed. |
| 30 | Private methods of `SeedService` are also wrapped in try/catch → `handle`; pure helpers (formatting, `console.table`) live outside the class. | The service rule, applied to every method. |
| 31 | `load-report.json` is written to the process working directory (`/app/load-report.json` in the container) and is ignored by git. To get it onto the host: `docker compose cp api:/app/load-report.json .` | Only `src/` is mounted; mounting a file that doesn't exist yet makes Docker create a directory. |
| 32 | Logs (summary, paths) are in English; reasons in the report are in Spanish. | Logs are for operators; the reasons are user-facing messages. |
| 33 | `db:seed` = `ts-node src/seed/seed.cli.ts` (works with ESM on Node 24, no variant needed). | Verified: inserts 0 on re-run. |

## Verification (2026-11-27)

- `yarn build` ✔ · `yarn lint` ✔ · `docker compose exec api yarn test` → 38/38 ✔ · `yarn test:e2e` ✔ · no Spanish comments in `src/` ✔
- `docker compose down -v` + rebuild → migration and automatic load:
  `Rows in file: 120 | Valid products: 111 (6 warnings) | Rejected: 7 | Exact duplicates: 1 | Conflicts: 1 | Accounted 120/120`
  `Totals: 5 categories, 17 subcategories, 111 products, 2 roles, 2 users` ✔
- Rejected 103, 104, 105, 112, 113, 114, 118 · duplicate 2 · conflict 9 vs 101 (101 kept) · warnings 107, 108, 111, 115, 116, 117 ✔
- `docker compose restart api` → "Startup load skipped: data already loaded (111 products)" ✔
- `yarn seed` → inserted 0 everywhere, same totals ✔
- `source_id = 102` → `010433218194` ✔ · both users with `$2b$` ✔ · `\d products` with CHECK, UNIQUE and FK ✔
- `yarn db:revert` / `yarn db:migrate` from the CLI ✔
