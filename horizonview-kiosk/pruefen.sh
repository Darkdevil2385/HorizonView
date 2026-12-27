#!/usr/bin/env bash
# HorizonView Kiosk: Was kann dieses Gerät?
#
#   bash pruefen.sh          liest nur aus und ändert nichts
#   bash pruefen.sh --test   schaltet danach Bildschirm und Helligkeit kurz um, fragt vorher
#
# Der Bericht landet in horizonview-pruefung.txt. Er enthält keine Namen, Adressen
# oder Seriennummern. Das Programm schickt nichts ins Netz.

set -u
export LC_ALL=C.UTF-8
# Nur für die eigenen Tests: anderer Ort für /sys, /proc, /etc, /dev und /tmp
R="${HV_ROOT:-}"
TEST=0
[ "${1:-}" = "--test" ] && TEST=1

if [ "$(uname -s)" != "Linux" ] && [ -z "$R" ]; then
	echo "Das Programm läuft nur unter Linux."
	exit 1
fi

TMP="$(mktemp -d)" || exit 1
BODY="$TMP/details"
SUM="$TMP/ergebnis"
: >"$BODY"
: >"$SUM"
trap 'rm -rf "$TMP"' EXIT
# Manche Programme legen Zwischenspeicher an, die kommen mit weg
CACHE="$TMP/cache"
mkdir -p "$CACHE"

# ---------- Hilfen ----------
have() { command -v "$1" >/dev/null 2>&1; }
# Nichts darf hängen bleiben
run() { XDG_CACHE_HOME="$CACHE" timeout 12 "$@" 2>&1 </dev/null; }
first() { head -n "${1:-1}"; }
one() { [ -r "$1" ] && tr -d '\0' <"$1" 2>/dev/null | head -n 1; }
title() { printf '\n## %s\n' "$1" >>"$BODY"; }
row() { printf '%-26s %s\n' "$1:" "${2:-unbekannt}" >>"$BODY"; }
text() { sed 's/^/    /' >>"$BODY"; }
# geht | vielleicht | nein
result() {
	case "$1" in
	geht) printf '[ geht ]  %s\n' "$2" >>"$SUM" ;;
	vielleicht) printf '[  ?   ]  %s\n' "$2" >>"$SUM" ;;
	*) printf '[ nein ]  %s\n' "$2" >>"$SUM" ;;
	esac
}
yes_no() { if "$@"; then echo ja; else echo nein; fi; }

echo "HorizonView prüft dieses Gerät. Das dauert unter einer Minute …"

# ---------- Gerät ----------
title "Gerät"
ARCH="$(uname -m)"
MODEL="$(one "$R/proc/device-tree/model")"
if [ -z "$MODEL" ]; then
	MODEL="$(one "$R/sys/class/dmi/id/sys_vendor") $(one "$R/sys/class/dmi/id/product_name")"
