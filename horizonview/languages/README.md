# Languages

German is written in the code and English is in `src/lib/en.ts`. Every other language is one file here, for example `fr.json`.

**The easy way:** in HorizonView, open Settings → **Backup, language and code** → **Translate another language**. You see the English text on the left and write yours on the right. **Submit for everyone** then shows you how to hand in the file.

**By hand:**

```json
{
	"code": "fr",
	"name": "Français",
	"texts": {
		"Speichern": "Enregistrer"
	}
}
```

- The key is the German text and stays unchanged. The English text for each key is in `src/lib/en.ts`.
- Keep placeholders such as `{n}` or `{name}` exactly as they are. Their position in the sentence is up to you.
- Missing texts appear in English, so a language doesn't have to be complete.
- `node scripts/languages.mjs` checks all files (Node 24 or newer). On GitHub this also runs for every pull request.

---

# Sprachen

Deutsch steht im Code, Englisch in `src/lib/en.ts`. Jede weitere Sprache ist eine Datei in diesem Ordner, zum Beispiel `fr.json`.

**Der einfache Weg:** In HorizonView unter Einstellungen → **Sichern, Sprache und Code** → **Andere Sprache übersetzen**. **Für alle einreichen** zeigt, wie du die Datei abgibst.

Von Hand gilt: Der Schlüssel ist der deutsche Text und bleibt gleich. Platzhalter wie `{n}` müssen erhalten bleiben. Was fehlt, erscheint auf Englisch. `node scripts/languages.mjs` prüft alle Dateien.
