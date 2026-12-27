#!/usr/bin/with-contenv bashio

HASS_PORT=$(bashio::core.port)
export HASS_PORT
# Weg zu Home Assistant im Add-on-Netz, damit HA Anmeldungen am eigenen Port bestätigen kann
if bashio::var.true "$(bashio::core.ssl)"; then
  export HASS_INTERNAL="https://homeassistant:${HASS_PORT}"
else
  export HASS_INTERNAL="http://homeassistant:${HASS_PORT}"
fi

exec node /app/server.mjs
