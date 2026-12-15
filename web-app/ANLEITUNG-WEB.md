# Semester-Cockpit · Web-Version (iPad, iPhone, Android, Browser) – Anleitung für Claude

Diese Anleitung ist für Claude. Die nutzende Person sagt z. B.: „Richte mir das Semester-Cockpit (Web) ein, Anleitung in ANLEITUNG-WEB.md.“
Die Web-Version läuft überall, wo Claude-Artifacts laufen. Sie liest keinen Vault: **Den Lernstand trägst du (Claude) ein.** Am Mac gibt es stattdessen die Mac-App, die den Vault selbst liest (Ordner `mac-app/`).

## Dateien
| Datei | Zweck |
|---|---|
| `index.html` | Die Cockpit-Seite (alles auf 0). Enthält die Platzhalter `__KB_URL__`, `__FACE_URL__`, `__PROF_URL__`. |
| `daten/*.csv` | Startdaten: `veranstaltungen.csv` (v), `querschnitt.csv` (q), `fehler.csv` (f), `verlauf.csv` (h), `luecken.csv` (l), `stundenplan.csv` (s, **Gruppe 11**). `wissen.json` = Pharma/Erkrankungen. |
| `egg1.bin`, `egg2.bin` | Verschlüsselte Bilder für das versteckte Extra. Freischalten geht nur mit einem Wort, das Jacob persönlich verrät. |
| `verlauf.py` | Rechnet die Tageszeile für den Noten-Verlauf aus v und q. |
Quelle für alles: https://github.com/jacobmohr-glitch/Jacobs-Semestercockpit, Ordner `web-app/` (Branch main, roh über raw.githubusercontent.com).

## Einrichten (einmal)
1. **Artifact anlegen:** `list_types` → den Typ für Daten-Dashboards (**„Data“**) wählen, seine Anweisungen lesen (`describe_type`), dann `create_from_type`, Titel „Semester-Cockpit“. Die Seite dieses Typs liegt in der Datenbank im Dokument `files/index.html` (Feld `text`), die Datensätze in der Sammlung `datasets/<id>`.
2. **Assets hochladen** (`upload_asset`): die sechs CSVs aus `daten/`, `wissen.json`, `egg1.bin`, `egg2.bin`. Merke dir die `/_blob/…`-URLs.
3. **Datensätze anlegen** (`db_write`, Sammlung `datasets`), je ein Dokument mit `{title, description, source:{format:"csv", kind:"file", name, url:"/_blob/…"}, updated:{at, by:"Claude"}}`:
   `v` = veranstaltungen.csv („Lernstand je Veranstaltung“), `q` = querschnitt.csv, `f` = fehler.csv, `h` = verlauf.csv, `l` = luecken.csv, `s` = stundenplan.csv.
4. **Seite schreiben:** `index.html` laden, `__KB_URL__` → URL von wissen.json, `__FACE_URL__` → egg1.bin, `__PROF_URL__` → egg2.bin ersetzen und als `{"text": …}` nach `files/index.html` schreiben.
5. **Asset-URLs merken:** Dokument `config/assets` = `{"kb":"/_blob/…","face":"/_blob/…","prof":"/_blob/…"}`. Updates brauchen es.
6. **Stundenplan:** Ist die Person nicht in Gruppe 11, aus ihrem Stundenplan eine neue `stundenplan.csv` (gleiche Spalten) bauen, hochladen, `datasets/s` umstellen.
7. Der Person den Link geben. Am iPad: Artifact öffnen → Teilen › „Zum Home-Bildschirm“ geht, wenn der Browser das anbietet.

## Lernstand eintragen (laufend)
Immer nach einer Erklärung, Abfrage, einem Fehler oder einem Anki-Screenshot, ohne Nachfrage, kurz bestätigen:
1. Aktuelle CSV holen: `db_get datasets/v` → `source.url` → Asset lesen (`read_asset`).
2. Zeile der ID ändern: `status` (`offen` → `erklärt` → `geübt` → `sitzt`), `erklaert` (1 nach einer Themen-Erklärung), `fehler` (Anzahl offener Fehler der ID), `anki_gelernt` und `anki_trefferquote` (Prozent, aus dem Anki-Screenshot der Deckübersicht bzw. der Statistik), `tellme_geklickt`/`tellme_sicher` (Prozent), `altfragen_sicher` (Prozent richtig bei Altfragen-Abfragen).
   Querschnitt-Erkrankungen genauso in `q` (`status`, `erklaert`, `anki_gelernt`, `tellme_sicher`). Fehler als Zeile in `f` (`datum,id,thema,n,status`, status `offen`/`erledigt`).
3. Einmal am Tag `python3 verlauf.py veranstaltungen.csv querschnitt.csv verlauf.csv` → neue `verlauf.csv`.
4. Geänderte CSVs neu hochladen (`upload_asset`) und `datasets/<id>` mit `db_write` (update, `ifVersion`) auf die neue URL und `updated.at` umstellen.

## Updates
Unten im Cockpit stehen die installierte Version und der Knopf **„Nach Updates schauen“**. Er öffnet Claude mit dem fertigen Auftrag:
1. `https://raw.githubusercontent.com/jacobmohr-glitch/Jacobs-Semestercockpit/main/version.json` lesen. Ist `web` größer als die Version der Person: weiter, sonst „Du bist aktuell.“
2. `web-app/index.html` aus dem Repo laden, die drei Platzhalter mit den Werten aus `config/assets` ersetzen, mit `db_write` (update, `ifVersion`) nach `files/index.html` schreiben.
3. `datasets/*` bleiben, wie sie sind. Ändert sich `wissen.json` im Repo, auch neu hochladen und `config/assets.kb` anpassen.
