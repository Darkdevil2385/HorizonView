#!/usr/bin/env bash
# Prüft pruefen.sh an nachgebauten Geräten: bash tests/pruefen.test.sh
set -u
HERE="$(cd "$(dirname "$0")/.." && pwd)"
W="$(mktemp -d)"
trap 'rm -rf "$W"' EXIT
FAIL=0
N=0

# Ein Gerät: eigener Ort für /sys und Co. und eigene Programme, die jeden Aufruf notieren
device() {
	D="$W/$1"
	mkdir -p "$D/root/proc/sys/kernel" "$D/root/etc" "$D/root/sys/class/drm" "$D/root/dev" "$D/bin" "$D/run" "$D/out"
	: >"$D/calls"
	cmd uname 'case "$1" in -s) echo Linux;; -m) echo "'"$2"'";; -r) echo 6.12.0;; *) echo geheimer-rechner;; esac'
	cmd hostname 'echo geheimer-rechner'
	cmd ps 'printf "%s\n" '"$3"
	cmd id 'case "$1" in -u) echo 1000;; -un) echo petramueller;; -nG) echo "petramueller video input";; esac'
	cmd systemctl 'case "$1" in --version) echo "systemd 257 (257.9)";; *) echo running;; esac'
	cmd loginctl 'case "$*" in *ActiveSession*) echo 2;; *"-p Type"*) echo '"$4"';; *"-p User"*) echo 1000;; esac'
	cmd ldconfig 'echo "libgtk-3.so.0 libnss3.so libgbm.so.1 libasound.so.2 libatk-bridge-2.0.so.0 libdrm.so.2 libxkbcommon.so.0"'
	printf 'processor : 0\nprocessor : 1\nmodel name : Testprozessor\n' >"$D/root/proc/cpuinfo"
	printf 'MemTotal: %s kB\nMemAvailable: 900000 kB\nSwapTotal: 0 kB\n' "$5" >"$D/root/proc/meminfo"
	printf 'PRETTY_NAME="Testlinux 13"\nID_LIKE=debian\n' >"$D/root/etc/os-release"
}
cmd() { printf '#!/bin/sh\necho "%s $*" >>"%s/calls"\n%s\n' "$1" "$D" "$2" >"$D/bin/$1"; chmod +x "$D/bin/$1"; }
file() { mkdir -p "$(dirname "$D/root/$1")"; printf '%s\n' "$2" >"$D/root/$1"; }
start() {
	(cd "$D/out" && env -u DISPLAY -u WAYLAND_DISPLAY HV_WAIT=0 HV_ROOT="$D/root" XDG_RUNTIME_DIR="$D/run" PATH="$D/bin:$PATH" "$@" bash "$HERE/pruefen.sh" ${ARG:-} >"$D/screen" 2>"$D/errors")
	CODE=$?
	REPORT="$D/out/horizonview-pruefung.txt"
}
ok() { N=$((N + 1)); if ! grep -qF -- "$1" "$REPORT"; then FAIL=$((FAIL + 1)); echo "FEHLT ($D): $1"; fi; }
not() { N=$((N + 1)); if grep -qiE -- "$1" "$2"; then FAIL=$((FAIL + 1)); echo "ZU VIEL (${D##*/}): $1 -> $(grep -iE -m1 -- "$1" "$2")"; fi; }
clean() {
	N=$((N + 1)); [ "$CODE" = 0 ] || { FAIL=$((FAIL + 1)); echo "ABBRUCH (${D##*/}): $CODE"; }
	N=$((N + 1)); [ -s "$D/errors" ] && { FAIL=$((FAIL + 1)); echo "MELDUNG (${D##*/}): $(head -3 "$D/errors")"; }
	not 'geheimer|petramueller|SN12345|192\.168|aa:bb|aa_bb|fe80|20090101' "$REPORT"
}
# Ohne --test darf nichts umgeschaltet werden
silent() { not 'wlopm --o|setvcp|SetBrightness|set-property|dpms force|--dpms o|set-sink|power o|sudo|apt |curl|wget' "$D/calls"; }

