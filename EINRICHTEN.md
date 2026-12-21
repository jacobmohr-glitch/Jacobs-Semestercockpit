# Semester-Cockpit einrichten – Anleitung für Claude

Die Person, die dich hierher schickt, kann nicht programmieren. Erledige alles selbst, ohne Rückfragen zu Details. Am Ende sagst du ihr nur die Klicks.

## 1 · Welche Fassung?
- Steht in der Bitte **„Mac“** → Ordner `mac-app`.
- Steht dort **„Windows“** → Ordner `windows-app`.
- Unklar → einmal kurz fragen: „Mac oder Windows-PC?“

## 2 · Dateien holen
Lade diese vier Dateien aus dem Ordner (Branch `main`):
`index.html`, `app.js`, `d3.min.js`, `shim.js`
Adresse: `https://raw.githubusercontent.com/jacobmohr-glitch/Jacobs-Semestercockpit/main/<ordner>/<datei>`
Zum Beispiel mit `curl` in deine Arbeitsumgebung.

Kannst du auf die Dateien der Person zugreifen und liegt dort ein **entpacktes** Starterpaket (`Starterpaket-MC-5.Semester/4 Semester-Cockpit/<ordner>/`), nimm stattdessen alle Dateien von dort, auch `egg1.bin` und `egg2.bin`.

## 3 · Veröffentlichen
- `publish_files` als **neues** Artifact: Titel „Semester-Cockpit“, Icon „chart“, jede Datei unter ihrem Namen, `index.html` als Einstieg.
- Danach `declare_capabilities` mit `{"desktop":{}, "sample":{}}`. Mehr braucht es nicht, auch keine Projekt-Nummer.

## 4 · Der Person sagen (genau so kurz)
1. Den Link in der **Claude-Desktop-App** öffnen → **„Als App installieren“** → App starten.
2. In der App: **„Los geht's“** → **„Alles einrichten“**. Die App installiert Obsidian, Anki mit AnkiConnect und Python selbst und holt den Vault aus dem Starterpaket im Ordner **Downloads** (die Zip muss nicht entpackt sein).
3. Fragt die App, macOS oder Windows nach einer Erlaubnis: erlauben. Am Mac kann ein Apple-Fenster „Befehlszeilenentwickler-Tools“ kommen: „Installieren“ klicken, das dauert 5–15 Minuten.

## Regeln
- Nichts im Terminal der Person ausführen lassen, keine Dateien der Person ändern.
- Updates meldet die App später selbst („Update verfügbar“).
- Persönliche Daten bleiben im Vault der Person. Das Artifact bleibt privat.
