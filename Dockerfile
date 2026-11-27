# syntax=docker/dockerfile:1

# ---------- base ----------
FROM node:24-alpine AS base
WORKDIR /app
# Yarn 4 via corepack; the version comes from "packageManager" in package.json
# and the linker (node-modules) from .yarnrc.yml.
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
# Prisma is pinned to 6.19.3 on purpose: hide its "update available" banner.
ENV PRISMA_HIDE_UPDATE_MESSAGE=1
# Prisma's query engine links against OpenSSL, which Alpine does not ship by default.
RUN apk add --no-cache openssl && corepack enable

# ---------- deps ----------
FROM base AS deps
COPY package.json yarn.lock .yarnrc.yml ./
# The schema must be present before install: postinstall runs `prisma generate`.
COPY prisma ./prisma
RUN yarn install --immutable

# ---------- dev (hot reload with ./src mounted) ----------
FROM deps AS dev
COPY . .
EXPOSE 3000
# start:docker = prisma migrate deploy && nest start --watch
CMD ["yarn", "start:docker"]

# ---------- build ----------
FROM deps AS build
COPY . .
RUN yarn build

# ---------- prod ----------
FROM base AS prod
ENV NODE_ENV=production
COPY package.json yarn.lock .yarnrc.yml ./
COPY prisma ./prisma
# The prisma CLI is a dev dependency and is not installed here, so our
# postinstall (`prisma generate`) is removed from this image's package.json and
# the client generated in the build stage is copied instead. Migrations are
# applied with the dev image or CI (`yarn db:migrate`), not by this image.
RUN node -e "const f='package.json',p=require('./'+f);delete p.scripts.postinstall;require('fs').writeFileSync(f,JSON.stringify(p,null,2))" \
    && yarn workspaces focus --all --production \
    && yarn cache clean --all
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/main"]
