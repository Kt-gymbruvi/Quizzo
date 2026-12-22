# Supabase einrichten (Etappe 2: Lehrkraft-Login und Quizze)

Alle Schritte finden im Supabase-Dashboard deines Projekts statt. Den secret-Schlüssel brauchst du dafür nicht.

## 1. Tabellen anlegen
1. Links **SQL Editor** → **New query**.
2. Den kompletten Inhalt von [`migrations/001_quizze.sql`](migrations/001_quizze.sql) einfügen.
3. **Run** klicken. Erwartet: „Success. No rows returned“.

Danach gibt es unter **Table Editor** die Tabellen `quizze` und `fragen`, beide mit dem Hinweis „RLS enabled“.

## 2. Selbst-Registrierung abschalten
**Authentication → Sign In / Providers** (bzw. „Providers“):
- **Allow new users to sign up**: **aus**.
- Der Anbieter **Email** bleibt **an**.

Damit können nur noch Konten angelegt werden, die du im Dashboard erstellst oder einlädst.

## 3. Adressen eintragen
**Authentication → URL Configuration**:
- **Site URL**: `https://kt-gymbruvi.github.io/Quizzo/` (mit Schrägstrich am Ende)
- **Redirect URLs** → Add URL: `http://localhost:5173/Quizzo/`

## 4. E-Mail-Vorlagen anpassen
Die App nutzt Links, die direkt auf die Seite „Passwort festlegen“ führen.
**Authentication → Emails** (bzw. „Email Templates“):

**Invite user** – den Link im Text ersetzen durch:
```html
<p><a href="{{ .SiteURL }}#/passwort?token_hash={{ .TokenHash }}&type=invite">Einladung annehmen und Passwort festlegen</a></p>
```

**Reset password** – den Link ersetzen durch:
```html
<p><a href="{{ .SiteURL }}#/passwort?token_hash={{ .TokenHash }}&type=recovery">Neues Passwort festlegen</a></p>
```

## 5. Dein eigenes Lehrkraft-Konto anlegen
**Authentication → Users → Add user → Create new user**:
- E-Mail-Adresse und ein Passwort (mindestens 8 Zeichen) eintragen.
- **Auto Confirm User** anhaken.

Dann kannst du dich sofort unter „Quiz leiten“ anmelden. Eine E-Mail wird dafür nicht verschickt.

## 6. Live-Spiel (Etappe 3)
Wie in Schritt 1: Inhalt von [`migrations/002_spiel.sql`](migrations/002_spiel.sql) im **SQL Editor** ausführen.
Danach gibt es die Tabellen `spiele`, `spieler` und `antworten` (alle mit RLS).

Echtzeit: Die App nutzt Supabase Realtime (Broadcast), um Handys sofort über den nächsten Schritt zu informieren.
Falls das in den Realtime-Einstellungen gesperrt ist, funktioniert das Spiel trotzdem – die Geräte fragen
zusätzlich alle 1,5–2 Sekunden nach.

## 7. Fragetypen (Etappe 4)
Inhalt von [`migrations/003_fragetypen.sql`](migrations/003_fragetypen.sql) im **SQL Editor** ausführen.
Bestehende Fragen werden automatisch zu Multiple-Choice-Fragen umgewandelt; laufende Spiele werden beendet.
Wichtig: Erst danach die neue App-Version veröffentlichen (die alte App passt nicht zum neuen Format und umgekehrt).

## 8. Medien (Etappe 5)
Inhalt von [`migrations/004_medien.sql`](migrations/004_medien.sql) im **SQL Editor** ausführen.
Das legt unter **Storage** den Speicher `quizzo-medien` an (öffentlich lesbar über die Dateiadresse, höchstens 50 MB pro Datei,
nur Bild-, Ton- und Videoformate). Hochladen und Löschen darf jede Lehrkraft nur in ihrem eigenen Ordner.
Diesmal ist die Reihenfolge egal: Die alte App-Version funktioniert auch mit der neuen Datenbank weiter.
Im kostenlosen Supabase-Tarif steht 1 GB Speicher zur Verfügung; Bilder werden beim Hochladen automatisch verkleinert.

## 9. Spielmodi (Etappe 6)
Inhalt von [`migrations/005_spielmodi.sql`](migrations/005_spielmodi.sql) im **SQL Editor** ausführen.
Danach kann beim Spielstart „Klassisch“ oder „Team“ gewählt werden. Die alte App-Version funktioniert weiter
(sie startet einfach klassische Spiele).

