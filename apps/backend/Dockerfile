# syntax=docker/dockerfile:1
# Build context must be the repo root (pnpm workspace).

FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /workspace
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/backend/package.json apps/backend/
COPY apps/dashboard/package.json apps/dashboard/

FROM base AS build
RUN pnpm install --frozen-lockfile --filter backend
COPY apps/backend apps/backend
RUN pnpm --filter backend run build

FROM base AS prod-deps
RUN pnpm install --frozen-lockfile --filter backend --prod

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /workspace
COPY --from=prod-deps /workspace ./
COPY --from=build /workspace/apps/backend/dist apps/backend/dist
WORKDIR /workspace/apps/backend
EXPOSE 8080
CMD ["node", "dist/main"]
