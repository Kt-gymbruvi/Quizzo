# Projektstand – Quizzo

Stand: 20.11.2026 · live unter https://kt-gymbruvi.github.io/Quizzo/ · Etappen 14–19 mit Push auf `main` veröffentlicht
Tests: 21 Testdateien, 373 Tests grün (`npm test`); Build grün.

## Weniger Serveranfragen im Live-Spiel – 24.12.2026 (nicht veröffentlicht, Zweig `weniger-anfragen`)
- Antworten der Handys lösen kein Signal mehr aus (vorher luden dadurch alle Geräte neu); der Beamer sieht sie durch sein Nachfragen alle 1,5 s. Handys fragen mit Live-Verbindung nur alle 12–15 s nach, ohne weiter alle 2 s; sofort nach dem Verbinden, bei Bildschirm an und WLAN zurück; alle 2 s, wenn die Zeit um ist und die Auflösung fehlt oder ein Abruf scheiterte. Der Beamer wiederholt das Signal beim Wechsel nach 2 s. Code: `useSpielKanal`, `useNachfragen` in `src/lib/spiel.ts`. Keine Migration.
- Gemessen (Chrome, 1 Beamer und 25 Handys gegen einen nachgebauten Server, eine Frage samt Auswertung, 45 s): 1.321 → 216 Anfragen, 702 → 104 Live-Nachrichten. Automatisches Auflösen bis 1,5 s nach der letzten Antwort (vorher sofort). Signal verloren: neue Frage nach höchstens etwa 2 s, beide Signale verloren: 11,6 und 13,1 s (Grenze 15 s).
- Tests: 13 neue in `nachfragen.test.tsx`; alle 420 grün, Build grün. Nicht geprüft: echtes Supabase, Schul-WLAN, echte Handys (vor allem iPhone nach dem Sperren).
- Offen: Klassenfunk ist ähnlich gebaut und braucht ein eigenes Konzept.

## Migration 027 – Liste der Lernangebote absichern – 22.12.2026 (ausgeführt 22.12.2026)
- Nur Konten in `lernangebote_verwaltung` dürfen `lernangebote` ändern; bisher konnte jedes angemeldete Konto Einträge für neue Ordner anlegen. Laut Lehrkraft ausgeführt, eigenes Konto eingetragen (`EINRICHTUNG.md`, Schritt 23); von außen geprüft: Tabelle vorhanden, ohne Anmeldung gesperrt. Nicht geprüft: Speichern unter „Bearbeiten“ mit echter Anmeldung. Keine Änderung am Code der Apps.
- Nummer 026 ist vom Zweig `claude/lehrraum-runde-026` belegt; 027 hängt nicht davon ab.

## Etappe 21: Ordner nach Fach › Jahrgang › Thema – 13.12.2026 (veröffentlicht, SQL 025 ausgeführt)
- „Meine Quizze“ ordnet nach Fach › Jahrgang › Thema wie die Lernangebote (Baum links, Brotkrumen, Kacheln der nächsten Ebene). „⋯ → Einordnen“: Fach, mehrere Jahrgänge, Thema frei (Vorschläge aus benutzten Themen; früherer Ordnername als Vorschlag). Neues Quiz („+ Neues Quiz“ per Adressparameter), Import und Kopie landen im geöffneten Ordner bzw. behalten die Ordnung. Die freien Ordner (`ordner.ts`, Unterordner, leere Ordner im localStorage) sind entfernt; die Spalte `ordner` bleibt in der Datenbank.
- Neu `src/lib/ordnung.ts`, Migration **025** (Spalten `fach`, `stufen`, `thema`, mit Prüfungen). Ohne 025 lädt die Liste weiter, Einordnen meldet die fehlende Migration.
- Tests: neue `ordnung.test.tsx` (Logik, Baum, Einordnen, Editor, ohne Migration), 2 SQL-Tests; `unterordner.test.tsx` entfernt, `ordner-zeitlimit.test.tsx` angepasst. 403 Tests grün, Build grün. Im Chromium (1180 × 820, Attrappe statt Server) angesehen. Nicht geprüft: echtes Supabase, Safari/iPad.
- Migration 025 und kf_003 laut Lehrkraft am 13.12.2026 ausgeführt. Bestehende Quizze stehen danach unter „Ohne Fach“ und müssen einmal eingeordnet werden.

