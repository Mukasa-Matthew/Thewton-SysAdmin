# syntax=docker/dockerfile:1
FROM prom/alertmanager:v0.28.1
COPY alertmanager.yml.template /etc/alertmanager/alertmanager.yml.template
COPY --chmod=755 alertmanager-entrypoint.sh /bin/aina-alertmanager-entrypoint.sh
ENTRYPOINT ["/bin/aina-alertmanager-entrypoint.sh"]
# Replaces the upstream CMD, which would pass a second --config.file.
CMD ["--storage.path=/alertmanager"]
