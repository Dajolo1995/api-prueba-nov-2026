# syntax=docker/dockerfile:1

# ---------- base ----------
FROM node:22-alpine AS base
WORKDIR /app
# Yarn 4 (PnP) via corepack; the version comes from "packageManager" in package.json.
# The Yarn cache stays inside /app (not in root's $HOME) so the `node` user can read it in prod.
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    YARN_ENABLE_GLOBAL_CACHE=false
RUN corepack enable

# ---------- deps ----------
FROM base AS deps
COPY package.json yarn.lock ./
RUN yarn install --immutable

# ---------- dev (hot reload with ./src mounted) ----------
FROM deps AS dev
COPY . .
EXPOSE 3000
CMD ["yarn", "start:dev"]

# ---------- build ----------
FROM deps AS build
COPY . .
RUN yarn build

# ---------- prod ----------
FROM base AS prod
ENV NODE_ENV=production
COPY package.json yarn.lock ./
# With PnP the cache IS the installation (.yarn/cache), so it isn't deleted;
# only temporary files are cleaned up.
RUN yarn workspaces focus --all --production \
    && rm -rf /root/.yarn/berry/cache /tmp/*
COPY --from=build /app/dist ./dist
# PnP: without node_modules, node needs the Yarn resolution hooks.
ENV NODE_OPTIONS="--require /app/.pnp.cjs --experimental-loader /app/.pnp.loader.mjs"
RUN chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node", "dist/main"]
