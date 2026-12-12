import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App.tsx'
import { abfrage, eingeloggteSession, fakeSupabase, setzeFakeZurueck } from './fakeSupabase.ts'

function renderApp(pfad: string) {
  return render(
    <MemoryRouter initialEntries={[pfad]}>
      <App />
    </MemoryRouter>,
  )
}

describe('Anmeldung', () => {
  it('zeigt nicht angemeldeten Besuchern das Anmeldeformular', async () => {
    renderApp('/leiten')
    expect(await screen.findByRole('heading', { name: 'Anmelden für Lehrkräfte' })).toBeInTheDocument()
    expect(screen.queryByText(/registrieren/i)).not.toBeInTheDocument()
  })

  it('schützt auch den Quiz-Editor', async () => {
    renderApp('/leiten/quiz/neu')
    expect(await screen.findByRole('heading', { name: 'Anmelden für Lehrkräfte' })).toBeInTheDocument()
  })

  it('meldet mit E-Mail und Passwort an', async () => {
    renderApp('/leiten')
    await userEvent.type(await screen.findByLabelText('E-Mail-Adresse'), ' lehrer@schule.test ')
    await userEvent.type(screen.getByLabelText('Passwort'), 'geheim123')
    await userEvent.click(screen.getByRole('button', { name: 'Anmelden' }))
    expect(fakeSupabase.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'lehrer@schule.test', password: 'geheim123' })
  })

  it('zeigt bei falschem Passwort eine deutsche Fehlermeldung', async () => {
    fakeSupabase.auth.signInWithPassword.mockResolvedValue({ data: {}, error: { message: 'Invalid login credentials' } })
    renderApp('/leiten')
    await userEvent.type(await screen.findByLabelText('E-Mail-Adresse'), 'a@b.de')
    await userEvent.type(screen.getByLabelText('Passwort'), 'falsch')
    await userEvent.click(screen.getByRole('button', { name: 'Anmelden' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('E-Mail-Adresse oder Passwort ist falsch.')
  })
})

describe('Passwort festlegen', () => {
  it('löst einen Einladungslink ein', async () => {
    renderApp('/passwort?token_hash=abc&type=invite')
    await screen.findByText('Einen Moment …')
    expect(fakeSupabase.auth.verifyOtp).toHaveBeenCalledWith({ token_hash: 'abc', type: 'invite' })
  })

  it('prüft Länge und Wiederholung des neuen Passworts', async () => {
    setzeFakeZurueck(eingeloggteSession())
    renderApp('/passwort')
    await userEvent.type(await screen.findByLabelText('Neues Passwort'), 'kurz')
    await userEvent.type(screen.getByLabelText('Passwort wiederholen'), 'kurz')
    await userEvent.click(screen.getByRole('button', { name: 'Passwort speichern' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('mindestens 8 Zeichen')
    expect(fakeSupabase.auth.updateUser).not.toHaveBeenCalled()
  })
})

describe('Quizze verwalten (angemeldet)', () => {
  beforeEach(() => setzeFakeZurueck(eingeloggteSession()))

  it('zeigt die eigenen Quizze mit Anzahl der Fragen', async () => {
    fakeSupabase.from.mockImplementation(() =>
      abfrage({ data: [{ id: 'q1', titel: 'Bruchrechnung', geaendert_am: '2026-11-06T10:00:00Z', fragen: [{ count: 3 }] }], error: null }),
    )
    renderApp('/leiten')
    expect(await screen.findByRole('heading', { name: 'Bruchrechnung' })).toBeInTheDocument()
    expect(screen.getByText(/3 Fragen/)).toBeInTheDocument()
  })

  it('zeigt einen Hinweis, wenn es noch keine Quizze gibt', async () => {
    renderApp('/leiten')
    expect(await screen.findByText('Noch keine Quizze')).toBeInTheDocument()
  })

  it('speichert kein unvollständiges Quiz', async () => {
    renderApp('/leiten/quiz/neu')
    await userEvent.click(await screen.findByRole('button', { name: 'Speichern' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Bitte gib dem Quiz einen Titel.')
    expect(fakeSupabase.rpc).not.toHaveBeenCalled()
  })

  it('speichert die Schwierigkeit einer Frage mit', async () => {
    renderApp('/leiten/quiz/neu')
    await userEvent.type(await screen.findByLabelText('Titel des Quiz'), 'Schwer')
    await userEvent.type(screen.getByLabelText('Fragetext 1'), 'Hauptstadt von Frankreich?')
    await userEvent.type(screen.getByLabelText('Frage 1 Antwort A'), 'Paris')
    await userEvent.type(screen.getByLabelText('Frage 1 Antwort B'), 'Lyon')
    await userEvent.selectOptions(screen.getByLabelText('Schwierigkeit Frage 1'), 'schwer')
    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('quiz_speichern', expect.objectContaining({ p_fragen: [expect.objectContaining({ schwierigkeit: 3 })] }))
  })

  it('speichert ein neues Quiz mit bereinigten Antworten', async () => {
    renderApp('/leiten/quiz/neu')
    await userEvent.type(await screen.findByLabelText('Titel des Quiz'), 'Hauptstädte')
    await userEvent.type(screen.getByLabelText('Fragetext 1'), 'Hauptstadt von Frankreich?')
    await userEvent.type(screen.getByLabelText('Frage 1 Antwort A'), 'Lyon')
    await userEvent.type(screen.getByLabelText('Frage 1 Antwort C'), 'Paris')
    await userEvent.click(screen.getByRole('button', { name: 'Frage 1: Antwort A ist richtig' })) // A abwählen
    await userEvent.click(screen.getByRole('button', { name: 'Frage 1: Antwort C ist richtig' }))
    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('quiz_speichern', {
      p_id: null,
      p_titel: 'Hauptstädte',
      p_fragen: [{ typ: 'auswahl', text: 'Hauptstadt von Frankreich?', zeitlimit: 20, punkte: 1, inhalt: { antworten: ['Lyon', 'Paris'], richtig: [1] } }],
    })
  })

  it('legt Fragen verschiedener Typen an und speichert sie im richtigen Format', async () => {
    renderApp('/leiten/quiz/neu')
    await userEvent.type(await screen.findByLabelText('Titel des Quiz'), 'Gemischt')
    // Frage 1 auf Richtig/Falsch umstellen
    await userEvent.selectOptions(screen.getByLabelText('Fragetyp 1'), 'wahrfalsch')
    await userEvent.type(screen.getByLabelText('Fragetext 1'), 'Wale sind Fische.')
    await userEvent.click(screen.getByRole('button', { name: 'Frage 1: Aussage ist falsch' }))
    // Frage 2: Freitext mit zwei Schreibweisen
    await userEvent.click(screen.getByRole('button', { name: /\+ ⌨ Freitext/ }))
    await userEvent.type(screen.getByLabelText('Fragetext 2'), 'Hauptstadt von Deutschland?')
    await userEvent.type(screen.getByLabelText('Frage 2 Lösung 1'), 'Berlin')
    await userEvent.click(screen.getByRole('button', { name: '+ weitere Schreibweise' }))
    await userEvent.type(screen.getByLabelText('Frage 2 Lösung 2'), 'BER')
    // Frage 3: Folie
    await userEvent.click(screen.getByRole('button', { name: /\+ ▭ Präsentationsfolie/ }))
    await userEvent.type(screen.getByLabelText('Fragetext 3'), 'Pause')
    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('quiz_speichern', {
      p_id: null,
      p_titel: 'Gemischt',
      p_fragen: [
        { typ: 'wahrfalsch', text: 'Wale sind Fische.', zeitlimit: 10, punkte: 1, inhalt: { richtig: false } },
        { typ: 'freitext', text: 'Hauptstadt von Deutschland?', zeitlimit: 30, punkte: 1, inhalt: { loesungen: ['Berlin', 'BER'] } },
        { typ: 'folie', text: 'Pause', zeitlimit: 20, punkte: 0, inhalt: { text: '' } },
      ],
    })
  })
})

describe('Rückweg zur Lehrraum-Tafel in der Übersicht', () => {
  it('zeigt „‹ Tafel“ in der Quiz-Übersicht, wenn die Lehrkraft aus der Tafel kam – auch nach einem Wechsel in Quizzo', async () => {
    window.sessionStorage.clear()
    setzeFakeZurueck(eingeloggteSession())
    const { unmount } = renderApp('/leiten?tafel=abc12345')
    expect(await screen.findByRole('button', { name: 'Zurück zur Tafel' })).toBeInTheDocument()
    unmount()
    // gleicher Tab, Adresse ohne Zusatz (z. B. nach „Spiel beenden“ eines anders gestarteten Spiels): gemerkt
    renderApp('/leiten')
    expect(await screen.findByRole('button', { name: 'Zurück zur Tafel' })).toBeInTheDocument()
  })

  it('ohne Tafel kein Knopf; der Knopf schließt den Tab bzw. öffnet die Tafel', async () => {
    window.sessionStorage.clear()
    setzeFakeZurueck(eingeloggteSession())
    const { unmount } = renderApp('/leiten')
    expect(await screen.findByRole('link', { name: 'Zur Startseite Lehrraum' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Zurück zur Tafel' })).toBeNull()
    unmount()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const schliessen = vi.spyOn(window, 'close').mockImplementation(() => undefined)
    const gehe = vi.fn()
    const alt = window.location
    Object.defineProperty(window, 'location', { configurable: true, value: { ...alt, assign: gehe } })
    try {
      renderApp('/leiten?tafel=frei')
      await userEvent.click(await screen.findByRole('button', { name: 'Zurück zur Tafel' }))
      expect(schliessen).toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(400)
      expect(gehe).toHaveBeenLastCalledWith('/Lehrraum/#/tafel')
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: alt })
      schliessen.mockRestore()
      vi.useRealTimers()
    }
  })
})
