# 01 · Docker and environment variables for the API

Scope: infrastructure only (Docker, compose, env vars, scripts). No business logic.

## Decisions

| # | Decision | Why |
|---|----------|-----|
| 1 | **Yarn 4.18 (PnP)** as the package manager, not npm. Nothing was deleted (`yarn.lock`, `.pnp.*`, `.yarn/` stay). | Explicit instruction from the user; it overrides the prompt's "npm". |
| 2 | `"packageManager": "yarn@4.18.0"` in `package.json`. | `node:22-alpine` ships Yarn 1 through corepack; without pinning it, the image would use classic Yarn, which doesn't understand the berry lockfile. |
| 3 | `yarn.lock` updated with `yarn install --mode=update-lockfile` **inside a throwaway container**, working on a copy. | Nothing installed on the host, and the image can use `yarn install --immutable` (reproducible build). |
| 4 | Dockerfile: `yarn install --immutable` instead of `npm install`; `yarn start:dev` / `yarn build`; prod uses `yarn workspaces focus --all --production`. | Yarn equivalents of the requested stages. |
| 5 | `YARN_ENABLE_GLOBAL_CACHE=false` in the image. | The cache lives in `/app/.yarn/cache`; otherwise it would sit in `/root` and the `node` user couldn't read it in prod. |
| 6 | Prod does **not** run `cache clean`. | With PnP the cache *is* the installation (there's no `node_modules`); deleting it breaks the app. |
| 7 | Prod: `NODE_OPTIONS="--require /app/.pnp.cjs --experimental-loader /app/.pnp.loader.mjs"` and `CMD ["node","dist/main"]`. | Without `node_modules`, plain `node` needs the PnP hooks. The loader is required because several `@nestjs/*` v12 packages are ESM-only. |
| 8 | `.dockerignore` also excludes `.pnp.cjs`, `.pnp.loader.mjs`, `.yarn/cache`, `.yarn/unplugged`, `.yarn/install-state.gz`. | The host ones point at macOS paths and binaries; the image generates its own for Linux (`COPY . .` would overwrite them). |
| 9 | `.gitignore`: removed `.env`, and added the standard Yarn block without zero-installs (`.pnp.*`, `.yarn/*` except patches/plugins/releases/sdks/versions). | `.env` must be versioned (the test requires it). The Yarn artifacts are generated per platform and include macOS binaries. |
| 10 | `PORT: 3000` fixed in the `api` service's `environment`. | The container always listens on 3000; `PORT` from `.env` only picks the host port (`${PORT:-3000}:3000`). Without this, changing `PORT` would break the mapping. |
| 11 | Script `migrate` = `docker compose exec api yarn db:migrate`. | Consistent with Yarn. |
| 12 | Dependency versions as requested; all compatible with the Nest 12 scaffold. The only unmet peer is `webpack` for `@nestjs/cli` (comes with the scaffold; not used because Nest builds with `tsc`). | Checked with `yarn explain peer-requirements`. |
| 13 | `productos.csv` moved (not copied) to `data/productos.csv`. | `db` and `api` mount `./data:/data:ro`. |
| 14 | `main.ts`: only `app.enableCors({ origin: '*' })` added; the port already came from `process.env.PORT ?? 3000`. | "Change nothing else". |
| 15 | Initial commit with the scaffold exactly as it came (including the original compose and CSV), before the task's commits. | So each later commit shows only its own change. |

## Verification (2026-11-27)

- `docker compose config` ✔
- `db` healthy, `api` logs `Nest application successfully started` ✔
- `curl` → `200 Hello World!` with `Access-Control-Allow-Origin: *` ✔
- `docker compose exec api sh -c 'ls /data'` → `productos.csv` ✔
- Hot reload: editing `src/` recompiles and the response changes ✔
- `prod` target: builds, runs as `node`, answers `Hello World!` ✔

Note: on the dev machine port 3000 was taken by another project, so the check used `PORT=3001 docker compose up` (a one-off host override; the compose default is still 3000).
