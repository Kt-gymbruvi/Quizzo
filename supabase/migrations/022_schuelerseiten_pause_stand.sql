-- Plattform – Schülerseiten, Teil 5 (Lehrraum, Mitmachen): „Alle Augen nach vorn“ und Stand der Freigabe
-- Läuft NACH 017 (bis 021). Ändert keine bestehenden Daten.
--
--   1. Spalte `pause` an lr_sitzungen: Die Lehrkraft schaltet sie ein, dann zeigen alle Schülergeräte „Alle Augen
--      nach vorn“ und das Schreiben ruht, bis sie wieder ausgeschaltet ist. Gesperrt wird nur die Anzeige; was
--      schon geschrieben ist, wird weiter gespeichert.
--   2. Funktion lr_mitmachen_stand: kleiner Abruf für die Schülergeräte (alle paar Sekunden) – Ende, Pause und
--      welche Plätze belegt sind. Ohne die verschlüsselte Namensliste, damit der Abruf klein bleibt. So merken
--      die Schüler auch „10 Minuten mehr“ und freigegebene Namen.
--   Nichts davon enthält Namen oder Inhalte; der Server sieht weiter nur Platzkennungen.
--
-- Ausführen im Supabase-Dashboard: SQL Editor → New query → Inhalt einfügen → Run.

alter table public.lr_sitzungen add column if not exists pause boolean not null default false;

-- Lehrkraft: Pause nur der eigenen, noch laufenden Freigabe ein- oder ausschalten
create or replace function public.lr_sitzung_pause(p_code text, p_pause boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ich uuid := auth.uid();
begin
  if ich is null then raise exception 'nicht angemeldet'; end if;
  if p_code !~ '^[A-Za-z0-9_-]{22}$' or p_pause is null then raise exception 'QUIZZO: Ungültige Angabe.'; end if;
  update public.lr_sitzungen set pause = p_pause where code = p_code and lehrkraft = ich and loeschen_am > now();
  if not found then raise exception 'QUIZZO: Diese Freigabe gibt es nicht (mehr).'; end if;
end;
$$;

-- Schüler und Lehrkraft: Ende, Pause, belegte Plätze (keine Namen, keine Inhalte)
create or replace function public.lr_mitmachen_stand(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.lr_sitzungen%rowtype;
begin
  if p_code !~ '^[A-Za-z0-9_-]{22}$' then raise exception 'QUIZZO: Diese Freigabe gibt es nicht (mehr).'; end if;
  select * into s from public.lr_sitzungen where code = p_code and loeschen_am > now();
  if not found then raise exception 'QUIZZO: Diese Freigabe gibt es nicht (mehr).'; end if;
  return jsonb_build_object(
    'ende', s.ende, 'pause', s.pause,
    'plaetze', (select coalesce(jsonb_agg(jsonb_build_object('platz', a.platz, 'belegt', a.belegt) order by a.platz), '[]'::jsonb)
                from public.lr_abgaben a where a.code = p_code)
  );
end;
$$;

revoke all on function public.lr_sitzung_pause(text, boolean) from public, anon;
grant execute on function public.lr_sitzung_pause(text, boolean) to authenticated;
revoke all on function public.lr_mitmachen_stand(text) from public;
grant execute on function public.lr_mitmachen_stand(text) to anon, authenticated;
