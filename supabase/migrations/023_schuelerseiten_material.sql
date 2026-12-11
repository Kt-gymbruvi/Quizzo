-- Plattform – Schülerseiten, Teil 6 (Lehrraum, Mitmachen): Material freigeben und Klassenfunk-Beitritt
-- Läuft NACH 022. Ändert keine bestehenden Daten.
--
--   Die Lehrkraft gibt während einer laufenden Freigabe Lernangebote der Startseite frei (alle oder nur eine
--   Gruppe). Die Schülergeräte lesen die Liste mit dem kleinen Stand (lr_mitmachen_stand, alle paar Sekunden)
--   und zeigen das Angebot als Blatt über ihrer Seite.
--   Gespeichert werden nur Ordnernamen öffentlicher Lernangebote (z. B. „blut“) und zufällige Gruppenkennungen
--   (z. B. „g2“) – keine Namen, keine Inhalte. Die Schülerseite baut die Adresse selbst (/lernen/<ordner>/).
--   Startet die Lehrkraft aus der Tafel einen Klassenfunk, steht dessen PIN (6 Ziffern, ohnehin am Beamer zu sehen)
--   an der Freigabe; die Schülergeräte zeigen „Zum Klassenfunk“ – ein QR-Code je Stunde.
--
-- Ausführen im Supabase-Dashboard: SQL Editor → New query → Inhalt einfügen → Run.

alter table public.lr_sitzungen add column if not exists material jsonb not null default '[]'::jsonb;
alter table public.lr_sitzungen add column if not exists klassenfunk text check (klassenfunk ~ '^\d{6}$');

-- Prüfung: höchstens 10 Einträge { ordner, gruppe? }, nichts sonst
create or replace function public.lr_material_gueltig(m jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  e jsonb;
  k text;
begin
  if m is null or jsonb_typeof(m) <> 'array' or jsonb_array_length(m) > 10 then return false; end if;
  for e in select * from jsonb_array_elements(m) loop
    if jsonb_typeof(e) <> 'object' then return false; end if;
    for k in select jsonb_object_keys(e) loop
      if k not in ('ordner', 'gruppe') then return false; end if;
    end loop;
    if jsonb_typeof(e->'ordner') is distinct from 'string' or (e->>'ordner') !~ '^[a-z0-9-]{1,60}$' then return false; end if;
    if e ? 'gruppe' and (jsonb_typeof(e->'gruppe') is distinct from 'string' or (e->>'gruppe') !~ '^[a-z0-9-]{1,20}$') then return false; end if;
  end loop;
  return true;
end;
$$;

-- Lehrkraft: Material der eigenen, noch laufenden Freigabe als Ganzes setzen
create or replace function public.lr_sitzung_material(p_code text, p_material jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ich uuid := auth.uid();
begin
  if ich is null then raise exception 'nicht angemeldet'; end if;
  if p_code !~ '^[A-Za-z0-9_-]{22}$' or not public.lr_material_gueltig(p_material) then raise exception 'QUIZZO: Ungültige Angabe.'; end if;
  update public.lr_sitzungen set material = p_material where code = p_code and lehrkraft = ich and loeschen_am > now();
  if not found then raise exception 'QUIZZO: Diese Freigabe gibt es nicht (mehr).'; end if;
end;
$$;

-- Lehrkraft: PIN des Klassenfunks an der eigenen, noch laufenden Freigabe setzen oder entfernen (null)
create or replace function public.lr_sitzung_klassenfunk(p_code text, p_pin text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ich uuid := auth.uid();
begin
  if ich is null then raise exception 'nicht angemeldet'; end if;
  if p_code !~ '^[A-Za-z0-9_-]{22}$' or (p_pin is not null and p_pin !~ '^\d{6}$') then raise exception 'QUIZZO: Ungültige Angabe.'; end if;
  update public.lr_sitzungen set klassenfunk = p_pin where code = p_code and lehrkraft = ich and loeschen_am > now();
  if not found then raise exception 'QUIZZO: Diese Freigabe gibt es nicht (mehr).'; end if;
end;
$$;

-- Stand für Schüler und Lehrkraft, jetzt mit Material und Klassenfunk (sonst wie in 022)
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
    'ende', s.ende, 'pause', s.pause, 'material', s.material, 'klassenfunk', s.klassenfunk,
    'plaetze', (select coalesce(jsonb_agg(jsonb_build_object('platz', a.platz, 'belegt', a.belegt) order by a.platz), '[]'::jsonb)
                from public.lr_abgaben a where a.code = p_code)
  );
end;
$$;

revoke all on function public.lr_material_gueltig(jsonb) from public, anon;
revoke all on function public.lr_sitzung_material(text, jsonb) from public, anon;
grant execute on function public.lr_sitzung_material(text, jsonb) to authenticated;
revoke all on function public.lr_sitzung_klassenfunk(text, text) from public, anon;
grant execute on function public.lr_sitzung_klassenfunk(text, text) to authenticated;
revoke all on function public.lr_mitmachen_stand(text) from public;
grant execute on function public.lr_mitmachen_stand(text) to anon, authenticated;