## Rückweg zur Tafel auch in der Übersicht – 12.12.2026
- Kam die Lehrkraft aus der Lehrraum-Tafel (`?tafel=` in diesem Tab), zeigt jetzt auch die Kopfzeile der Quiz-Übersicht, des Editors und der übrigen Lehrkraft-Seiten (`LehrkraftKopf`) „‹ Tafel“ – vorher nur die Beamer-Ansicht eines Spiels. Keine Migration.
- Tests: 2 neue in `lehrkraft.test.tsx`; 402 Tests grün, Build grün. Nicht im Browser und nicht am iPad geprüft.

## Migration 024 – Quizzo-Beitritt über Mitmachen (Lehrraum) – 12.12.2026
- Spalte `quizzo` (Spiel-PIN, 6 Ziffern) an `lr_sitzungen`, `lr_sitzung_quizzo(code, pin)` nur für die eigene Lehrkraft und nur für eine laufende Freigabe (`null` blendet aus); `lr_mitmachen_stand` liefert `quizzo` mit. Wie der Klassenfunk in 023. Ändert keine bestehenden Daten, läuft nach 023. Keine Änderung am Code von Quizzo – die Schüler kommen über `#/mitspielen?pin=` hinein.
- Tests: 2 neue SQL-Tests in `src/test/sql/datenbank.test.ts` (setzen/entfernen, getrennt vom Klassenfunk; fremde Lehrkraft, anonym, ungültige PIN). **Die Lehrkraft führt 024 im SQL-Editor aus**, sobald Lehrraum Etappe S9 veröffentlicht ist (ohne 024 läuft Lehrraum weiter wie bisher).

## Rückweg zur Lehrraum-Tafel – 12.12.2026 (Zweig `claude/brave-archimedes-lfzqbg`, nicht veröffentlicht)
- Startet die Lehrkraft ein Spiel aus der Lehrraum-Tafel (Schnellstart), trägt die Adresse `?tafel=frei` bzw. `?tafel=<Klassenkennung>`. Dann zeigt die Beamer-Ansicht oben links **„‹ Tafel“**: schließt den Tab (die Tafel ist wieder vorn) oder öffnet die Tafel im selben Tab. **„Spiel beenden“** führt danach direkt zurück zur Tafel statt zur Quizliste. Ohne den Zusatz ändert sich nichts.
- Neu `src/lib/tafel.ts` (Kennung prüfen, Adresse der Tafel selbst bauen, im sessionStorage des Tabs merken), `ZurTafel` in `components.tsx`, `SpielLeiten.tsx`. Keine Migration.
- Tests: 2 neue in `spiel.test.tsx`; 398 Tests grün, Build grün. Im Chromium geprüft: Knopf in der Lobby, Tab schließt sich, wenn ihn die Tafel geöffnet hat. Nicht geprüft: Safari auf dem iPad.

## Für Lehrraum vorbereitet, nicht ausgeführt (11.12.2026, Zweig `claude/admiring-cerf-u8trke`)
- **Migration 023 – Material freigeben und Klassenfunk-Beitritt (Mitmachen):** Spalte `klassenfunk` (PIN, 6 Ziffern) mit `lr_sitzung_klassenfunk`; Spalte `material` an `lr_sitzungen` (höchstens 10 Ordnernamen öffentlicher Lernangebote, optional Gruppenkennung; geprüft mit `lr_material_gueltig`), `lr_sitzung_material` nur für die eigene Lehrkraft, `lr_mitmachen_stand` liefert `material` mit. Keine Namen, keine Inhalte. Läuft nach 022. SQL-Tests in `src/test/sql/datenbank.test.ts` grün. **Die Lehrkraft führt 023 erst aus, wenn Lehrraum M2/M3 veröffentlicht werden.**

