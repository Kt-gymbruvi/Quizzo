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

// ---------------------------------------------------------------------------
// Alte freie Ordner (Migration 008, z. B. „Oberstufe/Evolution“) in Fach/Jahrgang/Thema übersetzen
// ---------------------------------------------------------------------------

const FACH_WOERTER: { fach: string; muster: RegExp; entfernen: boolean }[] = [
  { fach: 'bio', muster: /(^|[^\p{L}])(bio|biologie)(?![\p{L}])/iu, entfernen: true },
  { fach: 'sport', muster: /(^|[^\p{L}])sport(?![\p{L}])/iu, entfernen: true },
  // andere Fächer: Fach „Sonstige“, der Name bleibt als Thema erhalten
  {
    fach: 'sonstige',
    muster:
      /(^|[^\p{L}])(mathe|mathematik|deutsch|englisch|english|französisch|franzoesisch|latein|spanisch|chemie|physik|erdkunde|geographie|geografie|geschichte|politik|religion|werte und normen|musik|kunst|informatik|wirtschaft|naturwissenschaften|nawi|berufsorientierung)(?![\p{L}])/iu,
    entfernen: false,
  },
]

// Ohne Fachnamen: typische Themen verraten das Fach (Wortanfänge, Groß/Klein egal)
const THEMEN_HINWEISE: { fach: string; muster: RegExp }[] = [
  {
    fach: 'bio',
    muster:
      /(^|[^\p{L}])(evolution|selektion|ökolog|oekolog|ökosystem|genetik|vererbung|dna|mitose|meiose|zell|fotosynth|photosynth|neuro|nerv|immun|enzym|stoffwechsel|verdauung|atmung|herz|blut|hormon|sinnes|auge|pflanze|tiere|säugetier|wirbeltier|bakterie|virus|viren|mikroskop|biomembran|protein)/iu,
  },
  {
    fach: 'sport',
    muster: /(^|[^\p{L}])(volleyball|fußball|fussball|basketball|handball|badminton|tischtennis|turnen|leichtathletik|schwimmen|ausdauer|aufwärmen|fitness|bewegungs)/iu,
  },
]

/** Jahrgangs-Angaben in einem Ordnernamen: Klasse 7, Jg. 8, 7b, 12/13, Oberstufe, Sek II, E-Phase, Q1/Q2, Abitur */
const STUFEN_MUSTER: { muster: RegExp; stufen: (m: RegExpMatchArray) => string[] }[] = [
  { muster: /(^|[^\p{L}])(oberstufe|sek(undarstufe)?\.?\s*(ii|2))(?![\p{L}\d])/giu, stufen: () => ['11', 'sek2'] },
  { muster: /(^|[^\p{L}])(e-?phase|einführungsphase)(?![\p{L}])/giu, stufen: () => ['11'] },
  { muster: /(^|[^\p{L}])(q\s?[12]|qualifikationsphase|abitur|abi)(?![\p{L}\d])/giu, stufen: () => ['sek2'] },
  { muster: /(^|[^\p{L}])(klasse|kl\.?|jahrgang|jg\.?|jgst\.?)\s*(\d{1,2})[a-f]?(?![\p{L}\d])/giu, stufen: (m) => [m[3]] },
  { muster: /(^|[^\p{L}\d])(\d{1,2})[a-f]?(?![\p{L}\d])/giu, stufen: (m) => [m[2]] },
]

function stufeAusZahl(z: string): string | null {
  const n = Number(z)
  if (n >= 5 && n <= 11) return String(n)
  if (n === 12 || n === 13) return 'sek2'
  return null
}

/**
 * Vorschlag für die Ordnung eines Quizzes aus seinem alten Ordnerpfad.
 * Fach aus Fachnamen (Bio, Sport, sonst „Sonstige“), Jahrgänge aus Klassenangaben,
 * Thema = der tiefste Ordnerteil, der nach Abzug von Fach und Jahrgang übrig bleibt.
 */
export function ordnungAusOrdner(pfad: string | null): Ordnung {
  if (!pfad) return OHNE_ORDNUNG
  const teile = pfad.split('/').map((t) => t.trim()).filter(Boolean)
  const fach = FACH_WOERTER.find((f) => f.muster.test(pfad))?.fach ?? THEMEN_HINWEISE.find((f) => f.muster.test(pfad))?.fach ?? null
  const stufen: string[] = []
  const reste = teile.map((teil) => {
    let rest = teil
    for (const f of FACH_WOERTER) if (f.entfernen) rest = rest.replace(new RegExp(f.muster.source, 'giu'), '$1')
    for (const s of STUFEN_MUSTER) {
      rest = rest.replace(s.muster, (...args) => {
        const m = args.slice(0, -2) as unknown as RegExpMatchArray
        for (const z of s.stufen(m)) {
          const st = /^\d+$/.test(z) ? stufeAusZahl(z) : z
          if (st) stufen.push(st)
          else return args[0] // Zahl ist kein Jahrgang (z. B. „Kapitel 3“): stehen lassen
        }
        return m[1] ?? ''
      })
    }
    return rest.replace(/[\s,;:·/().+&-]+/g, ' ').trim()
  })
  const thema = [...reste].reverse().find((r) => r.length > 0) ?? null
  return pruefeOrdnungSanft({ fach, stufen, thema: thema ? thema.slice(0, MAX_THEMA).trim() : null })
}
