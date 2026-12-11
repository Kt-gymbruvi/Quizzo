-- Plattform – Schülerseiten, Teil 4 (Lehrraum, SPEC „Seiten an Gruppen verteilen“): mehr Bilder je Freigabe
-- Läuft NACH 019 und ändert nur die Funktion lr_vorlagebild_speichern; Tabellen und Daten bleiben, wie sie sind.
--
--   Verteilt die Lehrkraft einzelne Seiten einer Tafel an Gruppen (z. B. ein PDF mit 20 Seiten), gehen alle Bilder
--   und PDF-Seiten dieser Seiten verschlüsselt mit. Statt höchstens 12 Bildern sind es jetzt höchstens 30 je Freigabe,
--   zusammen höchstens 60 Mio. Zeichen (statt 20 Mio.). Je Bild bleibt es bei höchstens 2,5 Mio. Zeichen.
--   Alles andere wie in 019: nur angemeldet, nur eigene, noch nicht gelöschte Freigaben, nur verschlüsselt.
--
-- Ausführen im Supabase-Dashboard: SQL Editor → New query → Inhalt einfügen → Run.

create or replace function public.lr_vorlagebild_speichern(p_code text, p_bild text, p_iv text, p_daten text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ich uuid := auth.uid();
  anzahl integer;
  summe bigint;
begin
  if ich is null then raise exception 'nicht angemeldet'; end if;
  if p_code !~ '^[A-Za-z0-9_-]{22}$' or p_bild !~ '^[0-9a-f]{8,64}$' then raise exception 'QUIZZO: Ungültige Angabe.'; end if;
  if char_length(p_iv) not between 12 and 32 or char_length(p_daten) > 2500000 then raise exception 'QUIZZO: Das Bild ist zu groß.'; end if;
  perform 1 from public.lr_sitzungen where code = p_code and lehrkraft = ich and loeschen_am > now() for update;
  if not found then raise exception 'QUIZZO: Diese Freigabe gibt es nicht (mehr).'; end if;
  if exists (select 1 from public.lr_vorlagebilder where code = p_code and bild = p_bild) then return; end if;
  select count(*), coalesce(sum(char_length(daten)), 0) into anzahl, summe from public.lr_vorlagebilder where code = p_code;
  if anzahl >= 30 then raise exception 'QUIZZO: Das Aufgabenblatt hat zu viele Bilder.'; end if;
  if summe + char_length(p_daten) > 60000000 then raise exception 'QUIZZO: Die Bilder des Aufgabenblatts sind zusammen zu groß.'; end if;
  insert into public.lr_vorlagebilder (code, bild, iv, daten) values (p_code, p_bild, p_iv, p_daten);
end;
$$;

revoke all on function public.lr_vorlagebild_speichern(text, text, text, text) from public;
revoke execute on function public.lr_vorlagebild_speichern(text, text, text, text) from anon;
grant execute on function public.lr_vorlagebild_speichern(text, text, text, text) to authenticated;
