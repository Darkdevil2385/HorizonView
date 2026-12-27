# Tablet on the wall

**English** · [Deutsch](../de/wall.md) · [Contents](README.md)

This works with any tablet and browser. For a screen running Linux there is also a [dedicated app](linux-app.md).

## In four steps

1. **Enter a port:** for the add-on under **Configuration → Network**, e.g. `8099`. On the tablet, open `http://YOUR-HOME-ASSISTANT:8099`, without any sidebar.
2. **Separate user:** Create a user without admin rights in Home Assistant and sign in with it on the tablet.
3. **Separate dashboard:** Settings → **Dashboards and users** → **New dashboard from my home**. Under **Who sees which dashboard?** assign it to that user.
4. **Size:** Settings → **Size and screen** → **On other screens** → **Fit automatically**. Then you can edit on your PC and it fits on the wall.

## Wall panel

<img src="../images/en/settings-wall.webp" width="420" alt="Wall panel settings">

- **Return to start page after**: when nobody is touching the screen
- **Dim the screen after**: A touch brightens it again.
- **Wake by**: e.g. a motion sensor
- **Show camera when …**: The door camera appears large as soon as someone rings, with a ringtone if you like. In a browser you only hear it after the device has been tapped once.

## Screensaver

![Screensaver with clock and weather](../images/en/saver.webp)

Clock, date, weather, music and hints in front of your own photos or [light dots](effects.md). Upload photos or choose a folder from the media of Home Assistant. At night it can show just a dark clock. Try it with **View now**.

## Protection and PIN

<img src="../images/en/settings-guard.webp" width="420" alt="Protection and PIN settings">

- **Tap protection**: asks before the garage, a lock or the alarm system is switched. You can add other devices.
- **PIN**: 4 to 8 digits, for devices, whole pages or editing.
- **Lock the screen**: after a while or right away, e.g. to wipe it.
- **Forgot the PIN?** In Home Assistant, turn on “Remove PIN” in the add-on under **Configuration**, save, restart and turn it off again.

> The protection covers the controls in HorizonView. Anyone who opens Home Assistant itself can still switch everything there. That is why a separate user without admin rights is worth it.

Next: [Linux app](linux-app.md)
