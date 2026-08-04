# syntax=docker/dockerfile:1
FROM alpine:3.22 AS render
RUN apk add --no-cache gettext
WORKDIR /render

ARG LOKI_URL=http://loki:3100
ARG PROMTAIL_HTTP_PORT=9080
ARG PROMTAIL_REFRESH_INTERVAL=10s
ARG DOCKER_SOCKET_URL=unix:///var/run/docker.sock

COPY promtail.yml.template ./

# Whitelisted so Promtail's own $1 relabel replacement survives rendering.
RUN envsubst '${LOKI_URL} ${PROMTAIL_HTTP_PORT} ${PROMTAIL_REFRESH_INTERVAL} ${DOCKER_SOCKET_URL}' \
      < promtail.yml.template > promtail.yml

FROM grafana/promtail:3.4.1
COPY --from=render /render/promtail.yml /etc/promtail/promtail.yml