fi
row "Modell" "$MODEL"
row "Bauart" "$ARCH"
row "Prozessor" "$(sed -n 's/^\(model name\|Model\)[[:space:]]*: //p' "$R/proc/cpuinfo" 2>/dev/null | first)"
row "Kerne" "$(grep -c '^processor' "$R/proc/cpuinfo" 2>/dev/null)"
RAM="$(awk '/^MemTotal/{printf "%d", $2/1024}' "$R/proc/meminfo" 2>/dev/null)"
FREE="$(awk '/^MemAvailable/{printf "%d", $2/1024}' "$R/proc/meminfo" 2>/dev/null)"
row "Arbeitsspeicher" "${RAM:-?} MB, frei ${FREE:-?} MB"
row "Auslagerung" "$(awk '/^SwapTotal/{printf "%d MB", $2/1024}' "$R/proc/meminfo" 2>/dev/null)"
row "Freier Platz" "$(df -Pm "$HOME" 2>/dev/null | awk 'NR==2{print $4" MB"}')"
VIRT="$(have systemd-detect-virt && systemd-detect-virt 2>/dev/null)"
row "Virtuelle Maschine" "${VIRT:-unbekannt}"
for b in "$R"/sys/class/power_supply/*/; do
	[ "$(one "${b}type")" = "Battery" ] && row "Akku" "$(one "${b}capacity") %"
done

case "$ARCH" in
x86_64 | aarch64) result geht "Bauart $ARCH passt für die App" ;;
*) result nein "Bauart $ARCH: Die App braucht 64 Bit (x86_64 oder aarch64)" ;;
esac
if [ "${RAM:-0}" -ge 3500 ]; then
	result geht "Arbeitsspeicher reicht (${RAM} MB)"
elif [ "${RAM:-0}" -ge 1800 ]; then
	result vielleicht "Arbeitsspeicher knapp (${RAM} MB), Effekte besser auf „Sparsam“"
else
	result nein "Arbeitsspeicher zu klein (${RAM:-?} MB)"
fi

# ---------- System ----------
title "System"
osr() { sed -n "s/^$1=//p" "$R/etc/os-release" 2>/dev/null | tr -d '"' | first; }
row "Linux" "$(osr PRETTY_NAME)"
row "Verwandt mit" "$(osr ID_LIKE)"
row "Kernel" "$(uname -r)"
row "glibc" "$(getconf GNU_LIBC_VERSION 2>/dev/null)"
PM=""
for p in apt dnf pacman zypper rpm-ostree apk; do have "$p" && PM="$PM$p "; done
row "Pakete über" "$PM"
SYSTEMD="$(have systemctl && systemctl --version 2>/dev/null | first | awk '{print $2}')"
row "systemd" "${SYSTEMD:-nein}"
row "Benutzerdienste" "$(have systemctl && systemctl --user is-system-running 2>/dev/null | first)"
row "Als root gestartet" "$(yes_no test "$(id -u)" = 0)"
GROUPS_IN=""
for g in video render input i2c audio sudo wheel; do id -nG 2>/dev/null | tr ' ' '\n' | grep -qx "$g" && GROUPS_IN="$GROUPS_IN$g "; done
row "In Gruppen" "${GROUPS_IN:-keine der nötigen}"
if [ -n "$SYSTEMD" ]; then
	result geht "Autostart als Dienst (systemd $SYSTEMD)"
else
	result vielleicht "Kein systemd: Autostart muss anders gelöst werden"
fi

# Was der Browser-Kern braucht
title "Für den Browser-Kern"
MISSING=""
if have ldconfig || [ -x /sbin/ldconfig ]; then
	LIBS="$( (ldconfig -p || /sbin/ldconfig -p) 2>/dev/null)"
	for l in libgtk-3.so.0 libnss3.so libgbm.so.1 libasound.so.2 libatk-bridge-2.0.so.0 libdrm.so.2 libxkbcommon.so.0; do
		printf '%s' "$LIBS" | grep -q "$l" || MISSING="$MISSING$l "
	done
	row "Fehlende Bibliotheken" "${MISSING:-keine}"
fi
row "userns erlaubt" "$(one "$R/proc/sys/kernel/unprivileged_userns_clone")"
row "AppArmor sperrt userns" "$(one "$R/proc/sys/kernel/apparmor_restrict_unprivileged_userns")"
[ -n "$MISSING" ] && result vielleicht "Es fehlen Bibliotheken, die Installation holt sie nach: $MISSING"

# ---------- Oberfläche ----------
title "Oberfläche"
UID_NOW="$(id -u)"
RT="${XDG_RUNTIME_DIR:-/run/user/$UID_NOW}"
REMOTE=nein
[ -n "${SSH_CONNECTION:-}" ] && REMOTE=ja
# Über SSH fehlen die Angaben zur laufenden Oberfläche, sie lassen sich finden
if [ -z "${WAYLAND_DISPLAY:-}" ] && [ -z "${DISPLAY:-}" ]; then
	for s in "$RT"/wayland-[0-9]*; do
		case "$s" in *.lock) continue ;; esac
		[ -e "$s" ] && export WAYLAND_DISPLAY="${s##*/}" && break
	done
	[ -e "$R/tmp/.X11-unix/X0" ] && export DISPLAY=":0"
fi
[ -d "$RT" ] && export XDG_RUNTIME_DIR="$RT"
[ -z "${DBUS_SESSION_BUS_ADDRESS:-}" ] && [ -e "$RT/bus" ] && export DBUS_SESSION_BUS_ADDRESS="unix:path=$RT/bus"

