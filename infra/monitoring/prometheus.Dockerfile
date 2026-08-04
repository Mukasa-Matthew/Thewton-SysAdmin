# syntax=docker/dockerfile:1
# Configs are rendered from templates at build time (instead of bind-mounted)
# so the stack runs even when the repo folder is not in Docker Desktop's
# file-sharing allowlist. Every value below is supplied by docker-compose.

FROM alpine:3.22 AS render
RUN apk add --no-cache gettext
WORKDIR /render

ARG AINA_BACKEND_URL=http://backend:8080
ARG ALERTMANAGER_TARGET=alertmanager:9093
ARG CADVISOR_TARGET=cadvisor:8080
ARG PROMETHEUS_SELF_TARGET=localhost:9090
ARG PROMETHEUS_SCRAPE_INTERVAL=15s
ARG PROMETHEUS_EVALUATION_INTERVAL=15s
ARG PROMETHEUS_SD_REFRESH_INTERVAL=30s
ARG ALERT_INSTANCE_DOWN_FOR=2m
ARG ALERT_CPU_THRESHOLD_PERCENT=90
ARG ALERT_CPU_FOR=10m
ARG ALERT_MEMORY_THRESHOLD_PERCENT=90
ARG ALERT_MEMORY_FOR=10m
ARG ALERT_DISK_THRESHOLD_PERCENT=85
ARG ALERT_DISK_FOR=15m
ARG METRICS_EXCLUDED_FSTYPES="tmpfs|overlay|squashfs"

COPY prometheus.yml.template alert-rules.yml.template ./

# The variable whitelist keeps envsubst away from Prometheus' own $labels
# templating in the alert rules.
RUN envsubst '${AINA_BACKEND_URL} ${ALERTMANAGER_TARGET} ${CADVISOR_TARGET} ${PROMETHEUS_SELF_TARGET} ${PROMETHEUS_SCRAPE_INTERVAL} ${PROMETHEUS_EVALUATION_INTERVAL} ${PROMETHEUS_SD_REFRESH_INTERVAL}' \
      < prometheus.yml.template > prometheus.yml \
 && envsubst '${ALERT_INSTANCE_DOWN_FOR} ${ALERT_CPU_THRESHOLD_PERCENT} ${ALERT_CPU_FOR} ${ALERT_MEMORY_THRESHOLD_PERCENT} ${ALERT_MEMORY_FOR} ${ALERT_DISK_THRESHOLD_PERCENT} ${ALERT_DISK_FOR} ${METRICS_EXCLUDED_FSTYPES}' \
      < alert-rules.yml.template > alert-rules.yml

FROM prom/prometheus:v3.9.1
COPY --from=render /render/prometheus.yml /etc/prometheus/prometheus.yml
COPY --from=render /render/alert-rules.yml /etc/prometheus/alert-rules.yml
