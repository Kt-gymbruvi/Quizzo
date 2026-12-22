-- Startseite – Die Liste der Lernangebote darf nur ändern, wer sie verwaltet
--
-- Bisher (Migration 009) durfte jedes angemeldete Konto Einträge für noch nicht eingetragene Ordner anlegen.
-- Die Einträge gelten aber für alle Besucher der Startseite (Titel, Text, Fach, sichtbar oder nicht). Bevor
-- Kolleginnen und Kollegen eigene Konten bekommen, wird das auf ausdrücklich eingetragene Konten beschränkt.
--
-- Eingetragen wird automatisch das Konto, dem die vorhandenen Einträge gehören. Gehören sie mehreren Konten,
-- bricht die Migration ab und ändert nichts. Gibt es noch keine Einträge, bleibt die Verwaltung leer – dann
-- kann niemand die Liste ändern, bis ein Konto von Hand eingetragen ist (EINRICHTUNG.md, Schritt 23).
-- Vorhandene Einträge und das Lesen bleiben unverändert.
-- Ausführen im Supabase-Dashboard: SQL Editor → New query → Inhalt einfügen → Run.

begin;

create table public.lernangebote_verwaltung (
  nutzer_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.lernangebote_verwaltung enable row level security;

-- Über die Webseite kann niemand jemanden eintragen (auch sich selbst nicht) – nur im SQL Editor.
-- Jedes Konto sieht höchstens die eigene Zeile; das brauchen die Regeln unten.
revoke all on public.lernangebote_verwaltung from anon, authenticated;
grant select on public.lernangebote_verwaltung to authenticated;
create policy "Konto sieht eigene Verwaltung" on public.lernangebote_verwaltung
  for select to authenticated using (nutzer_id = (select auth.uid()));

do $$
begin
  if (select count(distinct besitzer_id) from public.lernangebote) > 1 then
    raise exception 'Die Lernangebote gehören mehreren Konten. Es wurde nichts geändert – bitte zuerst klären, wer die Liste verwaltet.';
  end if;
end $$;
insert into public.lernangebote_verwaltung (nutzer_id)
  select distinct besitzer_id from public.lernangebote;

-- „restrictive“ gilt zusätzlich zu den Regeln aus 009 (nur eigene Einträge)
create policy "Nur Verwaltung legt an" on public.lernangebote
  as restrictive for insert to authenticated
  with check (exists (select 1 from public.lernangebote_verwaltung v where v.nutzer_id = (select auth.uid())));
create policy "Nur Verwaltung ändert" on public.lernangebote
  as restrictive for update to authenticated
  using (exists (select 1 from public.lernangebote_verwaltung v where v.nutzer_id = (select auth.uid())))
  with check (exists (select 1 from public.lernangebote_verwaltung v where v.nutzer_id = (select auth.uid())));
create policy "Nur Verwaltung löscht" on public.lernangebote
  as restrictive for delete to authenticated
  using (exists (select 1 from public.lernangebote_verwaltung v where v.nutzer_id = (select auth.uid())));

commit;
