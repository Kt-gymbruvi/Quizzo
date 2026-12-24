# Quizzo – Projektregeln

Quizzo ist eine Live-Quiz-Web-App für den Schulunterricht (eigener Name, eigenes Design): Die Lehrkraft erstellt Quizze und spielt sie am Beamer, Schüler spielen anonym per Handy mit PIN; dazu Aufgaben ohne Live-Spiel (Selbstlernen, Hausaufgabe, Prüfung) und das Klassen-Duell.

**Projektgedächtnis:** Stand, offene Aufgaben und nächste Schritte in `docs/PROJECT-STATUS.md`, Architekturentscheidungen in `docs/DECISIONS.md`, Etappen in `FAHRPLAN.md`. Nach größeren Funktionen oder Entscheidungen diese Dateien aktualisieren (knapp, nur Tatsächliches).
Schwesterprojekte (eigene Repos, gleiche Supabase-Datenbank): Klassenfunk (`../Klassenfunk`) und die Startseite (`../Kt-gymbruvi.github.io`).

## Technik
- Statische Web-App: Vite 8 + React 19 + TypeScript + Tailwind CSS v4, React Router (HashRouter), `@supabase/supabase-js` v2, `qrcode`.
- Tests: Vitest + Testing Library (jsdom), PGlite für SQL.
- Hosting: GitHub Pages unter https://kt-gymbruvi.github.io/Quizzo/ (Basis-Pfad `/Quizzo/`).
- Deployment automatisch per GitHub Actions (`.github/workflows/deploy.yml`: `npm ci`, `npm test`, `npm run build`) bei Push auf `main`.
- Daten, Lehrkraft-Login und Echtzeit über Supabase (Region Frankfurt). Kein eigener Server.
- Code: `src/pages/` (Schüler-Seiten), `src/pages/lehrkraft/` (Verwaltung, Editor unter `editor/`), `src/spiel/` (Beamer, Handy), `src/lib/` (Datenzugriff und Logik je Bereich), `src/test/` (Tests, `sql/` für Datenbank).

## Konventionen
- Bezeichner, Kommentare, Commit-Nachrichten auf Deutsch; Commits je Etappe („Etappe N: …“).
- Neue Funktion = Etappe: Code + Tests (UI mit `fakeSupabase`, SQL mit PGlite) + `FAHRPLAN.md`/`docs/` aktualisieren.
- Datenbanklogik (Prüfung, Punkte, Rechte) gehört in SQL-Funktionen, nicht nur in den Client.

## Oberfläche
- Oberfläche komplett auf Deutsch.
- Schüleransicht: für Handys optimiert (Hochformat, große Tippflächen).
- Lehrkraft-Ansicht: für iPad im Querformat am Beamer, große Schrift, gut lesbar aus der Ferne.
- Kein Scrollen im Spiel: Beamer- und Handy-Ansichten sind genau eine Bildschirmhöhe; was nicht passt, verkleinert `<Einpassen>` (`src/einpassen.tsx`) gleichmäßig.
- Design: Dunkelgrün und Orange, einheitlich mit Startseite, Klassenfunk und Tafel (die Token heißen weiterhin `quizzo-navy` / `quizzo-yellow` im `@theme`-Block von `src/index.css`, Tailwind v4; Werte `#0f5c47` / `#ff8a14`).
- Routing per HashRouter (URLs wie `…/Quizzo/#/mitspielen`), damit GitHub Pages ohne Weiterleitungen funktioniert.
- Supabase-URL und publishable-Schlüssel stehen in `.env.production` (eingecheckt) bzw. `.env.local` (lokal); Vorlage: `.env.example`.