PROCS="$(ps -eo comm= 2>/dev/null | sort -u)"
running() { printf '%s\n' "$PROCS" | grep -qxi -- "$1"; }
WM=""
for w in labwc wayfire sway cage Hyprland weston gnome-shell kwin_wayland kwin_x11 mutter cosmic-comp cinnamon xfwm4 openbox marco lxqt-session phoc river niri Xorg Xwayland; do
	running "$w" && WM="$WM$w "
done
has_wm() { case " $WM" in *" $1 "*) return 0 ;; esac; return 1; }
KIND="${XDG_SESSION_TYPE:-}"
SAME=unbekannt
if have loginctl; then
	SID="$(loginctl show-seat seat0 -p ActiveSession --value 2>/dev/null)"
	if [ -n "$SID" ]; then
		T="$(loginctl show-session "$SID" -p Type --value 2>/dev/null)"
		[ -n "$T" ] && KIND="$T"
		if [ "$(loginctl show-session "$SID" -p User --value 2>/dev/null)" = "$UID_NOW" ]; then SAME=ja; else SAME=nein; fi
	fi
fi
row "Art" "$KIND"
row "Desktop" "${XDG_CURRENT_DESKTOP:-unbekannt}"
row "Läuft gerade" "${WM:-nichts erkannt}"
row "Über SSH gestartet" "$REMOTE"
row "Oberfläche gehört mir" "$SAME"
KIOSKS=""
for k in touchkio chromium chrome chromium-browse firefox firefox-esr electron waydroid cog surf wayvnc x11vnc; do running "$k" && KIOSKS="$KIOSKS$k "; done
row "Browser und Kiosk" "${KIOSKS:-keiner}"
row "Waydroid eingerichtet" "$(yes_no have waydroid)"
IDLE=""
for k in swayidle hypridle xscreensaver light-locker xautolock gnome-screensav swaylock; do running "$k" && IDLE="$IDLE$k "; done
row "Schaltet selbst ab" "${IDLE:-nichts erkannt}"
OSK=""
for k in squeekboard onboard wvkbd-mobintl maliit-keyboard; do running "$k" && OSK="$OSK$k "; done
row "Bildschirmtastatur" "${OSK:-keine}"

if [ -z "$WM" ]; then
	result nein "Keine laufende Oberfläche gefunden. Die App braucht eine, eine schlanke reicht"
elif [ "$SAME" = "nein" ]; then
	result vielleicht "Die Oberfläche gehört einem anderen Benutzer. Bitte als dieser Benutzer noch einmal prüfen"
else
	result geht "Oberfläche läuft: ${WM% }${KIND:+ ($KIND)}"
fi

# ---------- Bildschirm ----------
title "Bildschirm"
for c in "$R"/sys/class/drm/card*-*/; do
	[ "$(one "${c}status")" = "connected" ] || continue
	n="${c%/}"
	n="${n##*/}"
	row "Anschluss" "${n#card*-}, $(one "${c}modes"), Strom $(one "${c}dpms")"
done
have wlr-randr && { echo "wlr-randr:" >>"$BODY"; run wlr-randr | sed 's/"[^"]*"//' | grep -viE 'serial' | grep -E '^[^ ]|Make|Model|current|Enabled|Transform|Scale' | text; }

POWER=""
WHY=""
note() { [ -z "$WHY" ] && WHY="$1"; }
is_wlr=1
for w in labwc wayfire sway Hyprland river niri phoc cage; do has_wm "$w" && is_wlr=0; done
if [ $is_wlr = 0 ]; then
	if have wlopm; then
		O="$(run wlopm)"
		echo "wlopm:" >>"$BODY"
		printf '%s\n' "$O" | text
		printf '%s' "$O" | grep -qE ' (on|off)$' && POWER=wlopm
	else note "das kleine Paket „wlopm“ fehlt"; fi
	[ -z "$POWER" ] && has_wm sway && have swaymsg && run swaymsg -t get_outputs | grep -qE '"(dpms|power)"' && POWER=swaymsg