## 10. Turnier (Etappe 7)
Inhalt von [`migrations/006_turnier.sql`](migrations/006_turnier.sql) im **SQL Editor** ausführen.
Danach erscheint im Endstand der Knopf „Turnier: Runde 2 mit anderem Quiz“. Die alte App-Version funktioniert weiter.
(Die Wiederholung für Schüler braucht keine Datenbank-Änderung – sie läuft nur auf dem Handy.)

## 11. Aufgaben: Selbstlernen, Hausaufgabe, Prüfung (Etappe 8)
Inhalt von [`migrations/007_aufgaben.sql`](migrations/007_aufgaben.sql) im **SQL Editor** ausführen.
Danach gibt es bei jedem Quiz den Knopf „📝 Als Aufgabe verteilen“. Die alte App-Version funktioniert weiter.
Abgelaufene Aufgaben (Hausaufgabe: 7 Tage nach der Frist, Prüfung: 30 Tage nach dem Erstellen) werden gelöscht,
sobald irgendjemand Quizzo benutzt (Spiel starten, beitreten, Aufgaben öffnen). Wer das zusätzlich zeitgesteuert möchte,
kann unter **Integrations → Cron** einen nächtlichen Job mit `select public.spiele_aufraeumen();` anlegen (optional).

## 12. Ordner und Zeitlimit (Etappe 9)
Inhalt von [`migrations/008_ordner_zeitlimit.sql`](migrations/008_ordner_zeitlimit.sql) im **SQL Editor** ausführen –
**bevor** die neue App-Version veröffentlicht wird. Die alte App-Version funktioniert danach weiter.
Neu: Quizze lassen sich in Ordner legen; Hausaufgaben und Prüfungen können ein Zeitlimit pro Frage haben
(die Zeit läuft auf dem Server, Neuladen setzt sie nicht zurück).

## 13. Lernangebote auf der Webseite ordnen (Etappe 10)
Inhalt von [`migrations/009_lernangebote.sql`](migrations/009_lernangebote.sql) im **SQL Editor** ausführen.
Danach kann die Lehrkraft auf `kt-gymbruvi.github.io/lernen/#bearbeiten` die Lernangebote umsortieren, umbenennen
und verstecken. Besucher können nur lesen. Ohne diese Tabelle zeigt die Seite einfach den Stand aus `angebote.js`.

## 14. Schwierigkeit pro Frage (Etappe 12)
Inhalt von [`migrations/010_schwierigkeit.sql`](migrations/010_schwierigkeit.sql) im **SQL Editor** ausführen.
Danach lässt sich im Frageneditor pro Frage „leicht / mittel / schwer“ wählen; das Klassen-Duell legt leichte
Fragen auf die niedrigen und schwere auf die hohen Felder. Die alte App-Version funktioniert weiter.

## 15. Verschlüsselte Tresore für Notenbuch und Tafel-Klassen (14.11.2026, ausgeführt)
Inhalt von [`migrations/011_tresore.sql`](migrations/011_tresore.sql) im **SQL Editor** ausführen.
Legt die Tabelle `lr_tresore` an: je Lehrkraft ein Tresor für das Notenbuch (`notenbuch`), die Namensliste für die
Tafel (`namen`) und die Klassen der Lehrraum-App (`klassen`). Der Server sieht nur verschlüsselte Daten; jede
Lehrkraft liest und schreibt nur ihre eigenen Zeilen. Quizzo selbst benutzt die Tabelle nicht.

## 16. Fragen und Antworten mischen (Etappe 14)
Inhalt von [`migrations/013_mischen.sql`](migrations/013_mischen.sql) im **SQL Editor** ausführen –
**bevor** die neue App-Version veröffentlicht wird. Die alte App-Version funktioniert danach weiter.
Neu: Beim Verteilen als Hausaufgabe oder Prüfung lässt sich „Fragen und Antworten mischen“ wählen.

## 17. Neue Fragetypen: Kategorisieren, Lückentext, Bild-Hotspot (Etappe 15)
Inhalt von [`migrations/014_neue_fragetypen.sql`](migrations/014_neue_fragetypen.sql) im **SQL Editor** ausführen –
**bevor** die neue App-Version veröffentlicht wird (sonst lehnt die Datenbank Quizze mit den neuen Fragetypen ab).
Die alte App-Version funktioniert danach weiter.