## Lehrkraft-Konten und Datenbank
- Nur eingeladene Lehrkräfte (Selbst-Registrierung in Supabase abgeschaltet), Anmeldung mit E-Mail und Passwort.
- Datenbank-Änderungen als nummerierte SQL-Dateien in `supabase/migrations/`; die Lehrkraft führt sie im SQL Editor aus (Anleitung: `supabase/EINRICHTUNG.md`).
- In Tests wird Supabase durch eine Attrappe ersetzt (`src/test/fakeSupabase.ts`), Tests sprechen nie mit dem echten Server.
- SQL-Migrationen werden mit PGlite gegen einen Supabase-Nachbau getestet (`src/test/sql/`), inkl. RLS und Rechten von `anon`/`authenticated`.
- Schüler haben keinen Tabellenzugriff; sie nutzen nur die Funktionen `spiel_beitreten`, `spiel_zustand_schueler`, `antwort_abgeben` (security definer, Spieler-Token). Punkte berechnet der Server.
- Live-Signale (`useSpielKanal`) sendet nur der Beamer, ohne Spieldaten; Handys fragen über `useNachfragen` selten nach, solange die Verbindung steht. Keine Signale von Handys einführen – jedes lässt alle Geräte neu laden.
- Spieldaten werden beim Beenden gelöscht; Spiele älter als 6 Stunden räumt `spiele_aufraeumen()` automatisch weg.
- Quizze werden nach Fach › Jahrgang › Thema geordnet wie die Lernangebote (Migration 025: `quizze.fach`, `stufen` text[], `thema` freier Text ≤ 60; Kennungen wie `lernangebote`; Logik in `src/lib/ordnung.ts`, gleiche Kopie in Klassenfunk). `zuletzt_benutzt` aus Migration 008; die alte Spalte `ordner` wird nur noch als Vorschlag beim Einordnen gezeigt.
- Fragen haben optional `schwierigkeit` (1 leicht, 2 mittel, 3 schwer; Migration 010); ohne Angabe = mittel. Das Klassen-Duell sortiert danach.
- Klassen-Duell (Jeopardy, `src/lib/duell.ts`, Route `/leiten/duell?q=…`): nur Beamer, keine Handys, nichts auf dem Server – der Spielstand (Teamnamen, Punkte) liegt nur im localStorage des Lehrkraft-Geräts. Optional Buzzer (`src/lib/buzzer.ts`, Seite `/buzzer?pin=`): ein Handy pro Team, nur Echtzeit-Nachrichten (Supabase Realtime broadcast), nichts in der Datenbank.
- Spielmodi: `spiele.modus` ('klassisch' | 'team' | 'challenge'), Teams 1–6 in `spieler.team`; Teamwertung (Durchschnitt) liefert `team_wertung()`, Klassen-Fortschritt der Challenge `klassen_fortschritt()` (beide nur intern; Challenge ohne Plätze, Migration 015).
- Aufgaben ohne Live-Spiel (`aufgaben.modus`: 'selbstlernen' | 'hausaufgabe' | 'pruefung', Migration 007): Fragen werden beim Erstellen kopiert; Schüler nutzen nur `aufgabe_oeffnen`, `aufgabe_beitreten`, `aufgabe_zustand`, `aufgabe_antworten`. Abgelaufenes löscht `aufgaben_aufraeumen()` (auch über `spiele_aufraeumen()`).
- Zeitlimit bei Hausaufgabe/Prüfung (`aufgaben.mit_zeit`, Zeit pro Frage im Fragen-Schnappschuss): Fragen sind verdeckt, bis `aufgabe_frage_oeffnen` sie öffnet (Startzeit in `aufgabe_gestartet`); zu spät = 0 Punkte (`aufgabe_antworten.zu_spaet`).
- Die Startseite kt-gymbruvi.github.io (eigenes Repository, Ordner `Kt-gymbruvi.github.io`) liest die Ordnung ihrer Lernangebote aus `lernangebote` (Migration 009): lesen darf jeder (ohne `besitzer_id`), ändern nur die Lehrkraft, der der Eintrag gehört und die in `lernangebote_verwaltung` steht (Migration 027).
- Medien liegen im Storage-Bucket `quizzo-medien` (öffentlich lesbar, Schreiben nur im Ordner `<auth.uid()>/`); Fragen verweisen darauf über `fragen.medium`. Medien nur am Beamer, nie in `spiel_zustand_schueler` – einzige Ausnahme: das Bild einer Hotspot-Frage (`inhalt.bild`, Teil der Frage). Unbenutzte Dateien löscht `raeumeMedienAuf()` (src/lib/medien.ts), auch Hotspot-Bilder zählen als benutzt.
- Fragetypen seit Migration 014: zusätzlich `kategorien`, `lueckentext` (Lücken als `[Lösung|Alternative]`), `hotspot` (Ziel in Prozent); Teilpunkte bei Kategorisieren/Lückentext.
- Offene Fragen (Migration 016): `inhalt.lang` (1000 statt 250 Zeichen) und `inhalt.von_hand` – dann bewertet die Lehrkraft in Hausaufgabe/Prüfung mit `aufgabe_bewerten` (0 / 0.5 / 1, auch Freitext), `aufgabe_antworten.von_hand` merkt es; im Live-Spiel keine Punkte. Hilfsfunktionen `vonHand`/`mitPunkten` in `src/lib/fragetypen.ts`.

