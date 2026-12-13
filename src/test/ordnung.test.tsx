import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App.tsx'
import { OHNE, ordnungAusOrdner, ordnungAusParameter, ordnungAlsParameter, ordnungKurz, passt, pruefeOrdnung, stufenIn, themenIn } from '../lib/ordnung.ts'
import { abfrage, eingeloggteSession, fakeSupabase, setzeFakeZurueck } from './fakeSupabase.ts'

describe('Ordnung Fach › Jahrgang › Thema', () => {
  const evo = { fach: 'bio', stufen: ['10', '7'], thema: 'Evolution' }
  it('bereinigt und prüft', () => {
    expect(pruefeOrdnung({ fach: 'bio', stufen: ['sek2', '7', '7'], thema: '  Zell   atmung ' })).toEqual({ fach: 'bio', stufen: ['7', 'sek2'], thema: 'Zell atmung' })
    expect(pruefeOrdnung({ fach: '', stufen: [], thema: '  ' })).toEqual({ fach: null, stufen: [], thema: null })
    expect(() => pruefeOrdnung({ fach: 'bio', stufen: [], thema: 'x'.repeat(61) })).toThrow(/zu lang/)
    expect(() => pruefeOrdnung({ fach: 'Bio!', stufen: [], thema: null })).toThrow(/Fach/)
  })
  it('filtert nach Fach, Jahrgang und Thema (auch „ohne“)', () => {
    expect(passt(evo, { fach: 'bio', stufe: '7', thema: 'evolution' })).toBe(true) // Groß/Klein egal
    expect(passt(evo, { fach: 'bio', stufe: '10', thema: null })).toBe(true) // mehrere Jahrgänge
    expect(passt(evo, { fach: 'bio', stufe: '8', thema: null })).toBe(false)
    expect(passt(evo, { fach: 'sport', stufe: null, thema: null })).toBe(false)
    expect(passt({ fach: null, stufen: [], thema: null }, { fach: OHNE, stufe: OHNE, thema: OHNE })).toBe(true)
    expect(passt(evo, { fach: 'bio', stufe: OHNE, thema: null })).toBe(false)
  })
  it('listet Jahrgänge in Schulreihenfolge und Themen ohne Doppelte', () => {
    const liste = [evo, { fach: 'bio', stufen: ['sek2', '5'], thema: 'evolution' }, { fach: 'bio', stufen: [], thema: 'Ökologie' }]
    expect(stufenIn(liste)).toEqual(['5', '7', '10', 'sek2'])
    expect(themenIn(liste)).toEqual(['Evolution', 'Ökologie'])
    expect(ordnungKurz(evo)).toBe('Biologie · Klasse 10, 7 · Evolution')
  })
  it('überträgt die Ordnung als Adressparameter', () => {
    const o = pruefeOrdnung(evo)
    expect(ordnungAusParameter(new URLSearchParams(ordnungAlsParameter(o).slice(1)))).toEqual(o)
    expect(ordnungAlsParameter({ fach: null, stufen: [], thema: null })).toBe('')
  })
})

function renderApp(pfad: string) {
  return render(
    <MemoryRouter initialEntries={[pfad]}>
      <App />
    </MemoryRouter>,
  )
}

