# 01 · Base server (config, PostgreSQL, CORS, validation, errors)

Scope: base server plus a test endpoint. No entities, migrations, data load, auth or products.

## Decisions

| # | Decision | Why |
|---|----------|-----|
| 1 | Added `.yarnrc.yml` with `nodeLinker: node-modules` and ran `yarn install`. Yarn removed its own `.pnp.cjs` / `.pnp.loader.mjs`. | The prompt says "yarn 4 con node-modules", but the repo was still PnP (no `.yarnrc.yml`). |
| 2 | Dockerfile simplified: no PnP hooks (`NODE_OPTIONS`), no `YARN_ENABLE_GLOBAL_CACHE`; `.yarnrc.yml` is copied in `deps`/`prod`, and prod goes back to `yarn cache clean`. | With node-modules, the PnP workarounds from [01-docker-api.md](01-docker-api.md) (decisions 5–8) no longer apply. |
| 3 | Kept the versions from `yarn add` (class-validator 0.15, csv-parse 7, dotenv 18, pg 8.23), in their own commit before the task's commits. | It was the user's change, still uncommitted. |
| 4 | `validateEnv` returns **the whole object** (with `PORT` converted to a number), not just the 4 required variables. | `ConfigService` serves whatever `validate` returns; otherwise optional ones like `CSV_PATH` would be lost. |
| 5 | `validateEnv` also rejects a `PORT` that isn't an integer between 1 and 65535. | A typo like `PORT=3OOO` fails at startup with a clear message instead of later. |
| 6 | `typeOrmConfigFactory` is a pure function `(ConfigService) => TypeOrmModuleOptions`, using `getOrThrow('DATABASE_URL')`. | Single source of options; the later `data-source.ts` (migrations) will be able to reuse it. |
| 7 | Global filter registered in `main.ts` with `useGlobalFilters`, not with `APP_FILTER`. | It has no dependencies to inject, and the prompt puts it in `main.ts`. |
| 8 | The filter returns `message` as is: a string, or a list of strings for `ValidationPipe` errors. | That keeps every validation error visible instead of joining them. |
| 9 | `path` = `request.originalUrl` (includes the query string). | It's the path the client actually requested. |
| 10 | `PruebaService.getMessage` is an arrow property; the controller uses a method. | Arrow functions, as requested; route decorators (`@Get`) need methods. |
| 11 | `test/app.e2e-spec.ts` now tests `GET /api/prueba` and loads only `PruebaModule`. | The old test pointed at the deleted `AppController`; loading `AppModule` would require a database. |
| 12 | Nothing installed. | Everything needed was already in `package.json`. |

## Verification (2026-11-27)

- `yarn build` ✔ · `yarn lint` ✔ · `yarn test:e2e` ✔
- Missing variables: `Error: Faltan variables de entorno obligatorias: PORT, JWT_SECRET` and the app doesn't start ✔
- Docker: `API escuchando en http://localhost:3000`, `TypeOrmCoreModule dependencies initialized`, no TypeORM errors ✔
- `GET /api/prueba` → `200 Hello world`, `Access-Control-Allow-Origin: *` ✔
- `GET /no-existe` → `404 {"statusCode":404,"message":"Cannot GET /no-existe","path":"/no-existe","timestamp":"…Z"}` ✔
- 500 branch (simulated error): `{statusCode:500, message:"Ocurrió un error inesperado", correlationId, path, timestamp}`; stack only in the log ✔
