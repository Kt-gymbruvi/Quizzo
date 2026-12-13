# Quizzo – Fahrplan

Stand: November 2026. ✅ = fertig, 🔨 = in Arbeit, ⏳ = geplant

## Grundlagen
- ✅ Etappe 1: Startseite, Supabase-Verbindung, Deployment auf GitHub Pages
- ✅ Etappe 2: Lehrkraft-Login (nur eingeladen), Quizze anlegen/bearbeiten
- ✅ Etappe 3: Live-Spiel (PIN, Lobby, Countdown, Auswertung, Endstand, Daten löschen)
- ✅ Etappe 4: neun Fragetypen, Import/Export, Wieder-Einsteigen nach „Zurück“, Handy-Ansicht ohne Scrollen
- ✅ Etappe 9 (veröffentlicht, SQL `008`):
  - Beamer (iPad quer) und Handy ohne Scrollen: Inhalt wird automatisch verkleinert, wenn er nicht passt
    (Lobby, Frage, Auswertung, Endstand; Handy auch bei langen Antworten, in Aufgaben und in der Wiederholung)
  - „Meine Quizze“ neu: Ordner (Spalte links), Suche, Sortierung (zuletzt bearbeitet / zuletzt gespielt / Name),
    kompakte Zeilen mit „▶ Spielen“, „📝 Verteilen“ und „⋯“-Menü; verteilte Aufgaben in eigenem Reiter (veröffentlicht)
  - Unterordner (z. B. Oberstufe › Evolution › Selektion): Baum links, Brotkrumen, Unterordner-Kacheln,
    Ordner anlegen/umbenennen/verschieben/auflösen – ohne neue SQL-Datei
  - Zeitlimit pro Frage bei Hausaufgabe und Prüfung (feste Zeit oder Zeiten aus dem Quiz); Fragen werden erst
    beim Öffnen übertragen, zu spät = 0 Punkte, die Lehrkraft sieht ⏱ in den Ergebnissen
- ✅ Etappe 21 (SQL `025`, veröffentlicht 13.12.2026): Ordner nach **Fach › Jahrgang › Thema** wie bei den Lernangeboten
  statt freier Ordner – Baum links, Brotkrumen, Kacheln, „⋯ → Einordnen“ (Fach, mehrere Jahrgänge, Thema frei mit
  Vorschlägen); neues/importiertes Quiz landet im geöffneten Ordner. Gleiches in Klassenfunk (SQL `kf_003`).
- ✅ Etappe 22 (ohne SQL, noch nicht veröffentlicht): „Alte Ordner übernehmen“ – Vorschläge aus den alten Ordnernamen mit Vorschau.

## Frageneditor (Etappe 4 ✅ veröffentlicht · Etappe 5 Medien ✅ veröffentlicht · Etappe 15 ✅ SQL `014`, noch nicht veröffentlicht)
| Nr. | Fragetyp | Interner Name | Punkte | Etappe |
|---|---|---|---|---|
| 1 | Multiple Choice (eine oder mehrere richtig, 2–6 Antworten) | `auswahl` | ja | 4 |
| 2 | Richtig/Falsch | `wahrfalsch` | ja | 4 |
| 3 | Freitext (Antwort eintippen, mehrere akzeptierte Lösungen) | `freitext` | ja | 4 |
| 4 | Puzzle/Sortieren (richtige Reihenfolge) | `reihenfolge` | ja | 4 |
| 5 | Zuordnung (Paare verbinden, Teilpunkte) | `zuordnung` | ja | 4 |
| 6 | Umfrage und Wortwolke | `umfrage`, `wortwolke` | nein | 4 |
| 7 | Offene Frage (längere Antwort; optional bis 1000 Zeichen und in Hausaufgabe/Prüfung von Hand bewertet) | `offen` | nein / von Hand | 4, 18 |
| 8 | Schieberegler (Zahl schätzen, je näher desto mehr Punkte) | `schieberegler` | ja | 4 |
| 9 | Präsentationsfolie (Info ohne Antwort) | `folie` | nein | 4 |
| 10 | Audio und Video (sowie Bilder zu Fragen) – nur am Beamer | Spalte `medium` | – | 5 |
| 11 | Kategorisieren (Begriffe in 2–4 Gruppen sortieren, Teilpunkte) | `kategorien` | ja | 15 |
| 12 | Lückentext (eintippen oder aus Liste wählen, Teilpunkte pro Lücke) | `lueckentext` | ja | 15 |
| 13 | Bild-Hotspot (richtige Stelle im Bild antippen; Bild auch auf den Handys) | `hotspot` | ja | 15 |

