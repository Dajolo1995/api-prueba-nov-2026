# syntax=docker/dockerfile:1

# ---------- base ----------
FROM node:22-alpine AS base
WORKDIR /app
# Yarn 4 con corepack; la versión sale de "packageManager" en package.json
# y el linker (node-modules) de .yarnrc.yml.
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

# ---------- deps ----------
FROM base AS deps
COPY package.json yarn.lock .yarnrc.yml ./
RUN yarn install --immutable

# ---------- dev (hot reload con ./src montado) ----------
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
COPY package.json yarn.lock .yarnrc.yml ./
RUN yarn workspaces focus --all --production \
    && yarn cache clean --all
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/main"]