fi
if [ -z "$POWER" ] && { has_wm kwin_wayland || has_wm kwin_x11; } && have kscreen-doctor; then
	O="$(run kscreen-doctor --dpms show)"
	echo "kscreen-doctor:" >>"$BODY"
	printf '%s\n' "$O" | text
	printf '%s' "$O" | grep -qiE 'unknown|error|failed' || POWER=kscreen
fi
if [ -z "$POWER" ] && has_wm gnome-shell && have busctl; then
	O="$(run busctl --user get-property org.gnome.Mutter.DisplayConfig /org/gnome/Mutter/DisplayConfig org.gnome.Mutter.DisplayConfig PowerSaveMode)"
	echo "GNOME PowerSaveMode:" >>"$BODY"
	printf '%s\n' "$O" | text
	# -1 heißt: kann es nicht
	printf '%s' "$O" | grep -qE '^i [0-3]' && POWER=gnome
fi
if [ -z "$POWER" ] && [ "$KIND" != "wayland" ] && [ $is_wlr != 0 ] && [ -n "${DISPLAY:-}" ]; then
	if have xset; then
		O="$(run xset q)"
		echo "xset:" >>"$BODY"
		printf '%s\n' "$O" | grep -iE 'dpms|monitor is|standby|timeout|unable' | text
		printf '%s' "$O" | grep -qi 'DPMS is' && POWER=xset
		[ -z "$POWER" ] && note "die Oberfläche meldet keine Stromsteuerung"
	else note "das Paket „x11-xserver-utils“ fehlt"; fi
fi

# Direkt über das Monitorkabel. Lesen ist harmlos.
DDC_BRIGHT=""
DDC_POWER=""
row "Leitung zum Monitor" "$(ls "$R"/dev/i2c-* 2>/dev/null | wc -l | tr -d ' ') Kanäle, lesbar: $(for i in "$R"/dev/i2c-*; do [ -r "$i" ] && [ -w "$i" ] && echo ja && break; done | grep . || echo nein)"
if have ddcutil; then
	O="$(run ddcutil detect --brief)"
	echo "ddcutil:" >>"$BODY"
	# Hersteller und Modell, ohne Seriennummer
	printf '%s\n' "$O" | sed -E 's/^( *Monitor: *[^:]*:[^:]*):.*/\1/' | grep -viE 'serial' | first 12 | text
	if printf '%s' "$O" | grep -q '^Display'; then
		B="$(run ddcutil getvcp 10 --brief)"
		P="$(run ddcutil getvcp D6 --brief)"
		printf '%s\n%s\n' "$B" "$P" | text
		printf '%s' "$B" | grep -qE '^VCP 10 C' && DDC_BRIGHT=ja
		printf '%s' "$P" | grep -qE '^VCP D6 (SNC|C)' && DDC_POWER=ja
	fi
else
	row "ddcutil" "nicht eingerichtet"
fi
[ -z "$POWER" ] && [ -n "$DDC_POWER" ] && POWER=ddcutil

if [ -n "$POWER" ]; then
	result geht "Bildschirm aus- und einschalten (über $POWER)"
else
	result vielleicht "Bildschirm abschalten: kein Weg gefunden${WHY:+, $WHY}"
fi

# ---------- Helligkeit ----------
title "Helligkeit"
LIGHT=""
BL=""
for b in "$R"/sys/class/backlight/*/; do
	[ -r "${b}max_brightness" ] || continue
	BL="$b"
	n="${b%/}"
	row "Regler" "${n##*/}, $(one "${b}brightness") von $(one "${b}max_brightness")"
	if [ -w "${b}brightness" ]; then
		LIGHT=sysfs
	elif [ "${SYSTEMD%%[!0-9]*}" -ge 243 ] 2>/dev/null && [ "$SAME" = "ja" ]; then
		# logind stellt sie für den angemeldeten Benutzer, ganz ohne root
		LIGHT=logind
	fi
done
[ -z "$BL" ] && row "Regler" "keiner, bei HDMI ist das üblich"
row "Monitor regelt per Kabel" "${DDC_BRIGHT:-nein}"
[ -z "$LIGHT" ] && [ -n "$DDC_BRIGHT" ] && LIGHT=ddcutil
if [ -n "$LIGHT" ]; then
	result geht "Helligkeit stellen (über $LIGHT)"
