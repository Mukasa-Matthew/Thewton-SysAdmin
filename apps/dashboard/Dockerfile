# syntax=docker/dockerfile:1
# Build context must be the repo root (pnpm workspace).

FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /workspace
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/backend/package.json apps/backend/
COPY apps/dashboard/package.json apps/dashboard/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter dashboard
COPY apps/dashboard apps/dashboard

# Client-side settings are compiled into the bundle; see apps/dashboard/src/lib/config.ts.
ARG VITE_API_BASE_URL
ARG VITE_METRICS_REFRESH_MS
ARG VITE_LOGS_REFRESH_MS
ARG VITE_ALERTS_REFRESH_MS
ARG VITE_TOPOLOGY_REFRESH_MS
ARG VITE_SERVER_REFRESH_MS
RUN pnpm --filter dashboard run build

FROM nginx:1.27-alpine AS runtime
ENV DASHBOARD_LISTEN_PORT=80 \
    DASHBOARD_API_PREFIX=/api \
    AINA_BACKEND_URL=http://backend:8080
COPY apps/dashboard/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /workspace/apps/dashboard/dist /usr/share/nginx/html
EXPOSE 80