## Implementiert und veröffentlicht
- **Lehrkraft:** Anmeldung nur für eingeladene Konten, Passwort ändern/setzen (Einladungs-/Reset-Link `#/passwort`).
- **Quizze:** Editor mit neun Fragetypen (`auswahl`, `wahrfalsch`, `freitext`, `reihenfolge`, `zuordnung`, `umfrage`/`wortwolke`, `offen`, `schieberegler`, `folie`), Punkte pro Frage, Zeitlimit, Schwierigkeit (leicht/mittel/schwer), Medien (Bild/Audio/Video hochladen oder YouTube, optional Ausschnitt; nur am Beamer). Import/Export als JSON (`docs/QUIZ-DATEIFORMAT.md`), Kopieren von Quizzen und Fragen. „Meine Quizze“ mit Ordnern/Unterordnern, Suche, Sortierung (Ordner ab Etappe 21: Fach › Jahrgang › Thema).
- **Live-Spiel:** PIN + QR, Lobby, Countdown, Auswertung, Endstand; Modi klassisch und Team (2–6 Teams, Durchschnittswertung); Turnier (weitere Runde mit anderem Quiz); Wieder-Einsteigen nach „Zurück“; Beamer und Handy ohne Scrollen (`<Einpassen>`).
- **Aufgaben ohne Live-Spiel:** Selbstlernen (anonym), Hausaufgabe (Spitzname, Frist ≤ 14 Tage, CSV-Export), Prüfung (Pseudonym-Codes zum Ausdrucken); optional Zeitlimit pro Frage.
- **Wiederholung:** falsch beantwortete Fragen nur auf dem Schülerhandy (`#/wiederholen`).
- **Klassen-Duell** (Jeopardy): 2–6 Quizze als Kategorien, 2–6 Teams, Spielstand nur auf dem Lehrkraft-Gerät; optionaler Buzzer (ein Handy pro Team, `#/buzzer?pin=`).
- **Datenbank** (`supabase/migrations/001`–`012`): 001–010 laufen in Produktion; 011 (Tresore für den Lehrraum) laut `EINRICHTUNG.md` am 14.11.2026 ausgeführt, 012 (Tafeln) liegt im Repo – Ausführung hier nicht dokumentiert.

## Etappen 14–19 (20.11.2026 veröffentlicht)
- **Etappe 14 – Mischen** (SQL `013`): Fragen und Antworten bei Hausaufgabe/Prüfung pro Person gemischt.
- **Migration 020 – Hotspot mit mehreren Bereichen**: `inhalt.ziele` (bis 30, `ziel` = erster Bereich, Abwärtskompatibilität; `alle: true` = Schüler tippen so viele Stellen wie Bereiche, Antwort ist eine Punkteliste, Teilpunkte pro getroffenem Bereich); Lösung vom Server ist nun eine Liste (`hotspot_ziele()`). Logo: weiße Schrift von Pixelresten bereinigt. **SQL 020 muss die Lehrkraft noch im SQL Editor ausführen.**
- **Etappe 15 – Neue Fragetypen** (SQL `014`): Kategorisieren, Lückentext (eintippen/auswählen), Bild-Hotspot; Teilpunkte.
- **Etappe 16 – Diagnose** (ohne SQL): nach dem Live-Spiel schwere Fragen, häufigste Fehler, Wiederholungs-Quiz anlegen.
- **Etappe 17 – Klassen-Challenge** (SQL `015`): alle gemeinsam, Klassenfortschritt in % mit Medaillen statt Rangliste.
- **Etappe 18 – Von Hand bewerten** (SQL `016`): offene Fragen (optional 1000 Zeichen) in Hausaufgabe/Prüfung mit ✗ / ½ / ✓ bewerten, Freitext umbewerten.
- **Etappe 19 – Wortwolke neu + Ton** (ohne SQL, noch nicht committet): Wortwolke mit der Frage in der Mitte und schwebenden Wörtern (`src/wortwolke.tsx`); Musik und Effekte am Beamer (`src/klang/`): Quizzo im Kahoot-Stil, Klassen-Duell im Jeopardy-Stil, 🔊/🔇-Schalter. Gleiches in Klassenfunk (Lounge). Nur per Test und Vorschau der Wolke geprüft – **Klang noch nicht gehört**, Lautstärke/Geschmack bitte am Beamer prüfen.
- **Migrationen `013`–`016`** sind am 20.11.2026 in Produktion bestätigt (013 und 016 waren schon vorhanden, 014 und 015 frisch ausgeführt).

