# Configs are baked in (instead of bind-mounted) so the stack runs even when
# the repo folder is not in Docker Desktop's file-sharing allowlist.
FROM prom/prometheus:v3.9.1
COPY prometheus.yml /etc/prometheus/prometheus.yml
COPY alert-rules.yml /etc/prometheus/alert-rules.yml
