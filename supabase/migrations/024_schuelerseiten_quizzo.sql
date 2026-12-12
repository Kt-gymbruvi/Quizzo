-- Plattform – Schülerseiten, Teil 7 (Lehrraum, Mitmachen): Quizzo-Beitritt
-- Läuft NACH 023. Ändert keine bestehenden Daten.
--
--   Startet die Lehrkraft aus der Tafel ein Quiz, während in der Klasse Mitmachen läuft, steht dessen Spiel-PIN
--   (6 Ziffern, ohnehin am Beamer zu sehen) an der Freigabe. Die Schülergeräte lesen sie mit dem kleinen Stand
--   (lr_mitmachen_stand) und zeigen „Zum Quizzo“ – ohne neuen QR-Code. Wie der Klassenfunk in 023.
--
-- Ausführen im Supabase-Dashboard: SQL Editor → New query → Inhalt einfügen → Run.

alter table public.lr_sitzungen add column if not exists quizzo text check (quizzo ~ '^\d{6}$');

-- Lehrkraft: Spiel-PIN an der eigenen, noch laufenden Freigabe setzen oder entfernen (null)
create or replace function public.lr_sitzung_quizzo(p_code text, p_pin text)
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
  update public.lr_sitzungen set quizzo = p_pin where code = p_code and lehrkraft = ich and loeschen_am > now();
  if not found then raise exception 'QUIZZO: Diese Freigabe gibt es nicht (mehr).'; end if;
end;
$$;

-- Stand für Schüler und Lehrkraft, jetzt auch mit Quizzo (sonst wie in 023)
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
    'plaetze', (select coalesce(jsonb_agg(jsonb_build_object('platz', a.platz, 'belegt', a.belegt) order by a.platz), '[]'::jsonb)
                from public.lr_abgaben a where a.code = p_code)
  );
end;
$$;

revoke all on function public.lr_sitzung_quizzo(text, text) from public, anon;
grant execute on function public.lr_sitzung_quizzo(text, text) to authenticated;
revoke all on function public.lr_mitmachen_stand(text) from public;
grant execute on function public.lr_mitmachen_stand(text) to anon, authenticated;
