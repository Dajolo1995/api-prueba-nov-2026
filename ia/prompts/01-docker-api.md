# 01 · Docker de la API y variables de entorno

- **Herramienta:** Claude (redacción del prompt) → Claude Code (ejecución).
- **Objetivo:** que la API corra dentro de Docker sin instalar dependencias en mi máquina, con yarn 4 y Postgres en el puerto 5151.
- **Revisión:** el puerto 3000 estaba ocupado por un proceso viejo (lo liberé a mano) y en pgAdmin tuve que conectar por `host.docker.internal`. Verifiqué los contenedores con `docker compose ps`.

```text
Contexto: prueba técnica "Catálogo de Productos UPC" con NestJS. Trabajas en la carpeta api/, que ya tiene un proyecto Nest recién creado (src/, test/, package.json, nest-cli.json, tsconfig*.json, jest.config.ts, .oxlintrc.json, .prettierrc), más docker-compose.yml (entregado por la empresa) y productos.csv.

REGLAS DE TRABAJO
- Gestor de paquetes: YARN 4 (Berry) vía corepack, con nodeLinker: node-modules (NUNCA Plug'n'Play). Nada de npm ni pnpm.
- NO instales dependencias en mi máquina. Todo se instala y corre dentro de Docker.
- Borra sin preguntar cualquier rastro de instalaciones fallidas o de otro gestor: node_modules, .pnp.cjs, .pnp.loader.mjs, .yarn/install-state.gz, .yarn/cache, package-lock.json, pnpm-lock.yaml. Si hay un yarn.lock vacío o roto, bórralo también (se genera dentro de Docker).
- No me preguntes por estructura, nombres, versiones ni configuración. Decide con el criterio de este prompt y anota cada decisión en ia/planes/01-docker-api.md. Pregúntame SOLO si vas a borrar código que yo haya escrito o si algo no se puede revertir.
- No implementes lógica de negocio (carga, auth, productos). Esta tarea es solo infraestructura de Docker y variables de entorno.

TAREA
1) Yarn
   - En package.json: "packageManager": "yarn@4.19.0".
   - api/.yarnrc.yml con:
       nodeLinker: node-modules
       enableTelemetry: false
   - En .gitignore (Yarn 4 sin zero-installs):
       .yarn/*
       !.yarn/patches
       !.yarn/plugins
       !.yarn/releases
       !.yarn/sdks
       !.yarn/versions
       .pnp.*
   - yarn.lock SÍ se versiona.

2) Mueve productos.csv a api/data/productos.csv. El compose monta ./data:/data.

3) docker-compose.yml: NO modifiques los servicios `db` ni `adminer` ni el volumen `pgdata`. Agrega un servicio `api`:
   - build: context ".", target "dev"
   - container_name: prueba-upc-api, restart: unless-stopped
   - env_file: .env
   - environment:
       DATABASE_URL: postgresql://${POSTGRES_USER:-prueba}:${POSTGRES_PASSWORD:-prueba123}@db:5432/${POSTGRES_DB:-productos_upc}
       CSV_PATH: /data/productos.csv
       TZ: UTC
     (dentro de la red de Docker la BD es el host `db` en el puerto 5432, no localhost:5151)
   - ports: "${PORT:-3000}:3000"
   - volumes: ./src:/app/src (hot reload) y ./data:/data:ro
   - depends_on: db con condition: service_healthy
   - Todavía sin healthcheck: /health se crea en otra tarea.

4) api/Dockerfile multi-stage con node:22-alpine:
   - base:
       WORKDIR /app
       RUN rm -f /usr/local/bin/yarn /usr/local/bin/yarnpkg && corepack enable
       (la imagen trae yarn 1 clásico; se quita para que corepack active el yarn 4 del packageManager)
   - deps: COPY package.json yarn.lock* .yarnrc.yml ./ y RUN yarn install
       (si no hay yarn.lock, yarn lo genera dentro de la imagen)
   - dev: FROM deps, COPY . ., EXPOSE 3000, CMD ["yarn","start:dev"]
   - build: FROM deps, COPY . ., RUN yarn build
   - prod: FROM base, ENV NODE_ENV=production, COPY package.json yarn.lock .yarnrc.yml,
       RUN yarn workspaces focus --all --production && yarn cache clean --all,
       COPY --from=build /app/dist ./dist, USER node, CMD ["node","dist/main"]

5) api/.dockerignore: node_modules, dist, coverage, .git, *.log, .env, data, .yarn/cache, .yarn/install-state.gz, .pnp.*

6) api/.env y api/.env.example con contenido idéntico (los dos se versionan en git, la prueba lo exige; quita .env del .gitignore si aparece):
   # --- PostgreSQL (lo usa docker-compose) ---
   POSTGRES_DB=productos_upc
   POSTGRES_USER=prueba
   POSTGRES_PASSWORD=prueba123
   POSTGRES_PORT=5151
   # --- API ---
   PORT=3000
   DATABASE_URL=postgresql://prueba:prueba123@localhost:5151/productos_upc
   JWT_SECRET=cambia-este-secreto-en-produccion-6f1c2a9e
   JWT_EXPIRES_IN=24h
   CSV_PATH=/data/productos.csv

7) api/package.json
   - Agrega a "dependencies" (solo editar el archivo, NO instalar):
     "@nestjs/config", "@nestjs/jwt", "@nestjs/terminus", "@nestjs/typeorm", "bcryptjs", "class-transformer",
     "class-validator", "csv-parse", "dotenv", "pg", "typeorm"
     Si alguna choca con las versiones de @nestjs/* del scaffold, ajústala a la compatible y anótalo.
   - Agrega a "scripts":
     "docker": "docker compose up --attach api",
     "docker:build": "docker compose up --build --attach api",
     "docker:down": "docker compose down",
     "docker:reset": "docker compose down -v",
     "migrate": "docker compose exec api yarn db:migrate"

8) main.ts: el puerto sale de process.env.PORT con 3000 por defecto. CORS abierto a todos: app.enableCors({ origin: '*' }). No cambies nada más.

VERIFICACIÓN (obligatoria antes de terminar)
- docker compose config es válido.
- yarn docker:build levanta db (healthy) y api; en los logs de api sale "Nest application successfully started".
- curl http://localhost:3000 responde.
- docker compose exec api sh -c 'yarn --version && ls /data' muestra 4.19.0 y productos.csv.
- Copia el yarn.lock generado en el contenedor al repo para versionarlo.
- Si algo falla, corrígelo tú y vuelve a verificar. No me devuelvas el error sin haberlo intentado.

AL TERMINAR: dame un resumen corto con lo que hiciste, lo que decidiste y los comandos para levantar el proyecto.
```
