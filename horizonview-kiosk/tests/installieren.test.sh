#!/usr/bin/env bash
# Prüft Einrichten, Update und Rückfall in einem eigenen Ordner: bash tests/installieren.test.sh
set -u
HERE="$(cd "$(dirname "$0")/.." && pwd)"
W="$(mktemp -d)"
trap 'rm -rf "$W"' EXIT
FAIL=0
ok() { if eval "$2"; then echo "ok   $1"; else echo "FEHLER $1"; FAIL=1; fi; }
mkdir -p "$W/bin" "$W/daten/horizonview-kiosk/electron-45.8.2" "$W/conf"
cmd() { printf '#!/bin/sh\n%s\n' "$2" >"$W/bin/$1"; chmod +x "$W/bin/$1"; }
cmd uname 'echo x86_64'
cmd id 'echo 1000'
cmd systemctl "echo \"\$*\" >>'$W/calls'"
cmd ldd true
cmd unshare true
# Statt des Browsers: Eine Fassung mit „kaputt“ startet nicht
B="$W/daten/horizonview-kiosk"
printf '#!/bin/sh\ngrep -q kaputt "$1/package.json" && exit 1\necho "laeuft $HVK_HOME"\n' >"$B/electron-45.8.2/electron"
chmod +x "$B/electron-45.8.2/electron"
run() { env -u DISPLAY -u WAYLAND_DISPLAY PATH="$W/bin:$PATH" XDG_DATA_HOME="$W/daten" XDG_CONFIG_HOME="$W/conf" bash "$@" 2>&1; }
pack() { rm -rf "$W/$1"; mkdir "$W/$1"; cp -R "$HERE/src" "$HERE/installieren.sh" "$W/$1/"; echo "{\"version\":\"$1\"}" >"$W/$1/package.json"; }
version() { sed 's/.*:"\(.*\)".*/\1/' "$B/app/package.json"; }

pack eins; pack zwei; pack kaputt
OUT=$(run "$W/eins/installieren.sh" --autostart --adresse 'http://192.0.2.1:8099/' --starten </dev/null)
ok "neu eingerichtet" '[ "$(version)" = eins ] && [ ! -f "$B/probe" ] && [ ! -d "$B/app.old" ]'
ok "Adresse eingetragen" 'grep -q "{\"url\":\"http://192.0.2.1:8099/\"}" "$W/conf/horizonview-kiosk/config.json"'
ok "startet mit dem Gerät" '[ -f "$W/conf/autostart/horizonview-kiosk.desktop" ] && grep -q start.sh "$W/conf/systemd/user/horizonview-kiosk.service"'
ok "ohne Oberfläche mit Hinweis" 'echo "$OUT" | grep -q "keine Oberfläche"'
ok "Start" 'run "$B/start.sh" | grep -q "laeuft $B"'

run "$W/zwei/installieren.sh" --probe --adresse 'http://192.0.2.9/' >/dev/null
ok "Update auf Probe" '[ "$(version)" = zwei ] && [ -d "$B/app.old" ] && [ "$(cat "$B/probe")" = 0 ]'
ok "vorhandene Adresse bleibt" 'grep -q 192.0.2.1 "$W/conf/horizonview-kiosk/config.json"'
ok "neue Fassung läuft" 'run "$B/start.sh" | grep -q laeuft'
# Das macht die App nach einer Minute selbst
rm -rf "$B/probe" "$B/app.old"

run "$W/kaputt/installieren.sh" --probe >/dev/null
ok "kaputte Fassung liegt da" '[ "$(version)" = kaputt ]'
for i in 1 2 3; do run "$B/start.sh" >/dev/null && FAIL=1; done
ok "drei Versuche" '[ "$(version)" = kaputt ]'
ok "danach läuft die alte wieder" 'run "$B/start.sh" | grep -q laeuft && [ "$(version)" = zwei ] && [ -d "$B/app.bad" ] && [ ! -f "$B/probe" ]'
run "$W/zwei/installieren.sh" --probe >/dev/null
ok "nächstes Update räumt auf" '[ ! -d "$B/app.bad" ]'
for bad in 'x"y' 'http://a b/' "http://a';id" 'javascript:1'; do
	rm -f "$W/conf/horizonview-kiosk/config.json"
	run "$W/zwei/installieren.sh" --adresse "$bad" >/dev/null
	ok "keine unsinnige Adresse: $bad" '[ ! -f "$W/conf/horizonview-kiosk/config.json" ]'
done
run "$W/zwei/installieren.sh" --entfernen --alles >/dev/null
ok "entfernt" '[ ! -d "$B" ] && [ ! -f "$W/conf/autostart/horizonview-kiosk.desktop" ]'
exit $FAIL