describe('Meine Quizze: Ordner nach Fach › Jahrgang › Thema', () => {
  const quiz = (id: string, titel: string, fach: string | null, stufen: string[], thema: string | null, ordner: string | null = null) => ({
    id,
    titel,
    geaendert_am: `2026-11-0${9 - Number(id.slice(1))}T10:00:00Z`,
    ordner,
    zuletzt_benutzt: null,
    fach,
    stufen,
    thema,
    fragen: [{ count: 3 }],
  })
  const liste = [
    quiz('q1', 'Darwin', 'bio', ['10'], 'Evolution'),
    quiz('q2', 'Stammbäume', 'bio', ['10', 'sek2'], 'Evolution'),
    quiz('q3', 'Nahrungsketten', 'bio', ['7'], 'Ökologie'),
    quiz('q4', 'Zelle allgemein', 'bio', ['10'], null),
    quiz('q5', 'Volleyball-Regeln', 'sport', [], null),
    quiz('q6', 'Ankommen', null, [], null, 'Oberstufe/Kennenlernen'),
  ]
  let ketten: { tabelle: string; kette: ReturnType<typeof abfrage> }[]
  beforeEach(() => {
    setzeFakeZurueck(eingeloggteSession())
    localStorage.clear()
    fakeSupabase.rpc.mockResolvedValue({ data: [], error: null })
    ketten = []
    fakeSupabase.from.mockImplementation((tabelle: string) => {
      const kette = abfrage({ data: liste, error: null })
      ketten.push({ tabelle, kette })
      return kette
    })
  })
  const titel = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
  const updates = () => ketten.filter((k) => k.kette.update.mock.calls.length).map((k) => [k.kette.eq.mock.calls.at(-1)?.[1], k.kette.update.mock.calls[0][0]])

  it('zeigt Fächer, klappt Jahrgänge und Themen auf und filtert', async () => {
    renderApp('/leiten')
    const baum = await screen.findByRole('navigation', { name: 'Ordner' })
    expect(within(baum).getByRole('button', { name: /Alle Quizze\s*6/ })).toBeInTheDocument()
    expect(within(baum).getByRole('button', { name: /Biologie\s*4/ })).toBeInTheDocument()
    expect(within(baum).getByRole('button', { name: /Sport\s*1/ })).toBeInTheDocument()
    expect(within(baum).getByRole('button', { name: /Ohne Fach\s*1/ })).toBeInTheDocument()
    expect(within(baum).queryByRole('button', { name: /Klasse 10/ })).not.toBeInTheDocument()

    await userEvent.click(within(baum).getByRole('button', { name: /Biologie/ }))
    expect(titel()).toEqual(['Darwin', 'Stammbäume', 'Nahrungsketten', 'Zelle allgemein'])
    // Jahrgänge als Kacheln und im Baum; ein Quiz für 10 und 12/13 zählt in beiden
    const kacheln = screen.getByRole('list', { name: 'Unterordner' })
    expect(within(kacheln).getAllByRole('button').map((b) => b.textContent)).toEqual(['📁Klasse 71 Quiz', '📁Klasse 103 Quizze', '📁Klasse 12/131 Quiz'])
    await userEvent.click(within(kacheln).getByRole('button', { name: /Klasse 10/ }))

    expect(screen.getByRole('heading', { level: 2, name: 'Klasse 10' })).toBeInTheDocument()
    expect(within(screen.getByRole('navigation', { name: 'Ordnerpfad' })).getByRole('button', { name: 'Biologie' })).toBeInTheDocument()
    expect(within(baum).getByRole('button', { name: /Evolution\s*2/ })).toBeInTheDocument()
    expect(within(baum).getByRole('button', { name: /Ohne Thema\s*1/ })).toBeInTheDocument()

    await userEvent.click(within(baum).getByRole('button', { name: /Evolution/ }))
    expect(titel()).toEqual(['Darwin', 'Stammbäume'])
    expect(JSON.parse(localStorage.getItem('quizzo-quizliste')!).wahl).toEqual({ fach: 'bio', stufe: '10', thema: 'Evolution' })

    // Brotkrumen zurück zum Fach
    await userEvent.click(within(screen.getByRole('navigation', { name: 'Ordnerpfad' })).getByRole('button', { name: 'Biologie' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Biologie' })).toBeInTheDocument()
    // Neues Quiz im geöffneten Ordner bekommt das Fach mit
    expect(screen.getByRole('link', { name: '+ Neues Quiz' })).toHaveAttribute('href', '/leiten/quiz/neu?fach=bio')
  })

  it('ordnet ein Quiz über das ⋯-Menü ein (früherer Ordner als Thema-Vorschlag)', async () => {
    renderApp('/leiten')
    await userEvent.click(await screen.findByRole('button', { name: 'Weitere Aktionen für Ankommen' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Ankommen einordnen' }))
    const dialog = screen.getByRole('dialog', { name: 'Einordnen' })
    await userEvent.click(within(dialog).getByRole('button', { name: '🌿 Biologie' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Klasse 12/13' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Klasse 11' }))
    await userEvent.click(within(dialog).getByRole('button', { name: '„Kennenlernen“ als Thema übernehmen' }))
    expect(within(dialog).getByLabelText('Thema')).toHaveValue('Kennenlernen')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }))
    expect(updates()).toEqual([['q6', { fach: 'bio', stufen: ['11', 'sek2'], thema: 'Kennenlernen' }]])
    expect(await screen.findByText('„Ankommen“ liegt jetzt in „Biologie · Klasse 11, 12/13 · Kennenlernen“.')).toBeInTheDocument()
  })

  it('Einordnen ohne Migration 025 meldet, was zu tun ist', async () => {
    fakeSupabase.from.mockImplementation(() => {
      const k = abfrage({ data: liste, error: null })
      k.update.mockImplementation(() => abfrage({ data: null, error: { message: "Could not find the 'fach' column of 'quizze'" } }))
      return k
    })
    renderApp('/leiten')
    await userEvent.click(await screen.findByRole('button', { name: 'Weitere Aktionen für Darwin' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Darwin einordnen' }))
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Einordnen' })).getByRole('button', { name: 'Speichern' }))
    expect(await screen.findByText(/Migration 025/)).toBeInTheDocument()
  })

  it('lädt auch, solange die Datenbank Fach/Jahrgang/Thema noch nicht kennt', async () => {
    let versuch = 0
    fakeSupabase.from.mockImplementation(() =>
      ++versuch === 1
        ? abfrage({ data: null, error: { message: 'column quizze.fach does not exist' } })
        : abfrage({ data: [{ id: 'q1', titel: 'Darwin', geaendert_am: '2026-11-06T10:00:00Z', ordner: 'Bio', zuletzt_benutzt: null, fragen: [{ count: 3 }] }], error: null }),
    )
    renderApp('/leiten')
    expect(await screen.findByRole('heading', { name: 'Darwin' })).toBeInTheDocument()
    expect(screen.getByText(/nach Fach, Jahrgang und Thema/)).toBeInTheDocument()
  })
})

describe('Alte Ordner übersetzen', () => {
  it.each([
    ['Oberstufe/Evolution/Selektion', { fach: 'bio', stufen: ['11', 'sek2'], thema: 'Selektion' }],
    ['Bio 9', { fach: 'bio', stufen: ['9'], thema: null }],
    ['Biologie/Klasse 10/Genetik', { fach: 'bio', stufen: ['10'], thema: 'Genetik' }],
    ['Bio 12/13 Neurobiologie', { fach: 'bio', stufen: ['sek2'], thema: 'Neurobiologie' }],
    ['Q1 Bio - Zellatmung', { fach: 'bio', stufen: ['sek2'], thema: 'Zellatmung' }],
    ['E-Phase Bio', { fach: 'bio', stufen: ['11'], thema: null }],
    ['Sport Klasse 7 Ausdauer', { fach: 'sport', stufen: ['7'], thema: 'Ausdauer' }],
    ['Volleyball', { fach: 'sport', stufen: [], thema: 'Volleyball' }],
    ['Mathe 7b', { fach: 'sonstige', stufen: ['7'], thema: 'Mathe' }],
    ['Jg. 8 Ernährung', { fach: null, stufen: ['8'], thema: 'Ernährung' }],
    ['Kapitel 3 Quiz', { fach: null, stufen: [], thema: 'Kapitel 3 Quiz' }], // 3 ist kein Jahrgang
    ['Biomembran', { fach: 'bio', stufen: [], thema: 'Biomembran' }], // „Bio…“ als Wortanfang, kein Fachname
  ])('%s', (pfad, erwartet) => {
    expect(ordnungAusOrdner(pfad)).toEqual(erwartet)
  })
  it('ohne Ordner nichts', () => expect(ordnungAusOrdner(null)).toEqual({ fach: null, stufen: [], thema: null }))
})

describe('Meine Quizze: alte Ordner übernehmen', () => {
  it('zeigt Vorschläge, lässt abwählen und ordnet nur die gewählten ein', async () => {
    setzeFakeZurueck(eingeloggteSession())
    localStorage.clear()
    fakeSupabase.rpc.mockResolvedValue({ data: [], error: null })
    const q = (id: string, titel: string, ordner: string | null, fach: string | null = null) => ({
      id, titel, geaendert_am: '2026-11-05T10:00:00Z', ordner, zuletzt_benutzt: null, fach, stufen: [], thema: null, fragen: [{ count: 3 }],
    })
    const ketten: ReturnType<typeof abfrage>[] = []
    fakeSupabase.from.mockImplementation(() => {
      const k = abfrage({ data: [q('q1', 'Darwin', 'Oberstufe/Evolution'), q('q2', 'Brüche', 'Mathe 7b'), q('q3', 'Schon da', 'Bio 9', 'bio'), q('q4', 'Ohne', null)], error: null })
      ketten.push(k)
      return k
    })
    renderApp('/leiten')
    expect(await screen.findByText(/2 Quizze liegen noch in alten Ordnern/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Alte Ordner übernehmen …' }))
    const dialog = screen.getByRole('dialog', { name: 'Alte Ordner übernehmen' })
    expect(within(dialog).getByText('Biologie · Klasse 11, 12/13 · Evolution', { exact: false })).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Brüche übernehmen' }))
    await userEvent.click(within(dialog).getByRole('button', { name: '1 Quiz einordnen' }))
    const updates = ketten.filter((k) => k.update.mock.calls.length)
    expect(updates.map((k) => [k.eq.mock.calls.at(-1)?.[1], k.update.mock.calls[0][0]])).toEqual([['q1', { fach: 'bio', stufen: ['11', 'sek2'], thema: 'Evolution' }]])
    expect(await screen.findByText('1 Quiz wurde nach den alten Ordnern eingeordnet.')).toBeInTheDocument()
  })
})

describe('Neues Quiz im geöffneten Ordner', () => {
  it('ordnet das neue Quiz nach dem ersten Speichern ein', async () => {
    setzeFakeZurueck(eingeloggteSession())
    const ketten: ReturnType<typeof abfrage>[] = []
    fakeSupabase.from.mockImplementation(() => {
      const k = abfrage({ data: [], error: null })
      ketten.push(k)
      return k
    })
    renderApp('/leiten/quiz/neu?fach=bio&stufen=7&thema=Evolution')
    await userEvent.type(await screen.findByLabelText('Titel des Quiz'), 'Darwin')
    await userEvent.type(screen.getByLabelText('Fragetext 1'), 'Wer schrieb „Über die Entstehung der Arten“?')
    await userEvent.type(screen.getByLabelText('Frage 1 Antwort A'), 'Darwin')
    await userEvent.type(screen.getByLabelText('Frage 1 Antwort B'), 'Lamarck')
    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await screen.findByText(/Gespeichert/)
    const update = ketten.find((k) => k.update.mock.calls.length)!
    expect(update.update).toHaveBeenCalledWith({ fach: 'bio', stufen: ['7'], thema: 'Evolution' })
    expect(update.eq).toHaveBeenCalledWith('id', 'neue-id')
  })
})
