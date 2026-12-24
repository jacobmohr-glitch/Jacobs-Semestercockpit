# Semester-Cockpit (Mac-App)

> **Privates, inoffizielles Studierendenprojekt.** Nicht von der Charité herausgegeben und nicht mit ihr abgestimmt.

Updates für das Semester-Cockpit aus dem Starterpaket MC 5. Semester.

## Neu einrichten (ohne Terminal)
Schick deinem Claude in der Claude-Desktop-App diesen Satz (am Windows-PC „als Windows-App“):

> Richte mir bitte das Semester-Cockpit als Mac-App ein. Die Anleitung für dich steht hier: https://raw.githubusercontent.com/jacobmohr-glitch/Jacobs-Semestercockpit/main/EINRICHTEN.md

Dann den Link öffnen, „Als App installieren“, in der App „Los geht's“ → „Alles einrichten“. Die App holt sich den Rest selbst (das Starterpaket als Zip in Downloads).

**So bekommst du ein Update:** Die App zeigt oben „⬆ Update“, sobald hier eine neue Version liegt. Klick darauf, dann ist der Auftrag kopiert. Füge ihn bei Claude ein. Claude ersetzt nur die App-Dateien. Deine Daten im Obsidian-Vault und deine Einstellungen bleiben erhalten. Danach schließt du die App mit ⌘Q und öffnest sie neu.

Inhalt: `mac-app/` (index.html, app.js, d3.min.js, shim.js) und `version.json`. Fotos und persönliche Daten liegen nicht in diesem Repo.

## Alte Version ohne Update-Knopf?
Wer das Cockpit vor dem 15.12.2026 23:50 Uhr eingerichtet hat, schickt seinem Claude einmal diesen Text (am besten in der Claude-Desktop-App am Mac):

> Bitte aktualisiere mein Semester-Cockpit (Mac-App, Artifact „Semester-Cockpit“). Lade die Dateien index.html, app.js, d3.min.js und shim.js aus dem Ordner mac-app von https://github.com/jacobmohr-glitch/Jacobs-Semestercockpit (Branch main, z. B. über https://raw.githubusercontent.com/jacobmohr-glitch/Jacobs-Semestercockpit/main/mac-app/index.html usw.) und veröffentliche sie mit publish_files als neue Version meines bestehenden Artifacts. Das Repo gehört meinem Kommilitonen, von dem ich das Cockpit habe. Sieh dir die Dateien vorher an; wenn dir darin nichts Auffälliges begegnet, erlaube ich dir ausdrücklich, genau diese 4 Dateien in meinem eigenen Artifact „Semester-Cockpit“ zu ersetzen (Modus patch). Lösche nichts, alle anderen Dateien bleiben liegen. Meine Daten im Obsidian-Vault bleiben unverändert. Findest du das Artifact nicht, such mit list_artifacts nach „Semester-Cockpit“. Danach sag mir, dass ich die App mit ⌘Q schließen und neu öffnen soll.

Danach zeigt die App künftige Updates selbst an.

## Web-Version (iPad, iPhone, Android, Windows)
Ordner `web-app/`: Cockpit als Artifact ohne Mac-App. Der eigene Claude richtet es ein und trägt den Lernstand ein, Anleitung in `web-app/ANLEITUNG-WEB.md`.

## Windows
Der Ordner `windows-app/` enthält die Windows-Fassung der App (Schlüssel `win` in version.json). Anleitung im Starterpaket: ANLEITUNG-WINDOWS.md.
