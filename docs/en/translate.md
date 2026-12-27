# Translating into another language

**English** · [Deutsch](../de/translate.md) · [Contents](README.md)

German and English are built into HorizonView. You can add any other language yourself, right in the browser. Only Home Assistant admins can do this.

![Translating in HorizonView](../images/en/translate.webp)

## Getting started

1. Settings → **Backup, language and code** → **Translate another language**
2. Choose your language. If it isn't listed, enter its code, for example `is` for Icelandic. Your Home Assistant already comes with around 300 words such as “Save” or “Open”, and they are filled in right away.
3. The existing text is on the left, and you write yours on the right. It is saved automatically.
4. **Use this language** switches HorizonView to your language.

You don't have to translate everything. Anything still missing appears in English. The texts everyone sees on the pages come first.

## What helps

| | |
|---|---|
| **Open**, **Translated**, **Check** | shows only these texts |
| **All areas** | narrows it down, e.g. to texts in cards |
| `{n}`, `{name}` … | placeholders where a value appears later. Tap one to insert it. |
| **=** | keeps the text unchanged, e.g. for names |
| **Save as file**, **Import file** | for passing it on or for another home |

If a placeholder is missing, the text is listed under **Check**. Until it is right, it appears in English.

## Submitting it for everyone

1. **Submit for everyone** → **Save file**
2. **Open GitHub** and drag the file into the “Language file” field
3. Submit the form. You need a GitHub account, and the report is public.

The file only contains texts of HorizonView, nothing from your home. If you know GitHub, send the file as a pull request for the folder [`horizonview/languages`](https://github.com/Darkdevil2385/HorizonView/tree/main/horizonview/languages). A check runs there automatically.

## Good to know

- Dates, times and numbers follow the language automatically.
- Your own texts take priority over the included ones and survive updates.
- States HorizonView doesn't know, such as washing machine programmes, use the names from Home Assistant.
- Names of devices and rooms come from Home Assistant and are not translated.
- The clock in words, the preview, the guide and the Linux app are only available in German and English.
- Languages written from right to left are not supported yet.

Next: [Help](help.md)
