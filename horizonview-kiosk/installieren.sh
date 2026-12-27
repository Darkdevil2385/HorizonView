#!/usr/bin/env bash
# HorizonView Kiosk einrichten. Als der Benutzer starten, unter dem die Oberfläche läuft, ohne sudo.
#   bash installieren.sh               App einrichten, noch nichts starten
#   bash installieren.sh --autostart   zusätzlich mit dem Gerät starten
#   bash installieren.sh --kein-autostart
#   bash installieren.sh --adresse URL HorizonView schon eintragen, wenn noch keine Adresse da ist
#   bash installieren.sh --starten     danach gleich starten
#   bash installieren.sh --entfernen   App wieder löschen (--alles: auch Adresse und Anmeldung)
# Alles landet im Benutzerordner, am System ändert sich nichts.
set -euo pipefail

ELECTRON=45.8.2
SUM_x64=fac4e412c83c71d4fe78c098aba46486db84e76e7511bce28dfe914ee2c737a3
SUM_arm64=95495383472fad0dd0ad369db46ec53b59ec74b47ce44efc3f67011b8b31eecc

FROM=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
DATA=${XDG_DATA_HOME:-$HOME/.local/share}
CONF=${XDG_CONFIG_HOME:-$HOME/.config}
HOME_DIR=$DATA/horizonview-kiosk
UNIT=$CONF/systemd/user/horizonview-kiosk.service
MENU=$DATA/applications/horizonview-kiosk.desktop
AUTO=$CONF/autostart/horizonview-kiosk.desktop
RUN='systemctl --user import-environment DISPLAY WAYLAND_DISPLAY XAUTHORITY XDG_SESSION_TYPE XDG_CURRENT_DESKTOP 2>/dev/null; systemctl --user start --no-block horizonview-kiosk.service'

say() { printf '%s\n' "$*"; }
die() { printf 'Abgebrochen: %s\n' "$*" >&2; exit 1; }
ctl() { systemctl --user "$@" 2>/dev/null || true; }

[ "$(id -u)" != 0 ] || die "bitte ohne sudo starten, als der Benutzer der Oberfläche."

autostart= remove= all= probe= url= begin=
while [ $# -gt 0 ]; do
	arg=$1
	shift
	case $arg in
		# Update aus der laufenden App: Die alte Fassung bleibt liegen, bis sich die neue bewährt hat
		--probe) probe=yes ;;
		--starten) begin=yes ;;
		--adresse) url=${1:-}; shift || true ;;
		--autostart) autostart=yes ;;
		--kein-autostart) autostart=no ;;
		--entfernen) remove=yes ;;
		--alles) all=yes ;;
		*) die "$arg kenne ich nicht." ;;
	esac
done

if [ -n "$remove" ]; then
	ctl stop horizonview-kiosk.service
	rm -f -- "$UNIT" "$MENU" "$AUTO"
	rm -rf -- "$HOME_DIR"
	[ -z "$all" ] || rm -rf -- "$CONF/horizonview-kiosk"
	ctl daemon-reload
	say "HorizonView Kiosk ist entfernt."
	exit 0
fi

case $(uname -m) in
	x86_64) arch=x64 sum=$SUM_x64 ;;
	aarch64) arch=arm64 sum=$SUM_arm64 ;;
	*) die "für die Bauart $(uname -m) gibt es keinen Browser-Kern." ;;
esac
command -v curl >/dev/null || command -v wget >/dev/null || die "curl oder wget fehlt."
for tool in sha256sum systemctl; do command -v "$tool" >/dev/null || die "$tool fehlt."; done
command -v unzip >/dev/null || command -v python3 >/dev/null || die "unzip fehlt (sudo apt install unzip)."
[ -f "$FROM/src/main.js" ] || die "der Ordner src fehlt neben diesem Skript."

mkdir -p "$HOME_DIR" "$(dirname "$UNIT")" "$(dirname "$MENU")"
core=$HOME_DIR/electron-$ELECTRON
if [ ! -x "$core/electron" ]; then
	tmp=$(mktemp -d "$HOME_DIR/.laden.XXXXXX")
	trap 'rm -rf -- "$tmp"' EXIT
	say "Browser-Kern wird geladen (rund 120 MB) …"
	from="${HVK_SOURCE:-https://github.com/electron/electron/releases/download}/v$ELECTRON/electron-v$ELECTRON-linux-$arch.zip"
	if command -v curl >/dev/null; then curl -fsSL --retry 3 -o "$tmp/electron.zip" "$from"; else wget -q -O "$tmp/electron.zip" "$from"; fi || die "der Download hat nicht geklappt."
	printf '%s  %s\n' "$sum" "$tmp/electron.zip" | sha256sum -c --status || die "die Prüfsumme stimmt nicht, nichts wurde eingerichtet."
	mkdir "$tmp/core"
	if command -v unzip >/dev/null; then unzip -q "$tmp/electron.zip" -d "$tmp/core"; else python3 -I -m zipfile -e "$tmp/electron.zip" "$tmp/core"; fi
	chmod 755 "$tmp/core/electron" "$tmp/core/chrome_crashpad_handler" 2>/dev/null || true
	rm -rf -- "$core"
	mv "$tmp/core" "$core"
