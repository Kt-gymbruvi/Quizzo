-- Plattform – Schülerseiten, Teil 8 (Lehrraum, Mitmachen): Zettel sammeln, dann abstimmen – in einem Durchgang
-- Läuft NACH 024 (und 025). Ändert keine bestehenden Daten.
--
--   1. Spalte `runde` an lr_sitzungen (Start 0).
--   2. Funktion lr_sitzung_daten: Die Lehrkraft ersetzt die verschlüsselten Einstellungen ihrer eigenen, noch
--      laufenden Freigabe (z. B. von „Zettel sammeln“ zu „Abstimmen“) und zählt `runde` hoch. QR-Code, Plätze und
--      Namen bleiben; der Server sieht weiter nur Verschlüsseltes.
--   3. lr_mitmachen_stand liefert `runde` mit: Ist sie gestiegen, laden die Schülergeräte die Einstellungen neu.
--
-- Ausführen im Supabase-Dashboard: SQL Editor → New query → Inhalt einfügen → Run.

alter table public.lr_sitzungen add column if not exists runde integer not null default 0;

-- Lehrkraft: verschlüsselte Einstellungen der eigenen, laufenden Freigabe ersetzen (Prüfung wie beim Anlegen, 017)
create or replace function public.lr_sitzung_daten(p_code text, p_iv text, p_daten text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  ich uuid := auth.uid();
  neu integer;
begin
  if ich is null then raise exception 'nicht angemeldet'; end if;
  if p_code !~ '^[A-Za-z0-9_-]{22}$' or p_iv is null or char_length(p_iv) not between 12 and 32
     or p_daten is null or char_length(p_daten) > 4000000 then
    raise exception 'QUIZZO: Ungültige Angabe.';
  end if;
  update public.lr_sitzungen set iv = p_iv, daten = p_daten, runde = runde + 1
    where code = p_code and lehrkraft = ich and ende > now() and loeschen_am > now()
    returning runde into neu;
  if not found then raise exception 'QUIZZO: Diese Freigabe gibt es nicht (mehr).'; end if;
  return neu;
end;
$$;

-- Stand für Schüler und Lehrkraft, jetzt auch mit der Runde (sonst wie in 024)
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
    'ende', s.ende, 'pause', s.pause, 'material', s.material, 'klassenfunk', s.klassenfunk, 'quizzo', s.quizzo,
    'runde', s.runde,
    'plaetze', (select coalesce(jsonb_agg(jsonb_build_object('platz', a.platz, 'belegt', a.belegt) order by a.platz), '[]'::jsonb)
                from public.lr_abgaben a where a.code = p_code)
  );
end;
$$;

revoke all on function public.lr_sitzung_daten(text, text, text) from public, anon;
grant execute on function public.lr_sitzung_daten(text, text, text) to authenticated;
revoke all on function public.lr_mitmachen_stand(text) from public;
grant execute on function public.lr_mitmachen_stand(text) to anon, authenticated;
