// Ordnung der Quizze nach Fach › Jahrgang › Thema – wie die Lernangebote der Startseite
// (gleiche Kennungen für Fach und Jahrgang wie in `lernen/angebote.js`, Migration 009/025).
// Ein Quiz hat höchstens ein Fach, beliebig viele Jahrgänge und ein frei geschriebenes Thema.

export const FAECHER = [
  { id: 'bio', name: 'Biologie', symbol: '🌿' },
  { id: 'sport', name: 'Sport', symbol: '🏃' },
  { id: 'sonstige', name: 'Sonstige Fächer', symbol: '📘' },
] as const

export const STUFEN = [
  { id: '5', name: 'Klasse 5' },
  { id: '6', name: 'Klasse 6' },
  { id: '7', name: 'Klasse 7' },
  { id: '8', name: 'Klasse 8' },
  { id: '9', name: 'Klasse 9' },
  { id: '10', name: 'Klasse 10' },
  { id: '11', name: 'Klasse 11' },
  { id: 'sek2', name: 'Klasse 12/13' },
] as const

export const MAX_THEMA = 60

export type Ordnung = { fach: string | null; stufen: string[]; thema: string | null }
export const OHNE_ORDNUNG: Ordnung = { fach: null, stufen: [], thema: null }

/** Platzhalter in der Auswahl: Quizze ohne Fach / ohne Jahrgang / ohne Thema */
export const OHNE = '-'

/** Auswahl in der Seitenleiste: null = egal (alle), OHNE = ohne Angabe, sonst Kennung bzw. Thema */
export type Wahl = { fach: string | null; stufe: string | null; thema: string | null }
export const ALLE: Wahl = { fach: null, stufe: null, thema: null }

const vergleich = new Intl.Collator('de', { numeric: true, sensitivity: 'base' })

export const fachName = (id: string | null) => FAECHER.find((f) => f.id === id)?.name ?? (id ? id : 'Ohne Fach')
export const fachSymbol = (id: string | null) => FAECHER.find((f) => f.id === id)?.symbol ?? '📄'
export const stufeName = (id: string) => STUFEN.find((s) => s.id === id)?.name ?? `Klasse ${id}`
const stufeRang = (id: string) => {
  const i = STUFEN.findIndex((s) => s.id === id)
  return i < 0 ? STUFEN.length : i
}

/** Thema aufräumen: trimmen, doppelte Leerzeichen weg; leer = kein Thema */
export function themaBereinigt(thema: string | null | undefined): string | null {
  const t = (thema ?? '').trim().replace(/\s+/g, ' ')
  return t ? t : null
}

/** Prüft und bereinigt eine Ordnung (wirft bei ungültigen Angaben eine verständliche Meldung). */
export function pruefeOrdnung(o: Ordnung): Ordnung {
  const thema = themaBereinigt(o.thema)
  if (thema && thema.length > MAX_THEMA) throw new Error(`Das Thema ist zu lang: höchstens ${MAX_THEMA} Zeichen.`)
  if (o.fach && !/^[a-z0-9-]{1,30}$/.test(o.fach)) throw new Error('Unbekanntes Fach.')
  const stufen = [...new Set(o.stufen)].filter((s) => /^[a-z0-9-]{1,10}$/.test(s)).sort((a, b) => stufeRang(a) - stufeRang(b))
  return { fach: o.fach || null, stufen: stufen.slice(0, 12), thema }
}

/** Passt ein Eintrag zur Auswahl? Jahrgänge: ein Quiz für Klasse 7 und 8 steht in beiden. */
export function passt(o: Ordnung, w: Wahl): boolean {
  if (w.fach !== null && (w.fach === OHNE ? !!o.fach : o.fach !== w.fach)) return false
  if (w.stufe !== null && (w.stufe === OHNE ? o.stufen.length > 0 : !o.stufen.includes(w.stufe))) return false
  if (w.thema !== null && (w.thema === OHNE ? !!o.thema : !gleichesThema(o.thema, w.thema))) return false
  return true
}

