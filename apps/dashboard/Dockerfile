# syntax=docker/dockerfile:1
# Build context must be the repo root (pnpm workspace).

FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /workspace
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/backend/package.json apps/backend/
COPY apps/dashboard/package.json apps/dashboard/
COPY packages/shared/package.json packages/shared/
COPY packages/ai-core/package.json packages/ai-core/
RUN pnpm install --frozen-lockfile --filter dashboard...
COPY apps/dashboard apps/dashboard

ARG NEXT_PUBLIC_API_BASE_URL=/api
ARG NEXT_PUBLIC_METRICS_REFRESH_MS=15000
ARG NEXT_PUBLIC_LOGS_REFRESH_MS=10000
ARG NEXT_PUBLIC_ALERTS_REFRESH_MS=15000
ARG NEXT_PUBLIC_TOPOLOGY_REFRESH_MS=30000
ARG NEXT_PUBLIC_SERVER_REFRESH_MS=30000
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL \
    NEXT_PUBLIC_METRICS_REFRESH_MS=$NEXT_PUBLIC_METRICS_REFRESH_MS \
    NEXT_PUBLIC_LOGS_REFRESH_MS=$NEXT_PUBLIC_LOGS_REFRESH_MS \
    NEXT_PUBLIC_ALERTS_REFRESH_MS=$NEXT_PUBLIC_ALERTS_REFRESH_MS \
    NEXT_PUBLIC_TOPOLOGY_REFRESH_MS=$NEXT_PUBLIC_TOPOLOGY_REFRESH_MS \
    NEXT_PUBLIC_SERVER_REFRESH_MS=$NEXT_PUBLIC_SERVER_REFRESH_MS \
    NEXT_TELEMETRY_DISABLED=1

RUN pnpm --filter dashboard run build

FROM nginx:1.27-alpine AS runtime
ENV DASHBOARD_LISTEN_PORT=80 \
    DASHBOARD_API_PREFIX=/api \
    AINA_BACKEND_URL=http://backend:8080
COPY apps/dashboard/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /workspace/apps/dashboard/out /usr/share/nginx/html
EXPOSE 80