## 18. Klassen-Challenge (Etappe 17)
Inhalt von [`migrations/015_klassen_challenge.sql`](migrations/015_klassen_challenge.sql) im **SQL Editor** ausführen –
**bevor** die neue App-Version veröffentlicht wird (sonst lehnt die Datenbank den neuen Spielmodus ab).
Die alte App-Version funktioniert danach weiter.

## 19. Offene Antworten von Hand bewerten (Etappe 18)
Inhalt von [`migrations/016_von_hand_bewerten.sql`](migrations/016_von_hand_bewerten.sql) im **SQL Editor** ausführen –
**bevor** die neue App-Version veröffentlicht wird (sonst klappt das Bewerten nicht und lange Antworten werden abgelehnt).
Die alte App-Version funktioniert danach weiter.

## 20. Bild-Hotspot mit mehreren Bereichen
Inhalt von [`migrations/020_hotspot_mehrere_bereiche.sql`](migrations/020_hotspot_mehrere_bereiche.sql) im **SQL Editor** ausführen –
**bevor** die neue App-Version veröffentlicht wird (sonst zählt nur der erste Bereich). Bestehende Fragen bleiben unverändert.

## 21. Lehrraum: mehr Bilder je Freigabe (Seiten an Gruppen verteilen)
Inhalt von [`migrations/021_schuelerseiten_mehr_vorlagebilder.sql`](migrations/021_schuelerseiten_mehr_vorlagebilder.sql) im **SQL Editor** ausführen –
**bevor** die Lehrraum-Version mit „Seiten verteilen“ und 30 Bildern veröffentlicht wird (sonst lehnt der Server ab dem 13. Bild ab).
Ändert nur eine Funktion; Quizzo, Klassenfunk und die alte Lehrraum-Version funktionieren danach weiter.

## 22. Quizze nach Fach, Jahrgang und Thema ordnen (Etappe 21)
Inhalt von [`migrations/025_ordnung_fach_jahrgang_thema.sql`](migrations/025_ordnung_fach_jahrgang_thema.sql) im **SQL Editor** ausführen –
**bevor** die neue App-Version veröffentlicht wird (sonst lässt sich nichts einordnen; die Liste lädt trotzdem).
Fügt nur drei Spalten hinzu; bestehende Quizze und die alten Ordnernamen bleiben erhalten.
Für Klassenfunk gehört dazu `kf_003_ordnung.sql` aus dem Klassenfunk-Repo.

## 23. Startseite: Liste der Lernangebote absichern (22.12.2026, ausgeführt)
**Bevor** Kolleginnen und Kollegen Konten bekommen. Quizzo, Klassenfunk, Tafel und Startseite brauchen dafür keine neue Version.
Beim Ausführen war die Liste in der Datenbank noch leer (es galt `angebote.js` der Startseite). Deshalb war Schritt 2 nötig.
1. Inhalt von [`migrations/027_lernangebote_verwaltung.sql`](migrations/027_lernangebote_verwaltung.sql) im **SQL Editor** ausführen.
2. Das eigene Konto eintragen (Adresse zwischen den Hochkommas ersetzen):
   ```sql
   insert into public.lernangebote_verwaltung (nutzer_id)
     select id from auth.users where email = lower('DEINE-ADRESSE') on conflict do nothing;
   ```
3. Prüfen, wer die Liste ändern darf – es sollte genau eine Zeile mit deiner Adresse erscheinen:
   ```sql
   select u.email from public.lernangebote_verwaltung v join auth.users u on u.id = v.nutzer_id;
   ```
Zurücknehmen: `drop table public.lernangebote_verwaltung cascade;` – danach gelten wieder die Regeln aus 009.

## Weitere Lehrkräfte
- **Am einfachsten:** wie in Schritt 5 ein Konto mit Startpasswort anlegen. Die Lehrkraft ändert es nach der ersten Anmeldung über „Passwort ändern“.
- **Per E-Mail-Einladung** (Users → Add user → Send invitation): Der eingebaute E-Mail-Versand von Supabase schickt nur an Mitglieder deines Supabase-Teams und nur wenige Mails pro Stunde. Für Einladungen an Kolleginnen und Kollegen muss vorher ein eigener SMTP-Server eingetragen werden (Authentication → Emails → SMTP Settings). Das gilt genauso für „Passwort vergessen?“.
