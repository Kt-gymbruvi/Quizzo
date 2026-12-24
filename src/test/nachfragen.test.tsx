import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App.tsx'
import type { LehrkraftZustand, SchuelerZustand } from '../lib/spiel.ts'
import { eingeloggteSession, fakeSupabase, setzeFakeZurueck } from './fakeSupabase.ts'

// Wie oft Handys und Beamer den Server fragen – und dass kein Handy hängen bleibt, wenn ein Signal verloren geht.

type Nachricht = { type: string; event: string; payload: Record<string, unknown> }
type Kanal = { signal: (payload?: object) => void; status: (s: string) => void; gesendet: Nachricht[]; entfernt: boolean }
let kanaele: Kanal[] = []
const kanal = () => kanaele[kanaele.length - 1]
const attrappe = fakeSupabase as unknown as Record<string, unknown>

beforeEach(() => {
  vi.useFakeTimers()
  kanaele = []
  attrappe.channel = () => {
    let hoeren: (m: { payload: object }) => void = () => {}
    let melden: (s: string) => void = () => {}
    const k: Kanal = { signal: (payload = {}) => hoeren({ payload }), status: (s) => melden(s), gesendet: [], entfernt: false }
    const objekt = {
      k,
      on: (_a: string, _f: object, fn: typeof hoeren) => ((hoeren = fn), objekt),
      subscribe: (fn: typeof melden) => ((melden = fn), objekt),
      send: (m: Nachricht) => k.gesendet.push(m),
    }
    kanaele.push(k)
    return objekt
  }
  attrappe.removeChannel = (o: { k: Kanal }) => (o.k.entfernt = true)
})
afterEach(() => {
  cleanup() // vor dem Entfernen der Attrappe: die Seite meldet ihren Kanal ab
  vi.useRealTimers()
  delete attrappe.channel
  delete attrappe.removeChannel
})

const basis: SchuelerZustand = {
  status: 'frage', frage_nr: 0, anzahl_fragen: 3, spitzname: 'Fuchs', punkte: 0, platz: 1, anzahl_spieler: 2, modus: 'klassisch', team: null, teams: null,
  frage: { typ: 'auswahl', text: 'Frage eins?', zeitlimit: 60, punkte: 1, ansicht: { antworten: ['A', 'B'], mehrfach: false } },
  restzeit_ms: 60_000, meine_antwort: null, loesung: null,
}
const zweite: SchuelerZustand = { ...basis, frage_nr: 1, frage: { ...basis.frage!, text: 'Frage zwei?' } }
const lobby: SchuelerZustand = { ...basis, status: 'lobby', frage_nr: -1, frage: null, restzeit_ms: null }

let server: unknown
const warte = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
const tu = (fn: () => void) => act(async () => { fn(); await vi.advanceTimersByTimeAsync(0) })
const abrufe = (name = 'spiel_zustand_schueler') => fakeSupabase.rpc.mock.calls.filter(([n]) => n === name).length

async function handy(zustand: SchuelerZustand) {
  server = zustand
  localStorage.setItem('quizzo-teilnahme', JSON.stringify({ spiel_id: 's1', spieler_id: 'p1', token: 't1', spitzname: 'Fuchs', pin: '123456', gemerkt: Date.now() }))
  fakeSupabase.rpc.mockImplementation(async (name: string) => ({ data: name === 'spiel_zustand_schueler' ? server : { ok: true }, error: null }))
  render(<MemoryRouter initialEntries={['/mitspielen']}><App /></MemoryRouter>)
  await warte(0)
}
async function verbundenesHandy(zustand: SchuelerZustand) {
  await handy(zustand)
  await tu(() => kanal().status('SUBSCRIBED'))
  fakeSupabase.rpc.mockClear()
}