elif [ -n "$BL" ]; then
	result vielleicht "Helligkeit: Regler da, aber die Rechte fehlen. Die Installation kann sie geben"
elif ! have ddcutil; then
	result vielleicht "Helligkeit: ungeprüft, dafür fehlt das Paket „ddcutil“. Sonst dunkelt HorizonView das Bild ab"
else
	result nein "Helligkeit: Der Monitor lässt sich nicht regeln. HorizonView dunkelt stattdessen das Bild ab"
fi

# ---------- Eingabe ----------
title "Eingabe"
TOUCH=0
MOUSE=0
KEYS=0
if have udevadm && [ -z "$R" ]; then
	for e in /dev/input/event*; do
		[ -e "$e" ] || continue
		P="$(udevadm info -q property -n "$e" 2>/dev/null)"
		printf '%s' "$P" | grep -q '^ID_INPUT_TOUCHSCREEN=1' && TOUCH=$((TOUCH + 1))
		printf '%s' "$P" | grep -q '^ID_INPUT_MOUSE=1' && MOUSE=$((MOUSE + 1))
		printf '%s' "$P" | grep -q '^ID_INPUT_KEYBOARD=1' && KEYS=$((KEYS + 1))
	done
fi
NAMES="$(sed -n 's/^N: Name="\(.*\)"/\1/p' "$R/proc/bus/input/devices" 2>/dev/null)"
[ $TOUCH = 0 ] && TOUCH="$(printf '%s\n' "$NAMES" | grep -ciE 'touch ?screen|goodix|ft5|edt-|ilitek|egalax|elan.*touch|waveshare|multi-?touch')"
row "Touch" "$TOUCH"
row "Maus, Tastatur" "$MOUSE, $KEYS"
printf '%s\n' "$NAMES" | grep -iE 'touch|goodix|ft5|edt|ilitek|egalax|waveshare' | first 6 | text
if [ "$TOUCH" -gt 0 ]; then
	result geht "Touch erkannt. Aufwecken ohne Durchtippen übernimmt die App"
else
	result vielleicht "Kein Touch erkannt"
fi

# ---------- Ton ----------
title "Ton und Kamera"
SOUND=""
if have pactl; then
	O="$(run pactl info)"
	row "Tonsystem" "$(printf '%s\n' "$O" | sed -n 's/^Server Name: //p')"
	row "Ausgabe" "$(printf '%s\n' "$O" | sed -n 's/^Default Sink: //p')"
	row "Aufnahme" "$(printf '%s\n' "$O" | sed -n 's/^Default Source: //p')"
	V="$(run pactl get-sink-volume @DEFAULT_SINK@ | grep -oE '[0-9]+%' | first)"
	row "Lautstärke" "$V"
	S="$(printf '%s\n' "$O" | sed -n 's/^Default Sink: //p')"
	[ -n "$V" ] && [ "$S" != "auto_null" ] && SOUND=pactl
fi
if [ -z "$SOUND" ] && have wpctl; then
	V="$(run wpctl get-volume @DEFAULT_AUDIO_SINK@)"
	row "wpctl" "$V"
	printf '%s' "$V" | grep -q '^Volume' && SOUND=wpctl
fi
row "Soundkarten" "$(sed -n 's/^ *[0-9]* \[.*\]: .* - \(.*\)/\1/p' "$R/proc/asound/cards" 2>/dev/null | paste -sd ';' - | sed 's/;/, /g')"
row "Kameras" "$(cat "$R"/sys/class/video4linux/video*/name 2>/dev/null | sort -u | paste -sd ';' - | sed 's/;/, /g')"
LUX="$(ls "$R"/sys/bus/iio/devices/*/in_illuminance* 2>/dev/null | wc -l | tr -d ' ')"
row "Lichtsensor" "$([ "$LUX" -gt 0 ] && echo ja || echo nein)"
if [ -n "$SOUND" ]; then
	result geht "Lautstärke stellen (über $SOUND)"
else
	result vielleicht "Ton: keine Ausgabe gefunden"
