# syntax=docker/dockerfile:1
# Build context must be the repo root (pnpm workspace).

FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /workspace
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/backend/package.json apps/backend/
COPY apps/dashboard/package.json apps/dashboard/
COPY packages/shared/package.json packages/shared/
COPY packages/ai-core/package.json packages/ai-core/

FROM base AS build
RUN pnpm install --frozen-lockfile --filter backend...
COPY packages/ai-core packages/ai-core
COPY packages/shared packages/shared
COPY apps/backend apps/backend
RUN pnpm --filter @aina/ai-core run build
RUN pnpm --filter backend exec prisma generate
RUN pnpm --filter backend run build

FROM base AS prod-deps
RUN pnpm install --frozen-lockfile --filter backend... --prod
COPY --from=build /workspace/packages/ai-core/package.json packages/ai-core/package.json
COPY --from=build /workspace/packages/ai-core/dist packages/ai-core/dist
COPY apps/backend/prisma apps/backend/prisma
RUN pnpm --filter backend exec prisma generate

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /workspace
COPY --from=prod-deps /workspace ./
COPY --from=build /workspace/apps/backend/dist apps/backend/dist
WORKDIR /workspace/apps/backend
EXPOSE 8080
# Apply pending migrations, then start the API.
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && node dist/main"]