## Struktur
```
src/App.tsx, main.tsx, components.tsx, einpassen.tsx, wortwolke.tsx, index.css
src/klang/            motor (Web Audio), noten, hooks (Ton-Schalter), quizzo (Kahoot-Stil), duell (Jeopardy-Stil)
src/pages/            Startseite, Mitspielen, Aufgabe, Wiederholen, Buzzer, QuizLeiten
src/pages/lehrkraft/  Anmelden, Passwort, QuizListe, QuizEditor (+ editor/), SpielStarten, SpielLeiten,
                      SpielDiagnose, Aufgabe*, Duell, DuellEinrichten
src/spiel/            Beamer.tsx, Handy.tsx, HotspotBild.tsx, KlassenBalken.tsx
src/lib/              supabase, auth, quizze, spiel, aufgaben, fragetypen, medien, ordnung, teams,
                      wiederholung, duell, buzzer, antwortStil, schluessel, mischen, diagnose
src/test/             UI-Tests (fakeSupabase), sql/ (PGlite)
supabase/             EINRICHTUNG.md, migrations/001–016
docs/                 QUIZ-DATEIFORMAT.md, PROJECT-STATUS.md, DECISIONS.md
beispiele/            alle-fragetypen.quizzo.json (public/beispiele/zelle.svg für das Hotspot-Beispiel)
```

## Bekannte Probleme / offen
- „Passwort vergessen?“ und Einladungen an andere Lehrkräfte brauchen einen eigenen SMTP-Server in Supabase (eingebauter Versand nur fürs Supabase-Team, wenige Mails/Stunde).
- `.claude/launch.json` ist lokal geändert (Vorschau-Einträge für Startseite und Klassenfunk) und bewusst nicht committet; `beispiele/beispiel-import.quizzo.json` liegt unversioniert im Ordner (nicht Teil der Etappen).
- Prüfungsmodus für benotete Prüfungen: Abstimmung mit der/dem Datenschutzbeauftragten der Schule empfohlen (nicht dokumentiert, ob erfolgt).
- Nicht im echten Browser geprüft: Klassen-Challenge am Beamer, Bewerten-Knöpfe in der Ergebnistabelle (nur Tests); Hotspot und neue Fragetypen am Handy wurden im Browser angesehen.

## Nächste Schritte
1. Veröffentlichte Etappen 14–19 kurz im Unterricht ausprobieren (inkl. Klang am Beamer).
2. SMTP in Supabase einrichten (Voraussetzung für Kolleg:innen-Einladungen).
3. Ideen aus `FAHRPLAN.md`: Medien optional auf den Handys, Teams selbst wählen, Prüfungsfrist verlängern.

## Logo
Quizzo-Logo eingebaut (`public/logo.png` freigestellt, `public/logo-symbol.png` als Q-Zeichen/Favicon): groß auf der Startseite, als Zeichen mit Schriftzug (`Marke`) in Kopfzeilen von Spiel, Beamer und Duell. Noch nicht veröffentlicht.