Etappe 5: Bild, Audio, Video hochladen (Supabase Storage, Bilder automatisch verkleinert) oder YouTube-Link (datensparsam über youtube-nocookie), jeweils mit optionalem Ausschnitt (von/bis). Unbenutzte Dateien werden automatisch gelöscht.
Ideen für später: Medien auch auf den Handys anzeigen (Schalter pro Frage), Countdown erst nach dem Abspielen starten, Bilder als Antworten.

Etappe 18 (SQL `016`, noch nicht veröffentlicht): offene Fragen mit „Lange Antworten“ (1000 Zeichen) und „Von Hand bewerten“ –
in Hausaufgabe und Prüfung bewertet die Lehrkraft jede Antwort mit ✗ / ½ / ✓ (normale oder doppelte Punkte), auch Freitext-Antworten
lassen sich nachträglich umbewerten (z. B. Tippfehler). Wartende Antworten zeigt die Ergebnistabelle mit „?“. Im Live-Spiel ohne Punkte.

Außerdem in Etappe 4: Punkte pro Frage (keine/normal/doppelt), Quiz importieren/exportieren (JSON, siehe `docs/QUIZ-DATEIFORMAT.md`), Quiz und einzelne Fragen kopieren.

## Startseite kt-gymbruvi.github.io
- ✅ Etappe 10 (SQL `009`, Tabelle `lernangebote`): Ordnung der Lernangebote direkt auf der Seite ändern (`lernen/#bearbeiten`)
- Alles Weitere zur Startseite steht in deren Repo (`../Kt-gymbruvi.github.io/docs/PROJECT-STATUS.md`).

## Kleinigkeiten ⏳
- ✅ Schieberegler: Jahreszahlen ohne Tausenderpunkt (1975 statt 1.975; Punkt erst ab 10.000)
- „Passwort vergessen?“ braucht einen eigenen SMTP-Server in Supabase

## Spielmodi (ab Etappe 6)
- ✅ Klassisch (= bisheriges Live-Spiel) – Etappe 6, veröffentlicht
- ✅ Team – Etappe 6, veröffentlicht: Lehrkraft wählt 2–6 Teams, automatische Verteilung
  aufs kleinste Team, Umsetzen in der Lobby (⇄), Teampunkte = Durchschnitt der Mitglieder, Siegerpodest der Teams
  (Ideen für später: Teams selbst wählen lassen, ein Handy pro Team)
- ✅ Klassen-Challenge – Etappe 17 (SQL `015`, noch nicht veröffentlicht): alle gemeinsam gegen das Quiz, keine Rangliste;
  Beamer und Handys zeigen „x % richtig als Klasse“ (Durchschnitt über die aufgelösten Fragen mit Wertung, keine Antwort = 0)
  mit Medaillen Bronze 50 % / Silber 70 % / Gold 90 %; Endstand ohne Namen, auf dem Handy „Du hast x Punkte beigetragen“
- ✅ Selbstlernen – Etappe 8, veröffentlicht: Link/Code, ohne Namen, beliebig oft,
  Lösung nach jeder Frage; die Lehrkraft sieht nur anonym „wie viele richtig“ pro Frage
