# Everyday use

**English** · [Deutsch](../de/use.md) · [Contents](README.md)

## Find things fast: search

<img src="../images/en/search.webp" width="420" alt="Search">

The magnifying glass at the top right, on a PC also Ctrl+K or the `/` key. It finds devices, rooms, pages, scenes and settings and also understands “open windows” or “light kitchen”. You can switch lights and shutters right in the results.

## Quick controls

<img src="../images/en/quick.webp" width="420" alt="Quick controls">

The lightning bolt at the top right. On phones and tablets you can also pull them down from the top edge. **Customize** lets you choose the switches, for everyone or just for you.

## Device windows

<img src="../images/en/window-light.webp" width="380" alt="Window of a lamp"> <img src="../images/en/window-climate.webp" width="380" alt="Window of a heater">

Tap or hold a card to open the window of the device. It holds all controls, schedules and the weekly plan.

![Window of the robot vacuum](../images/en/window-vacuum.webp)

![Weather window](../images/en/window-weather.webp)

![Energy window](../images/en/window-energy.webp)

## Hints

<img src="../images/en/notices.webp" width="420" alt="Hints">

HorizonView notices by itself what matters right now: gate open, window open while the heating is on, laundry done, battery low, waste collection tomorrow. You find it under the bell.

- The button takes care of it right away, e.g. **Close**.
- The check mark means “done” and applies to all devices.
- **Cameras** can report when a camera detects a person, a package, a vehicle, an animal or motion, or when someone rings. **View** opens the live picture. Turn it on under Settings → **Hints** → **Cameras**, where you also choose what and which cameras are reported.
- **Notifications from Home Assistant** such as a failed sign-in are explained in plain words. If the log has more on it, tapping the notification opens the log at the matching entry. You can also find the log through the search. Only administrators can see it.
- Choose what is reported under Settings → **Hints**.

![Log at the matching entry](../images/en/log.webp)

Hints only appear in the dashboard. They do not replace a smoke or burglar alarm.

## Quick timer

<img src="../images/en/timer.webp" width="420" alt="Timer">

The stopwatch at the top right. Tapping a time starts it at once, and the timer runs on all devices at the same time. Set your own times, the sound and a phone notification under Settings → **Header and menu**.

If you ask a Home Assistant voice device for a timer, it shows up here too, marked by the speaking head (“Potatoes” in the picture). You can pause, extend and stop it. The voice device then does the ringing. To turn this off: **Show spoken timers**.

## Scenes and routines

<img src="../images/en/flows.webp" width="420" alt="Scenes and routines">

Settings → **Quick controls and routines** → **Open scenes and routines**.

- A **scene** sets several devices at once.
- A **routine** does it by itself: by time, by the sun, triggered by a device or when someone arrives or leaves.

The ready-made suggestions are already filled in with your devices. Both live in Home Assistant and also run when no dashboard is open. Unlocking doors, opening gates and turning off the alarm system is deliberately not possible here.

## Times and schedules

| What | Where |
|---|---|
| Switch a light or outlet at a certain time | Window of the device → **New schedule** |
| Heating or light for the whole week | **Weekly plan** card or window of the device → pencil |
| Shutters by time or sun | Clock on the **Blinds** card → **Set times** |

HorizonView creates automations in Home Assistant for this. Only an admin can do it.

## Announcements

<img src="../images/en/announce.webp" width="420" alt="Announcement">

Turn them on first under Settings → **Announcements**. Then you can send a sentence from the quick controls to all other screens. It appears large and is read aloud by the text-to-speech of Home Assistant.

## Talk to your home

<img src="../images/en/assist-fly.webp" width="720" alt="The trail of light flies over the dashboard">

<img src="../images/en/assist.webp" width="420" alt="Conversation with the assistant">

Turn on the assistant under Settings → **Voice assistant**. A trail of light then flies over your dashboard. Everything below stays usable. Would you rather have a dog, a tiger, a stag or an owl instead of the cat? Choose it under **Figure**.

1. Tap the glowing button in the corner. The trail flies to the window and turns into the cat or the animal of your choice.
2. Write a sentence or tap the microphone, e.g. “Turn on the kitchen light”.
3. Close the window and it flies on as a trail.

**Five animals to choose from**

<img src="../images/en/assist-animals.webp" width="720" alt="Cat, dog, tiger, stag and owl on the chat window">

**Your own picture instead of an animal**

<img src="../images/en/assist-image.webp" width="420" alt="An own picture sits on the chat window">

1. Under **Figure** choose **Own picture**.
2. Upload a picture, e.g. your pet, a mascot or a logo.
3. If the picture has a background, cut out your subject right away: **Find it for me**, **Remove background** or with the brush. Then tap **Done**.

With **Appearance** you show the picture in its own colours or only as points of light. Size, height on the edge and **Mirror** are below.

For the conversations you need a voice assistant in Home Assistant. It only switches what you have exposed to it there.

**No microphone?** Browsers only allow it over an https address. On a wall device it works with the [Linux app](linux-app.md) from 0.3.5. Otherwise choose a voice device from Home Assistant in the settings. Writing always works.

**It doesn’t hear you?** If only silence arrives for about five seconds while listening, the chat window shows a hint. Usually no microphone is connected, or it is switched off. Many wall devices only have a socket for one. If there is sound but no speech, speak a little louder or closer to the device.

Next: [All settings](settings.md)
