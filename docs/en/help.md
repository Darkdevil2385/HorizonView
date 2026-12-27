# Help

**English** · [Deutsch](../de/help.md) · [Contents](README.md)

The question mark in the settings opens short help topics with a search:

<img src="../images/en/help.webp" width="380" alt="Help in HorizonView">

## Common questions

| Question | Answer |
|---|---|
| I do not see a pencil. | Only admins of Home Assistant can edit. |
| A device is missing. | HorizonView shows everything Home Assistant knows. Set it up there first. |
| Rooms are empty. | Assign the devices to an area in Home Assistant and reload HorizonView. |
| A device was renamed. | Settings → **Missing devices**. There you replace it everywhere at once. |
| It looks distorted on the wall. | Settings → **Size and screen** → **Fit automatically** |
| The tablet is slow. | Settings → **Size and screen** → Effects **Reduced** |
| Pictures for films are missing. | You need your own free key from TMDB. Enter it under Settings → **Backup, language and code** → **Keys for pictures and maps**. |
| The live camera picture is delayed. | Tap “slight delay” to see the reason. H.264 in the settings of the camera often helps. |
| The page no longer works after adding custom code. | Open the address with `?safe=1` at the end. |
| I forgot the PIN. | See [Protection and PIN](wall.md#protection-and-pin) |

## My device is not recognised

1. In HorizonView, open Help → **My device is not recognised** → **Report a device**.
2. Save the file. It contains brand, model and the kind of sensors, but no readings, names, rooms, addresses or serial numbers.
3. Look through it briefly and attach it to a [new issue](https://github.com/Darkdevil2385/HorizonView/issues/new/choose). You need a GitHub account, and the issue is public.

HorizonView never sends anything by itself.

## Which data leaves my home?

Only what a card you use needs: map tiles, rain radar, pollen and air values, weather warnings and pictures for films and games. For pollen and warnings, your location is sent to Open-Meteo and the German Weather Service, rounded to a few kilometres. Settings → **Backup, language and code** → **Weather services** turns this off.

## Reporting a bug

If something goes wrong in the program, admins see a small window:

<img src="../images/en/trouble.webp" width="380" alt="Window showing an error">

1. Tap **View and report** and briefly describe what you were doing.
2. Check the report. Names, devices and addresses have already been removed, and you can change everything.
3. **Report on GitHub** opens the form, already filled in. Nothing is sent until you submit it there. You need an account, and the report is public.

You can turn the window off under Settings → **Backup, language and code** → **Error messages**. The latest errors are listed there too.

For everything else: [New issue](https://github.com/Darkdevil2385/HorizonView/issues/new/choose) on GitHub. Please include the version (Settings → **Backup, language and code**), the device and the browser.