- ✅ Hausaufgaben – Etappe 8, veröffentlicht: Spitzname, Abgabefrist (max. 14 Tage),
  jede Frage einmal, Punkte ohne Zeitbonus; Ergebnistabelle und CSV-Export; Löschung 7 Tage nach der Frist
- ✅ Prüfung – Etappe 8, veröffentlicht: 1–60 Pseudonym-Codes zum Ausdrucken (Name nur auf Papier),
  keine Lösungen auf dem Handy, Codes bei Gerätewechsel freigeben; Löschung spätestens nach 30 Tagen
  (Ideen für später: Medien auf dem Handy erlauben, Frist verlängern)
- ✅ Mischen – Etappe 14 (SQL `013`, noch nicht veröffentlicht): bei Hausaufgabe und Prüfung bekommt jede Person Fragen und
  Antwortmöglichkeiten in eigener Reihenfolge (fest pro Person, Neuladen ändert nichts); Folien bleiben an ihrem Platz
- ✅ Zeitlimit pro Frage für Hausaufgabe und Prüfung – Etappe 9, veröffentlicht (gegen Nachschlagen/KI-Hilfe; verhindert sie nicht ganz)
- ✅ Klassen-Duell (Jeopardy-Stil) – Etappe 11–13, veröffentlicht: in „Meine Quizze“ 2–6 Quizze abhaken
  (= Kategorien), 2–6 Teams, 3–5 Felder (100–500 Punkte), Fragen der Reihe nach oder zufällig, optional Abzug bei
  falscher Antwort; nur am Beamer, Spielstand nur auf dem Lehrkraft-Gerät, Rückgängig, Endstand
  - Etappe 13: wählbarer Buzzer – ein Handy pro Team (QR-Code/PIN), wer zuerst drückt, ist dran; nach „falsch“ dürfen die anderen
  - Etappe 12 (SQL `010`): Schwierigkeit pro Frage im Editor (leicht/mittel/schwer) – leichte Fragen auf 100, schwere auf 500
- ✅ Turnier – Etappe 7, veröffentlicht: nach dem Endstand „Runde 2 mit anderem Quiz“,
  dieselben Mitspielenden und Teams, Punkte laufen weiter, Antworten der Vorrunde werden gelöscht
- ✅ Diagnose – Etappe 16 (ohne SQL, noch nicht veröffentlicht): im Endstand „📊 Diagnose“ (nur für die Lehrkraft, nicht am Beamer):
  Quote pro Frage, häufigste falsche Antwort, Tabelle „Wer braucht noch Hilfe?“, Knopf „Wiederholungs-Quiz anlegen“
  (Fragen unter 60 % richtig); nichts wird zusätzlich gespeichert, beim Beenden ist alles gelöscht
- ✅ Wiederholung – Etappe 7, veröffentlicht: falsch beantwortete Fragen merkt sich nur das
  Handy des Schülers (max. 50, 30 Tage), Übungsseite `#/wiederholen` ohne Zeitdruck, richtig geübte verschwinden

### Vor den Spielmodi zu klären (Datenschutz)
Die aktuellen Regeln in `CLAUDE.md` sagen: keine Klarnamen, Spieldaten werden nach Spielende gelöscht.
- **Selbstlernen / Hausaufgaben** laufen über Tage – Antworten müssen bis zur Abgabefrist gespeichert bleiben (danach löschen).
- **Prüfung** braucht eine Zuordnung zu einzelnen Schülern – widerspricht „keine Klarnamen“ (Idee: Pseudonym-Codes, deren Zuordnung nur die Lehrkraft offline kennt).
- ~~Turnier~~ und ~~Wiederholung~~: gelöst ohne zusätzliche Speicherung auf dem Server (siehe oben).
- Selbstlernen, Hausaufgaben, Prüfung: Vorschläge von der Lehrkraft angenommen und in Etappe 8 umgesetzt (Regeln in `CLAUDE.md`).
- Empfehlung: Einsatz für benotete Prüfungen mit der/dem Datenschutzbeauftragten der Schule abstimmen.