fi
if command -v ldd >/dev/null; then
	missing=$(ldd "$core/electron" 2>/dev/null | awk '/not found/{print $1}' | sort -u | tr '\n' ' ')
	[ -z "$missing" ] || die "es fehlen Bibliotheken: $missing"
fi
# Ohne diesen Schutz startet der Browser-Kern nicht. Abschalten wäre die falsche Lösung.
if command -v unshare >/dev/null && ! unshare -U true 2>/dev/null; then die "das System erlaubt keine abgeschotteten Programme (user namespaces)."; fi

# Neue Fassung erst vollständig daneben legen, dann tauschen
rm -rf -- "$HOME_DIR/app.new" "$HOME_DIR/app.bad"
mkdir "$HOME_DIR/app.new"
cp -R "$FROM/src" "$FROM/package.json" "$HOME_DIR/app.new/"
echo "${core##*/}" >"$HOME_DIR/app.new/core"
rm -rf -- "$HOME_DIR/app.old"
[ ! -d "$HOME_DIR/app" ] || mv "$HOME_DIR/app" "$HOME_DIR/app.old"
mv "$HOME_DIR/app.new" "$HOME_DIR/app"
if [ -n "$probe" ] && [ -d "$HOME_DIR/app.old" ]; then echo 0 >"$HOME_DIR/probe"; else rm -rf -- "$HOME_DIR/app.old" "$HOME_DIR/probe"; fi
before=$(cat "$HOME_DIR/app.old/core" 2>/dev/null || true)
for old in "$HOME_DIR"/electron-*; do [ "$old" = "$core" ] || [ "${old##*/}" = "$before" ] || rm -rf -- "$old"; done

cat >"$HOME_DIR/start.sh" <<'EOF'
#!/usr/bin/env bash
# Startet die App. Stürzt eine neue Fassung dreimal ab, bevor sie eine Minute lief, kommt die alte zurück.
D=$(cd "$(dirname "$0")" && pwd)
if [ -f "$D/probe" ]; then
	n=$(cat "$D/probe" 2>/dev/null); n=$((${n:-0} + 1))
	if [ "$n" -gt 3 ] && [ -d "$D/app.old" ]; then
		rm -rf -- "$D/app.bad"
		mv "$D/app" "$D/app.bad" && mv "$D/app.old" "$D/app"
		rm -f -- "$D/probe"
		echo "Die neue Fassung startet nicht, die alte läuft weiter."
	else
		echo "$n" >"$D/probe"
	fi
fi
export HVK_HOME=$D
exec "$D/$(cat "$D/app/core")/electron" "$D/app"
EOF

cat >"$UNIT" <<EOF
[Unit]
Description=HorizonView Kiosk
PartOf=graphical-session.target
StartLimitIntervalSec=0

[Service]
Environment=HVK_SERVICE=1
ExecStart=/usr/bin/env bash "$HOME_DIR/start.sh"
# Nach „App beenden“ bleibt sie aus, nach einem Absturz kommt sie wieder
Restart=on-failure
RestartSec=3
TimeoutStopSec=10
EOF
entry() {
	cat <<EOF
[Desktop Entry]
Type=Application
Name=HorizonView Kiosk
Comment=Zeigt HorizonView im Vollbild
Icon=$HOME_DIR/app/src/icon.png
Exec=sh -c "$RUN"
Terminal=false
StartupWMClass=horizonview-kiosk
Categories=Utility;
EOF
}
entry >"$MENU"
case $autostart in
	yes) mkdir -p "$(dirname "$AUTO")"; entry >"$AUTO" ;;
	no) rm -f -- "$AUTO" ;;
	*) [ ! -f "$AUTO" ] || entry >"$AUTO" ;;
esac
ctl daemon-reload
if [ -n "$url" ] && [ ! -f "$CONF/horizonview-kiosk/config.json" ] && printf '%s' "$url" | grep -qE '^https?://[A-Za-z0-9.:_/[-]+\]?[A-Za-z0-9.:_/-]*$'; then
	mkdir -p "$CONF/horizonview-kiosk"
	(umask 077; printf '{"url":"%s"}\n' "$url" >"$CONF/horizonview-kiosk/config.json")
fi

say "HorizonView Kiosk ist eingerichtet."
[ -f "$AUTO" ] && say "Sie startet mit dem Gerät." || say "Autostart: aus."
if [ -f "$AUTO" ] && [ -f "$CONF/autostart/touchkio.desktop" ] && ! grep -qi "^Hidden=true" "$CONF/autostart/touchkio.desktop"; then say "Achtung: TouchKio startet ebenfalls mit dem Gerät."; fi
if [ -n "$begin" ]; then
	if [ -n "${WAYLAND_DISPLAY:-}${DISPLAY:-}" ]; then
		sh -c "$RUN"
		say "Sie startet jetzt."
	else
		say "Von hier aus ist keine Oberfläche zu sehen. Öffne sie am Gerät im Programmmenü oder starte es neu."
	fi
else
	say "Jetzt starten: systemctl --user start horizonview-kiosk"
fi