fi

# ---------- Grafik ----------
title "Grafik und Video"
for d in "$R"/sys/class/drm/card[0-9]/device/uevent; do
	[ -r "$d" ] && row "Treiber" "$(sed -n 's/^DRIVER=//p' "$d")"
done
row "Zugriff auf Grafik" "$(for i in "$R"/dev/dri/renderD*; do [ -r "$i" ] && echo ja && break; done | grep . || echo nein)"
if have vainfo; then
	V="$(run vainfo)"
	row "Videohilfe" "$(printf '%s' "$V" | grep -oE 'VAProfile(H264|HEVC|VP9|AV1)' | sort -u | sed 's/VAProfile//' | paste -sd ' ' -)"
else
	row "Videohilfe" "ungeprüft (vainfo fehlt)"
fi

# ---------- Rechte ----------
title "Neustart und Netz"
can() { run busctl call org.freedesktop.login1 /org/freedesktop/login1 org.freedesktop.login1.Manager "$1" | sed -n 's/^s "\(.*\)"/\1/p'; }
CR=""
CP=""
if have busctl; then
	CR="$(can CanReboot)"
	CP="$(can CanPowerOff)"
fi
row "Darf neu starten" "$CR"
row "Darf ausschalten" "$CP"
NET=""
for i in "$R"/sys/class/net/*/; do
	n="${i%/}"
	n="${n##*/}"
	[ "$n" = "lo" ] && continue
	[ "$(one "${i}operstate")" = "up" ] || continue
	if [ -d "${i}wireless" ] || [ -d "${i}phy80211" ]; then NET="${NET}WLAN "; elif [ -e "${i}device" ]; then NET="${NET}Kabel "; fi
done
row "Netz" "${NET:-unbekannt}"
if [ "$CR" = "yes" ]; then
	result geht "Neustart ohne Passwort"
else
	result vielleicht "Neustart braucht noch ein Recht, die Installation kann es geben"
fi

# ---------- Echter Versuch, nur auf Wunsch ----------
TTY="${HV_TTY:-/dev/tty}"
if [ $TEST = 1 ] && ! { : <"$TTY"; } 2>/dev/null; then
	echo "Der Test braucht ein Terminal, ich lasse ihn weg."
	TEST=0
fi
if [ $TEST = 1 ]; then
	exec 3<"$TTY"
	ask() {
		local a=""
		printf '%s [j/n] ' "$1"
		read -r a <&3 || a=n
		case "$a" in j* | J* | y* | Y*) return 0 ;; esac
		return 1
	}
	screen() {
		case "$POWER" in
		wlopm) run wlopm "--$1" '*' ;;
		swaymsg) run swaymsg "output * power $1" ;;
		kscreen) run kscreen-doctor --dpms "$1" ;;
		gnome) run busctl --user set-property org.gnome.Mutter.DisplayConfig /org/gnome/Mutter/DisplayConfig org.gnome.Mutter.DisplayConfig PowerSaveMode i "$([ "$1" = on ] && echo 0 || echo 3)" ;;
		xset) run xset dpms force "$1" ;;
		ddcutil) run ddcutil setvcp D6 "$([ "$1" = on ] && echo 1 || echo 4)" ;;
		esac
	}
	level() {
		case "$LIGHT" in
		sysfs) printf '%s' "$1" >"${BL}brightness" ;;
		logind) n="${BL%/}"; run busctl call org.freedesktop.login1 "/org/freedesktop/login1/session/auto" org.freedesktop.login1.Session SetBrightness ssu backlight "${n##*/}" "$1" ;;
		ddcutil) run ddcutil setvcp 10 "$1" ;;
		esac
	}
	title "Versuch am Gerät"
	if [ -n "$POWER" ] && ask "Bildschirm 5 Sekunden ausschalten? Er geht von selbst wieder an."; then
		# Auch bei Abbruch wieder an
		trap 'screen on >/dev/null 2>&1; rm -rf "$TMP"' EXIT
		trap 'exit 130' INT TERM HUP
		E="$(screen off)"
		sleep "${HV_WAIT:-5}"
		E="$E$(screen on)"
		sleep "${HV_WAIT:-2}"
		[ -n "$E" ] && printf '%s\n' "$E" | first 5 | text
		if ask "War er aus?"; then A=ja; else A=nein; fi
		if ask "Ist er jetzt wieder an?"; then C=ja; else C=nein; fi
		row "Bildschirm ($POWER)" "aus: $A, wieder an: $C"
		if [ $A = ja ] && [ $C = ja ]; then result geht "Versuch: Bildschirm ging aus und wieder an"; else result nein "Versuch: Bildschirm aus: $A, wieder an: $C"; fi
	fi
	if [ -n "$LIGHT" ]; then
		if [ "$LIGHT" = ddcutil ]; then
			OLD="$(printf '%s' "$B" | awk '/^VCP 10/{print $4}')"
			MAX="$(printf '%s' "$B" | awk '/^VCP 10/{print $5}')"
		else
			OLD="$(one "${BL}brightness")"
			MAX="$(one "${BL}max_brightness")"
		fi
		if [ -n "$OLD" ] && [ -n "$MAX" ] && ask "Helligkeit 4 Sekunden auf ein Fünftel stellen? Danach wie vorher."; then
			trap 'level "$OLD" >/dev/null 2>&1; screen on >/dev/null 2>&1; rm -rf "$TMP"' EXIT
			trap 'exit 130' INT TERM HUP
			E="$(level $((MAX / 5)))"
			sleep "${HV_WAIT:-4}"
			E="$E$(level "$OLD")"
			[ -n "$E" ] && printf '%s\n' "$E" | first 5 | text
			if ask "Wurde es dunkler und wieder hell?"; then A=ja; else A=nein; fi
			row "Helligkeit ($LIGHT)" "$A"
			if [ $A = ja ]; then result geht "Versuch: Helligkeit ließ sich stellen"; else result nein "Versuch: Helligkeit änderte sich nicht"; fi
		fi
	fi
	exec 3<&-