const gleichesThema = (a: string | null, b: string) => !!a && vergleich.compare(a, b) === 0

/** Fächer, die vorkommen (in der festen Reihenfolge, unbekannte Kennungen hinten) */
export function faecherIn(liste: Ordnung[]): string[] {
  const da = new Set(liste.map((o) => o.fach).filter((f): f is string => !!f))
  const bekannt = FAECHER.map((f) => f.id as string).filter((f) => da.has(f))
  return [...bekannt, ...[...da].filter((f) => !bekannt.includes(f)).sort()]
}

/** Jahrgänge, die vorkommen, in Schulreihenfolge */
export function stufenIn(liste: Ordnung[]): string[] {
  return [...new Set(liste.flatMap((o) => o.stufen))].sort((a, b) => stufeRang(a) - stufeRang(b) || vergleich.compare(a, b))
}

/** Themen, die vorkommen (Groß/Klein egal), alphabetisch */
export function themenIn(liste: Ordnung[]): string[] {
  const themen: string[] = []
  for (const o of liste) if (o.thema && !themen.some((t) => gleichesThema(o.thema, t))) themen.push(o.thema)
  return themen.sort(vergleich.compare)
}

/** Teile der Auswahl zum Anzeigen (Brotkrumen): „Biologie › Klasse 7 › Evolution“ */
export function wahlTeile(w: Wahl): { text: string; wahl: Wahl }[] {
  const teile: { text: string; wahl: Wahl }[] = []
  if (w.fach !== null) teile.push({ text: w.fach === OHNE ? 'Ohne Fach' : fachName(w.fach), wahl: { fach: w.fach, stufe: null, thema: null } })
  if (w.stufe !== null) teile.push({ text: w.stufe === OHNE ? 'Ohne Jahrgang' : stufeName(w.stufe), wahl: { ...w, thema: null } })
  if (w.thema !== null) teile.push({ text: w.thema === OHNE ? 'Ohne Thema' : w.thema, wahl: w })
  return teile
}

/** Kurzform zum Anzeigen an einem Quiz: „Biologie · Klasse 7, 8 · Evolution“ (leer = nicht eingeordnet) */
export function ordnungKurz(o: Ordnung): string {
  const teile: string[] = []
  if (o.fach) teile.push(fachName(o.fach))
  if (o.stufen.length) teile.push('Klasse ' + o.stufen.map((s) => stufeName(s).replace(/^Klasse /, '')).join(', '))
  if (o.thema) teile.push(o.thema)
  return teile.join(' · ')
}

/** Ordnung für ein neues Quiz aus der aktuellen Auswahl (z. B. Import im geöffneten Thema) */
export function ordnungAusWahl(w: Wahl): Ordnung {
  return {
    fach: w.fach && w.fach !== OHNE ? w.fach : null,
    stufen: w.stufe && w.stufe !== OHNE ? [w.stufe] : [],
    thema: w.thema && w.thema !== OHNE ? w.thema : null,
  }
}

export const istLeer = (o: Ordnung) => !o.fach && !o.stufen.length && !o.thema

/** Auswahl als Suchparameter (für „+ Neues Quiz“ im geöffneten Ordner) und zurück */
export function ordnungAlsParameter(o: Ordnung): string {
  const p = new URLSearchParams()
  if (o.fach) p.set('fach', o.fach)
  if (o.stufen.length) p.set('stufen', o.stufen.join(','))
  if (o.thema) p.set('thema', o.thema)
  const s = p.toString()
  return s ? '?' + s : ''
}
export function ordnungAusParameter(p: URLSearchParams): Ordnung {
  return pruefeOrdnungSanft({ fach: p.get('fach'), stufen: (p.get('stufen') ?? '').split(',').filter(Boolean), thema: p.get('thema') })
}
function pruefeOrdnungSanft(o: Ordnung): Ordnung {
  try {
    return pruefeOrdnung(o)
  } catch {
    return OHNE_ORDNUNG
  }
}
