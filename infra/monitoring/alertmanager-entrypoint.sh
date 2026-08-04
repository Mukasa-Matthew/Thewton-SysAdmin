#!/bin/sh
# Renders the Alertmanager config from its template using runtime environment
# variables, then hands over to Alertmanager. Rendering at start (rather than
# at build time) keeps ALERTMANAGER_WEBHOOK_TOKEN out of the image.
set -eu

: "${AINA_BACKEND_URL:=http://backend:8080}"
: "${ALERT_GROUP_WAIT:=10s}"
: "${ALERT_GROUP_INTERVAL:=1m}"
: "${ALERT_REPEAT_INTERVAL:=4h}"
: "${ALERTMANAGER_WEBHOOK_TOKEN:=}"

WEBHOOK_URL="${AINA_BACKEND_URL}/alerts/webhook"

if [ -n "${ALERTMANAGER_WEBHOOK_TOKEN}" ]; then
  WEBHOOK_URL="${WEBHOOK_URL}?token=${ALERTMANAGER_WEBHOOK_TOKEN}"
fi

CONFIG_FILE=/tmp/alertmanager.yml

sed \
  -e "s#__WEBHOOK_URL__#${WEBHOOK_URL}#" \
  -e "s#__GROUP_WAIT__#${ALERT_GROUP_WAIT}#" \
  -e "s#__GROUP_INTERVAL__#${ALERT_GROUP_INTERVAL}#" \
  -e "s#__REPEAT_INTERVAL__#${ALERT_REPEAT_INTERVAL}#" \
  /etc/alertmanager/alertmanager.yml.template >"${CONFIG_FILE}"

exec /bin/alertmanager --config.file="${CONFIG_FILE}" "$@"
