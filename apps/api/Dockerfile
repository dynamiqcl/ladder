# Imagen de la API para Amazon ECS (Fargate). Construir desde la raíz del repo:
#   docker build -f apps/api/Dockerfile -t ladder-api .
# Migraciones (tarea única de ECS antes de desplegar):
#   docker run --env-file .env ladder-api node dist/db/migrar.js

FROM node:22-alpine AS base
WORKDIR /repo
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

FROM base AS build
RUN npm ci --workspace @ladder/shared --workspace @ladder/api --include-workspace-root
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build -w @ladder/shared && npm run build -w @ladder/api

FROM base AS deps
RUN npm ci --omit=dev --workspace @ladder/shared --workspace @ladder/api

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=build /repo/packages/shared/package.json ./packages/shared/package.json
COPY --from=build /repo/packages/shared/dist ./packages/shared/dist
COPY --from=build /repo/apps/api/package.json ./apps/api/package.json
COPY --from=build /repo/apps/api/dist ./apps/api/dist
COPY --from=build /repo/apps/api/migrations ./apps/api/migrations
WORKDIR /repo/apps/api
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://localhost:3000/api/salud || exit 1
CMD ["node", "dist/main.js"]
