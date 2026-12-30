# Linux app

**English** · [Deutsch](../de/linux-app.md) · [Contents](README.md)

HorizonView Kiosk is a dedicated app for screens running Linux, e.g. a mini PC with a touch monitor on the wall.

![Device menu of the Linux app](../images/en/kiosk-menu.webp)

- shows HorizonView in full screen and starts with the device
- turns the screen off, at night earlier and darker if you like
- The first touch only wakes the screen and switches nothing.
- wakes up when someone rings, a timer ends, an alarm goes off or an announcement arrives
- reloads by itself after an outage
- on-screen keyboard, volume and sound output
- can be controlled from your phone or PC

## What you need

- Linux with a graphical desktop, ideally Debian or Ubuntu with GNOME (64-bit, amd64 or arm64)
- HorizonView with its own port, see [Tablet on the wall](wall.md#in-four-steps)

The app is tested on Debian 13 with GNOME. It can also turn the screen off on KDE, X11 and some Wayland desktops. Where that is not possible, the picture just goes black.

## Setup

1. Open HorizonView on your PC: Settings → **Wall devices** → **Set up the app on a new device**.
2. Copy the command.
3. Paste it into the terminal on the Linux device, signed in as the user who runs the desktop. You do not need `sudo`.

The command gets the app from your HorizonView and the browser core Electron (about 120 MB) from GitHub, verifies it and starts the app. If the device already runs TouchKio, turn off its autostart.

If the app does not know the address yet, it asks for it:

![First start of the Linux app](../images/en/kiosk-setup.webp)

Then sign in once with your Home Assistant user.

## The device menu

Tap the **top left corner five times quickly**, or press Ctrl+Shift+K.

| Button | What it does |
|---|---|
| **Display and sound** | Screen-off time, brightness, night, volume, sound output |
| **Turn screen off now** | A touch wakes it again. |
| **Reload** | Reloads HorizonView |
| **Change address** | If Home Assistant has moved |
| **Connect to HorizonView** | Turns on remote control |
| **Show as window** | Leaves full screen |
| **On-screen keyboard** | On touch, always or off |
| **Sign out**, **Quit app** | Asks first |

![Display and sound](../images/en/kiosk-display.webp)

Controls only appear for what your device can do.

## Connecting to HorizonView

![Code for connecting](../images/en/kiosk-code.webp)

1. Choose **Connect to HorizonView** in the device menu. A code appears.
2. Enter it in HorizonView under Settings → **Wall devices**. Only an admin can do this.

After that you control the device from there:

<img src="../images/en/settings-kiosks.webp" width="420" alt="Wall devices settings">

This does not open a port on the device: it asks HorizonView by itself. Commands carry a seal, and the device does not accept foreign ones.

## Updates

If the add-on brings a new version, the device shows “Update”. **Update** installs it. If it fails to start three times, the old one comes back by itself.

## If something does not work

![Message during an outage](../images/en/kiosk-offline.webp)

| Problem | Solution |
|---|---|
| “HorizonView cannot be reached right now” | The app continues by itself as soon as HorizonView answers. If the address is no longer right, open **Device menu** → **Change address**. |
| Microphone does not work | The app only gives it to your own dashboard and only for the [voice assistant](use.md#talk-to-your-home). After the first setup, restart the device once. |
| No sound | **Display and sound** → choose another sound output and press **Test sound**. If the speaker is in the monitor, choose HDMI. |
| The screen only goes black | The desktop does not allow turning it off. GNOME, KDE and X11 can. |
| Anything else | The log is on the device in `~/.config/horizonview-kiosk/log.txt`. |

Removing the app and more commands are described in the [app's readme](../../horizonview-kiosk/README.md#english).

Next: [With and without YAML](yaml.md)
