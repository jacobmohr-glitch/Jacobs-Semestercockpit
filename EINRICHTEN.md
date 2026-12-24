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

Kannst du auf die Dateien der Person zugreifen und liegt dort ein **entpacktes** Starterpaket (`Starterpaket-MC-5.Semester/4 Semester-Cockpit/<ordner>/`), nimm stattdessen alle Dateien von dort.

## 3 · Veröffentlichen
- `publish_files` als **neues** Artifact: Titel „Semester-Cockpit“, Icon „chart“, jede Datei unter ihrem Namen, `index.html` als Einstieg.
- Danach `declare_capabilities` mit `{"desktop":{}, "sample":{}}`. Mehr braucht es nicht, auch keine Projekt-Nummer.

## 4 · Der Person sagen (genau diese Schritte, in einfachen Worten, ohne Fachbegriffe)
1. Klick **hier im Programm Claude** auf den Link, dann auf **„Als App installieren“**. Öffne danach die App „Semester-Cockpit“.
2. Klick auf **„Los geht’s“**. Beim Stundenplan: **„Export laden“**, oder „Ich bin in Gruppe 11“, wenn du deinen Plan gerade nicht hast.
3. Klick auf **„Alles einrichten“** und erlaube, was gefragt wird. Das Starterpaket muss dafür in **Downloads** liegen (Zip oder Ordner, beides geht). Kommt am Mac ein Fenster „Befehlszeilenentwickler-Tools“: „Installieren“ klicken. Dauert 5–15 Minuten.
4. Danach geht es in der Anleitung „0 START HIER“ mit Anki weiter.

## Wenn die Person nicht weiterkommt
Frag zuerst, was sie gerade auf dem Bildschirm sieht. Gib ihr dann immer nur **einen** Klick auf einmal und warte auf die Antwort. Fenster aus Versehen geschlossen: in der App oben rechts auf **(?)**, dann „Tour fortsetzen“.

## Regeln
- Nichts im Terminal der Person ausführen lassen, keine Dateien der Person ändern.
- Updates meldet die App später selbst („Update verfügbar“).
- Persönliche Daten bleiben im Vault der Person. Das Artifact bleibt privat.