## Fahrplan
- Geplante Fragetypen und Spielmodi stehen in `FAHRPLAN.md` (dort nach jeder Etappe den Stand aktualisieren).
- Fragen haben einen Typ (`typ`) und ein JSON-Feld `inhalt`; die Datenbank prüft es mit `frage_gueltig()`, Punkte berechnet `antwort_bewerten()` auf dem Server.

## Datenschutz
- Schüler brauchen kein Konto, nur PIN und Spitzname.
- Keine Klarnamen, keine E-Mail-Adressen von Schülern erfassen oder speichern.
- Spieldaten (Spitznamen, Antworten, Punkte) werden nach Spielende gelöscht.
- Ausnahmen für Aufgaben (von der Lehrkraft entschieden):
  - Selbstlernen: völlig anonym, gespeichert werden nur Zahlen pro Frage (Versuche, richtig).
  - Hausaufgabe: Spitzname, Antworten, Punkte; Frist höchstens 14 Tage, automatisch gelöscht 7 Tage nach der Frist.
  - Prüfung: Pseudonym-Codes (Zuordnung zu Namen nur auf Papier bei der Lehrkraft), Antworten, Punkte; automatisch gelöscht spätestens 30 Tage nach dem Erstellen. Keine Lösungen/Ergebnisse auf dem Schülerhandy.
  - Die Lehrkraft kann jede Aufgabe jederzeit vorher löschen; Medien werden in Aufgaben nicht gezeigt.
- Dauerhaft gespeichert werden nur die Quizze der Lehrkraft (und die anonymen Selbstlern-Zahlen, bis die Lehrkraft die Aufgabe löscht).
- Wiederholung: falsch beantwortete Fragen (Text, Antwortmöglichkeiten, Lösung – kein Spitzname) nur im localStorage des Schülergeräts, max. 50, höchstens 30 Tage; nie auf dem Server.

## Sicherheit
- Im Code steht nur der öffentliche Supabase-Schlüssel (publishable / anon).
- Niemals den secret- oder service_role-Schlüssel verwenden – weder im Code, noch in Workflows, noch in `.env`-Dateien.
- Alle Tabellen haben Row Level Security (RLS) aktiviert, mit expliziten Policies.

## Arbeitsweise
- Nach jeder Etappe: Tests ausführen (`npm test`, `npm run build` – enthält die TypeScript-Prüfung) und zusammenfassen, was getestet wurde und was nicht.
- Nichts veröffentlichen (Push auf `main`, Deployment, Supabase-Änderungen an Produktivdaten) und nichts löschen ohne ausdrückliche Zustimmung der Lehrkraft (Projektinhaber).