pi() {
	device pi aarch64 'labwc squeekboard touchkio' wayland 8000000
	file proc/device-tree/model 'Raspberry Pi 5 Model B'
	file sys/class/drm/card1-DSI-2/status connected
	file sys/class/drm/card1-DSI-2/modes 720x1280
	file sys/class/drm/card1-DSI-2/dpms On
	file sys/class/drm/card1-HDMI-A-1/status disconnected
	file sys/class/backlight/10-0045/brightness 20
	file sys/class/backlight/10-0045/max_brightness 31
	file proc/bus/input/devices 'N: Name="Goodix Capacitive TouchScreen"'
	: >"$D/run/wayland-0"
	cmd wlopm 'echo "DSI-2 on"'
	cmd wlr-randr 'printf "%s\n" "DSI-2 \"Firma Modell SN12345 (DSI-2)\"" "  Make: Firma" "  Serial: SN12345" "  Scale: 1.0"'
	cmd busctl 'case "$*" in *CanReboot*|*CanPowerOff*) echo "s \"yes\"";; esac'
	cmd pactl 'case "$1" in info) printf "Server Name: PulseAudio (on PipeWire)\nDefault Sink: alsa_output.usb-Firma_Ding_200901010001-00.analog\nDefault Source: bluez_input.aa_bb_cc_dd_ee_ff.0\n";; get-sink-volume) echo "Volume: 42%";; esac'
	start
	clean; silent
	for x in 'Raspberry Pi 5' '[ geht ]  Bauart aarch64' 'aus- und einschalten (über wlopm)' 'Helligkeit stellen (über' 'Touch erkannt' 'Lautstärke stellen (über pactl)' 'Neustart ohne Passwort' 'Oberfläche läuft: labwc (wayland)' 'DSI-2, 720x1280, Strom On' 'Make: Firma' 'squeekboard'; do ok "$x"; done
}
gnome() {
	device gnome x86_64 'gnome-shell waydroid' wayland 4000000
	file sys/class/dmi/id/sys_vendor 'Dell Inc.'
	file sys/class/dmi/id/product_name 'Wyse 5070'
	file sys/class/drm/card0-HDMI-A-1/status connected
	file sys/class/drm/card0-HDMI-A-1/modes 1920x1080
	: >"$D/run/wayland-0"
	cmd busctl 'case "$*" in *PowerSaveMode*) echo "i 0";; *CanReboot*) echo "s \"challenge\"";; esac'
	start
	clean; silent
	for x in 'Dell Inc. Wyse 5070' 'aus- und einschalten (über gnome)' 'Helligkeit: ungeprüft, dafür fehlt das Paket „ddcutil“' 'Neustart braucht noch ein Recht' 'waydroid' 'Kein Touch erkannt'; do ok "$x"; done
}
x11() {
	device x11 x86_64 'Xorg openbox' x11 2000000
	file sys/class/drm/card0-DP-1/status connected
	mkdir -p "$D/root/tmp/.X11-unix"; : >"$D/root/tmp/.X11-unix/X0"
	: >"$D/root/dev/i2c-4"
	cmd xset 'case "$1" in q) printf "DPMS (Energy Star):\n  DPMS is Enabled\n  Monitor is On\n";; esac'
	cmd ddcutil 'case "$*" in "detect --brief") printf "Display 1\n   I2C bus:  /dev/i2c-4\n   Monitor:  DEL:DELL U2415:SN12345\n";; "getvcp 10 --brief") echo "VCP 10 C 60 100";; "getvcp D6 --brief") echo "VCP D6 SNC x01";; esac'
	printf 'j\nj\nj\nj\nn\n' >"$D/tty"
	ARG=--test start HV_TTY="$D/tty"
	clean
	for x in 'aus- und einschalten (über xset)' 'Helligkeit stellen (über ddcutil)' 'Arbeitsspeicher knapp' 'DEL:DELL U2415' 'Versuch: Bildschirm ging aus und wieder an' 'Versuch: Helligkeit änderte sich nicht'; do ok "$x"; done
	# Alles wieder wie vorher
	N=$((N + 1)); [ "$(grep 'xset dpms' "$D/calls" | tail -1)" = 'xset dpms force on' ] || { FAIL=$((FAIL + 1)); echo "Bildschirm blieb aus"; }
	N=$((N + 1)); [ "$(grep 'setvcp 10' "$D/calls" | paste -sd ' ' -)" = 'ddcutil setvcp 10 20 ddcutil setvcp 10 60 ddcutil setvcp 10 60' ] || { FAIL=$((FAIL + 1)); echo "Helligkeit: $(grep 'setvcp 10' "$D/calls")"; }
}
bare() {
	device bare armv7l '' '' 900000
	cmd systemctl 'exit 1'
	cmd loginctl 'exit 1'
	start
	clean; silent
	for x in '[ nein ]  Bauart armv7l' 'Arbeitsspeicher zu klein' 'Keine laufende Oberfläche' 'kein Weg gefunden' 'keine Ausgabe gefunden'; do ok "$x"; done
}

# Die Geräte hängen nicht voneinander ab
for t in pi gnome x11 bare; do
	(FAIL=0; N=0; $t; echo "$N $FAIL" >"$W/$t.sum") &
done
wait
for t in pi gnome x11 bare; do
	read -r n f <"$W/$t.sum" || { n=0; f=1; echo "$t lief nicht durch"; }
	N=$((N + n)); FAIL=$((FAIL + f))
done
[ -n "${SHOW:-}" ] && cat "$W/$SHOW/out/horizonview-pruefung.txt"
echo "$N geprüft, $FAIL Fehler"
[ "$FAIL" = 0 ]