fi

# ---------- Bericht ----------
# Namen und Adressen haben im Bericht nichts verloren
quote() { printf '%s' "$1" | sed 's/[][\.*^$/&]/\\&/g'; }
# Allerweltsnamen verraten nichts und kommen auch sonst im Bericht vor
own() {
	case "$1" in ? | ?? | localhost | root | user | admin | kiosk | debian | ubuntu | fedora | linux | raspberrypi | touchkio) return 1 ;; esac
	[ -n "$1" ]
}
clean() {
	local h u
	h="$(quote "$(hostname 2>/dev/null || uname -n)")"
	u="$(quote "$(id -un)")"
	sed -E \
		-e 's/([0-9A-Fa-f]{2}[:_-]){5}[0-9A-Fa-f]{2}/(Adresse)/g' \
		-e 's/\b([0-9]{1,3}\.){3}[0-9]{1,3}\b/(Adresse)/g' \
		-e 's/\b([0-9A-Fa-f]{1,4}:){3,7}[0-9A-Fa-f]{0,4}\b/(Adresse)/g' \
		-e 's/(usb-[^ ]*)_[0-9A-Za-z]{6,}-/\1_(Nummer)-/g' \
		-e 's#/home/[^/ ]+#/home/(Name)#g' |
		{ if own "$h"; then sed "s/$h/(Gerätename)/g"; else cat; fi; } |
		{ if own "$u"; then sed "s/\b$u\b/(Name)/g"; else cat; fi; }
}
OUT="horizonview-pruefung.txt"
[ -w . ] || OUT="$HOME/$OUT"
{
	echo "HorizonView Kiosk, Prüfung 1"
	echo
	echo "# Ergebnis"
	cat "$SUM"
	echo
	echo "# Einzelheiten"
	cat "$BODY"
} | clean >"$OUT" || {
	echo "Der Bericht ließ sich nicht schreiben."
	exit 1
}

echo
sed -n '/^# Ergebnis/,/^# Einzelheiten/p' "$OUT" | grep '^\['
echo
echo "Fertig. Der ganze Bericht steht in: $OUT"
[ $TEST = 0 ] && echo "Mit „--test“ schaltet das Programm Bildschirm und Helligkeit zur Probe um. Es fragt vorher."
exit 0