describe('Handy: Nachfragen', () => {
  it('fragt mit Live-Verbindung nur alle 12 bis 15 Sekunden', async () => {
    await verbundenesHandy(lobby)
    await warte(11_900)
    expect(abrufe()).toBe(0)
    await warte(48_100)
    expect(abrufe()).toBeGreaterThanOrEqual(4)
    expect(abrufe()).toBeLessThanOrEqual(5)
  })

  it('fragt ohne Live-Verbindung weiter alle 2 Sekunden', async () => {
    await handy(lobby)
    fakeSupabase.rpc.mockClear()
    await warte(10_000)
    expect(abrufe()).toBe(5)
  })

  it('bricht die Verbindung ab, fragt es wieder oft; steht sie wieder, holt es sofort Verpasstes', async () => {
    await verbundenesHandy(basis)
    await tu(() => kanal().status('CHANNEL_ERROR'))
    server = zweite
    await warte(2000)
    expect(screen.getByText('Frage zwei?')).toBeInTheDocument()
    server = basis
    await tu(() => kanal().status('SUBSCRIBED'))
    expect(screen.getByText('Frage eins?')).toBeInTheDocument()
  })

  it('öffnet einen neuen Kanal, wenn der alte geschlossen wurde', async () => {
    await verbundenesHandy(lobby)
    const alt = kanal()
    await tu(() => alt.status('CLOSED'))
    await warte(2000)
    expect(kanaele).toHaveLength(2)
    expect(alt.entfernt).toBe(true)
  })

  it('lädt beim Signal sofort, bei der Wiederholung nur, wenn es den Stand noch nicht hat', async () => {
    await verbundenesHandy(basis)
    server = zweite
    await tu(() => kanal().signal({ stand: '1:frage:1', wiederholung: false }))
    expect(screen.getByText('Frage zwei?')).toBeInTheDocument()
    expect(abrufe()).toBe(1)
    await tu(() => kanal().signal({ stand: '1:frage:1', wiederholung: true }))
    expect(abrufe()).toBe(1)
  })

  it('erstes Signal verpasst: die Wiederholung holt die neue Frage', async () => {
    await verbundenesHandy(basis)
    server = zweite
    await tu(() => kanal().signal({ stand: '1:frage:1', wiederholung: true }))
    expect(screen.getByText('Frage zwei?')).toBeInTheDocument()
  })

  it('beide Signale verpasst: spätestens nach 15 Sekunden ist die neue Frage da', async () => {
    await verbundenesHandy(basis)
    server = zweite
    await warte(15_000)
    expect(screen.getByText('Frage zwei?')).toBeInTheDocument()
  })

  it('Zeit abgelaufen und keine Auflösung: fragt wieder alle 2 Sekunden', async () => {
    await verbundenesHandy({ ...basis, restzeit_ms: 3000 })
    server = { ...basis, restzeit_ms: 0 }
    await warte(3300)
    expect(screen.getByText('Zeit abgelaufen')).toBeInTheDocument()
    server = { ...basis, status: 'auswertung', restzeit_ms: null, loesung: [0], meine_antwort: null }
    await warte(2100)
    expect(screen.queryByText('Zeit abgelaufen')).not.toBeInTheDocument()
  })

  it('Bildschirm wieder an oder WLAN zurück: fragt sofort; bei dunklem Bildschirm gar nicht', async () => {
    await verbundenesHandy(lobby)
    const sicht = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    await warte(40_000)
    expect(abrufe()).toBe(0)
    sicht.mockReturnValue('visible')
    await tu(() => fireEvent(document, new Event('visibilitychange')))
    expect(abrufe()).toBe(1)
    await tu(() => fireEvent(window, new Event('online')))
    expect(abrufe()).toBe(2)
    sicht.mockRestore()
  })

  it('schlägt ein Abruf fehl, versucht es das Handy nach 2 Sekunden erneut', async () => {
    await verbundenesHandy(basis)
    const gut = fakeSupabase.rpc.getMockImplementation()!
    fakeSupabase.rpc.mockImplementation(async () => ({ data: null, error: { message: 'Failed to fetch' } }))
    await tu(() => kanal().signal({ stand: '1:frage:1', wiederholung: false }))
    server = zweite
    fakeSupabase.rpc.mockImplementation(gut)
    await warte(2000)
    expect(screen.getByText('Frage zwei?')).toBeInTheDocument()
  })

  it('eine verspätete alte Antwort des Servers überschreibt den neuen Stand nicht', async () => {
    await verbundenesHandy(basis)
    let alt: (v: unknown) => void = () => {}
    fakeSupabase.rpc.mockImplementationOnce(() => new Promise((ok) => (alt = ok)))
    await tu(() => kanal().signal())
    server = zweite
    await tu(() => kanal().signal())
    await tu(() => alt({ data: basis, error: null }))
    expect(screen.getByText('Frage zwei?')).toBeInTheDocument()
  })

  it('eine Antwort sendet kein Signal an die anderen Geräte', async () => {
    await verbundenesHandy(basis)
    await tu(() => fireEvent.click(screen.getByRole('button', { name: /A$/ })))
    expect(abrufe('antwort_abgeben')).toBe(1)
    expect(abrufe()).toBe(1) // nur das eigene Nachladen
    expect(kanal().gesendet).toHaveLength(0)
  })
})

describe('Beamer: Signale', () => {
  it('sendet beim Fragenwechsel sofort und wiederholt es nach 2 Sekunden mit dem neuen Stand', async () => {
    setzeFakeZurueck(eingeloggteSession())
    const z = (t: Partial<LehrkraftZustand>): LehrkraftZustand => ({
      id: 's1', pin: '123456', modus: 'klassisch', anzahl_teams: null, teams: null, status: 'lobby', frage_nr: -1, anzahl_fragen: 2, quiz_titel: 'Test',
      frage: null, restzeit_ms: null, spieler: [{ id: 'p1', spitzname: 'Fuchs', punkte: 0 }], antworten: [], beantwortet: 0, ...t,
    })
    server = z({})
    fakeSupabase.rpc.mockImplementation(async (name: string) => {
      if (name === 'spiel_steuern') server = z({ status: 'ende', frage_nr: 1 })
      return { data: name === 'spiel_zustand_lehrkraft' ? server : null, error: null }
    })
    render(<MemoryRouter initialEntries={['/leiten/spiel/s1']}><App /></MemoryRouter>)
    await warte(0)
    await warte(100)
    await tu(() => fireEvent.click(screen.getByRole('button', { name: /start/i })))
    expect(kanal().gesendet.map((m) => m.payload)).toEqual([{ stand: '1:ende:1', wiederholung: false }])
    await warte(10_000)
    expect(kanal().gesendet.map((m) => m.payload)).toEqual([{ stand: '1:ende:1', wiederholung: false }, { stand: '1:ende:1', wiederholung: true }])
  })
})
