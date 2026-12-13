-- Quizzo – Quizze nach Fach › Jahrgang › Thema ordnen (wie die Lernangebote der Startseite)
--
-- Jedes Quiz bekommt ein Fach (z. B. 'bio'), beliebig viele Jahrgänge (z. B. {'7','8'}) und ein
-- frei geschriebenes Thema (z. B. „Evolution“). Die Kennungen für Fach und Jahrgang sind dieselben
-- wie bei den Lernangeboten (Migration 009). Die bisherigen freien Ordner (Spalte `ordner`,
-- Migration 008) bleiben unverändert in der Datenbank, die App zeigt sie aber nicht mehr als Ordner.
-- Rechte und RLS gelten unverändert: Die Lehrkraft ändert nur eigene Quizze.
-- Ausführen im Supabase-Dashboard: SQL Editor → New query → Inhalt einfügen → Run.

alter table public.quizze
  add column fach text check (fach is null or fach ~ '^[a-z0-9-]{1,30}$'),
  add column stufen text[] not null default '{}'
    check (coalesce(array_length(stufen, 1), 0) <= 12
           and array_to_string(stufen, ',') ~ '^([a-z0-9-]{1,10}(,[a-z0-9-]{1,10})*)?$'),
  add column thema text check (thema is null or (char_length(thema) between 1 and 60 and thema = btrim(thema)));
