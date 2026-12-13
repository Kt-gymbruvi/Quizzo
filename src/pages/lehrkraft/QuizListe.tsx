import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Knopf, LehrkraftKopf, Meldung } from '../../components.tsx'
import { exportiereQuiz, importiereQuiz, pruefeQuiz } from '../../lib/fragetypen.ts'
import { ladeQuiz, ladeQuizze, loescheQuiz, merkeBenutzt, ordneQuizEin, speichereQuiz, type QuizUebersicht } from '../../lib/quizze.ts'
import { erstelleSpiel, type Spielmodus } from '../../lib/spiel.ts'
import { SpielStarten } from './SpielStarten.tsx'
import { DuellEinrichten } from './DuellEinrichten.tsx'
import { MAX_KATEGORIEN, MIN_KATEGORIEN, alsAdresse } from '../../lib/duell.ts'
import { AufgabeErstellen } from './AufgabeErstellen.tsx'
import { AufgabenUebersicht } from './AufgabenUebersicht.tsx'
import { erstelleAufgabe, type Aufgabenmodus } from '../../lib/aufgaben.ts'
import { fehlerText } from '../../lib/supabase.ts'
import {
  ALLE,
  FAECHER,
  MAX_THEMA,
  OHNE,
  STUFEN,
  faecherIn,
  fachName,
  fachSymbol,
  istLeer,
  ordnungAlsParameter,
  ordnungAusOrdner,
  ordnungAusWahl,
  ordnungKurz,
  passt,
  stufeName,
  stufenIn,
  themaBereinigt,
  themenIn,
  wahlTeile,
  type Ordnung,
  type Wahl,
} from '../../lib/ordnung.ts'

const datumFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', year: 'numeric' })

function dateiName(titel: string) {
  return (titel.replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '-') || 'quiz') + '.quizzo.json'
}

type Sortierung = 'geaendert' | 'benutzt' | 'name'
const SORTIERUNGEN: { wert: Sortierung; text: string }[] = [
  { wert: 'geaendert', text: 'Zuletzt bearbeitet' },
  { wert: 'benutzt', text: 'Zuletzt gespielt/verteilt' },
  { wert: 'name', text: 'Name (A–Z)' },
]

// Gewählter Ordner (Fach › Jahrgang › Thema) und Sortierung bleiben auf diesem Gerät gemerkt (nur Bequemlichkeit)
const SPEICHER = 'quizzo-quizliste'
const textOderNull = (x: unknown) => (typeof x === 'string' && x.length <= 60 ? x : null)
function gemerkt(): { wahl: Wahl; sortierung: Sortierung } {
  try {
    const g = JSON.parse(localStorage.getItem(SPEICHER) ?? '{}')
    const w = g.wahl ?? {}
    return {
      wahl: { fach: textOderNull(w.fach), stufe: textOderNull(w.stufe), thema: textOderNull(w.thema) },
      sortierung: SORTIERUNGEN.some((s) => s.wert === g.sortierung) ? g.sortierung : 'geaendert',
    }
  } catch {
    return { wahl: ALLE, sortierung: 'geaendert' }
  }
}

const vergleich = new Intl.Collator('de', { numeric: true, sensitivity: 'base' })

export default function QuizListe() {
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const ansicht = params.get('ansicht') === 'aufgaben' ? 'aufgaben' : 'quizze'
  const [hinweis, setHinweis] = useState<string | null>((location.state as { hinweis?: string } | null)?.hinweis ?? null)
  const [quizze, setQuizze] = useState<QuizUebersicht[] | null>(null)
  const [fehler, setFehler] = useState<string[]>([])
  const [startet, setStartet] = useState<string | null>(null)
  const [startDialog, setStartDialog] = useState<QuizUebersicht | null>(null)
  const [aufgabeDialog, setAufgabeDialog] = useState<{ quiz: QuizUebersicht; medien: boolean } | null>(null)
  const [aufgabeLaeuft, setAufgabeLaeuft] = useState(false)
  const [aufgabenStand, setAufgabenStand] = useState(0)
  const [einordnen, setEinordnen] = useState<QuizUebersicht | null>(null)
  const [uebernehmen, setUebernehmen] = useState(false)
  // Klassen-Duell: abgehakte Quizze (null = nicht im Auswahlmodus), Reihenfolge = Kategorien
  const [duellWahl, setDuellWahl] = useState<string[] | null>(null)
  const [duellDialog, setDuellDialog] = useState(false)
  const [wahl, setWahl] = useState<Wahl>(() => gemerkt().wahl)
  const [sortierung, setSortierung] = useState<Sortierung>(() => gemerkt().sortierung)
  const [suche, setSuche] = useState('')
  const navigate = useNavigate()
  const dateiWahl = useRef<HTMLInputElement>(null)

  useEffect(() => {
    try {
      localStorage.setItem(SPEICHER, JSON.stringify({ wahl, sortierung }))
    } catch {
      /* egal */
    }
  }, [wahl, sortierung])

  const laden = useCallback(() => {
    ladeQuizze()
      .then((q) => {
        setQuizze(q)
        setFehler([])
      })
      .catch((err) => setFehler([fehlerText(err)]))
  }, [])

  useEffect(laden, [laden])

  const alle = useMemo(() => quizze ?? [], [quizze])
  const anzahl = (w: Wahl) => alle.filter((q) => passt(q, w)).length

  // Gemerkte Auswahl passt zu keinem Quiz mehr (z. B. Thema umbenannt): eine Ebene höher
  useEffect(() => {
    if (!quizze || (wahl.fach === null && wahl.stufe === null && wahl.thema === null)) return
    if (quizze.some((q) => passt(q, wahl))) return
    setWahl(wahl.thema !== null ? { ...wahl, thema: null } : wahl.stufe !== null ? { ...wahl, stufe: null } : ALLE)
  }, [quizze, wahl])

  /** Die nächste Ebene unter der Auswahl (für Baum und Kacheln): Jahrgänge eines Fachs bzw. Themen eines Jahrgangs */
  const kinder = useCallback(
    (w: Wahl): { text: string; wahl: Wahl }[] => {
      const darin = alle.filter((q) => passt(q, w))
      if (w.fach === null) return []
      if (w.stufe === null) {
        const k: { text: string; wahl: Wahl }[] = stufenIn(darin).map((s) => ({ text: stufeName(s), wahl: { ...w, stufe: s } }))
        if (k.length && darin.some((q) => !q.stufen.length)) k.push({ text: 'Ohne Jahrgang', wahl: { ...w, stufe: OHNE } })
        return k
      }
      if (w.thema === null) {
        const k = themenIn(darin).map((t) => ({ text: t, wahl: { ...w, thema: t } }))
        if (k.length && darin.some((q) => !q.thema)) k.push({ text: 'Ohne Thema', wahl: { ...w, thema: OHNE } })
        return k
      }
      return []
    },
    [alle],
  )
  const kacheln = kinder(wahl)
  const ohneFach = alle.filter((q) => !q.fach).length
  const alleThemen = useMemo(() => themenIn(alle), [alle])
  // Quizze mit altem freien Ordner, die noch nicht eingeordnet sind
  const mitAltemOrdner = useMemo(() => alle.filter((q) => q.ordner && istLeer(q)), [alle])

  const sichtbar = useMemo(() => {
    const s = suche.trim().toLocaleLowerCase('de')
    const liste = (quizze ?? []).filter(
      (q) =>
        passt(q, wahl) &&
        (!s || q.titel.toLocaleLowerCase('de').includes(s) || q.thema?.toLocaleLowerCase('de').includes(s) || (q.fach && fachName(q.fach).toLocaleLowerCase('de').includes(s))),
    )
    const zeit = (d: string | null) => (d ? new Date(d).getTime() : 0)
    return liste.sort((a, b) =>
      sortierung === 'name'
        ? vergleich.compare(a.titel, b.titel)
        : sortierung === 'benutzt'
          ? zeit(b.zuletztBenutzt) - zeit(a.zuletztBenutzt) || zeit(b.geaendert_am) - zeit(a.geaendert_am)
          : zeit(b.geaendert_am) - zeit(a.geaendert_am),
    )
  }, [quizze, wahl, suche, sortierung])

  function melde(text: string) {
    setFehler([])
    setHinweis(text)
  }

  async function spielen(q: QuizUebersicht, modus: Spielmodus, teams: number | null) {
    setStartet(q.id)
    try {
      const spiel = await erstelleSpiel(q.id, modus, teams)
      await merkeBenutzt(q.id)
      navigate(`/leiten/spiel/${spiel.id}`)
    } catch (err) {
      setFehler([fehlerText(err)])
      setStartet(null)
      setStartDialog(null)
    }
  }

  async function aufgabeOeffnen(q: QuizUebersicht) {
    setAufgabeDialog({ quiz: q, medien: false })
    try {
      const quiz = await ladeQuiz(q.id)
      if (quiz.fragen.some((f) => f.medium)) setAufgabeDialog((d) => (d?.quiz.id === q.id ? { ...d, medien: true } : d))
    } catch {
      /* Hinweis ist nur eine Zugabe */
    }
  }

  async function aufgabeErstellen(q: QuizUebersicht, modus: Aufgabenmodus, frist: Date | null, codes: number | null, zeit: number | null, mischen: boolean) {
    setAufgabeLaeuft(true)
    try {
      const a = await erstelleAufgabe(q.id, modus, frist, codes, zeit, mischen)
      navigate(`/leiten/aufgabe/${a.id}`)
    } catch (err) {
      setFehler([fehlerText(err)])
      setAufgabeDialog(null)
      setAufgabeLaeuft(false)
      setAufgabenStand((n) => n + 1)
    }
  }

  async function loeschen(q: QuizUebersicht) {
    if (!window.confirm(`Quiz „${q.titel}“ wirklich löschen? Das kann nicht rückgängig gemacht werden.`)) return
    try {
      await loescheQuiz(q.id)
      laden()
    } catch (err) {
      setFehler([fehlerText(err)])
    }
  }

  async function kopieren(q: QuizUebersicht) {
    try {
      const quiz = await ladeQuiz(q.id)
      const neu = await speichereQuiz(null, `${quiz.titel} (Kopie)`.slice(0, 200), quiz.fragen)
      if (!istLeer(q) && typeof neu === 'string') await ordneQuizEin(neu, q).catch(() => undefined)
      melde(`„${q.titel}“ wurde kopiert.`)
      laden()
    } catch (err) {
      setFehler([fehlerText(err)])
    }
  }

  async function exportieren(q: QuizUebersicht) {
    try {
      const quiz = await ladeQuiz(q.id)
      const blob = new Blob([JSON.stringify(exportiereQuiz(quiz.titel, quiz.fragen), null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = dateiName(quiz.titel)
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setFehler([fehlerText(err)])
    }
  }

  async function importieren(e: ChangeEvent<HTMLInputElement>) {
    const datei = e.target.files?.[0]
    e.target.value = ''
    if (!datei) return
    setHinweis(null)
    try {
      if (datei.size > 2_000_000) throw new Error('Die Datei ist zu groß (höchstens 2 MB).')
      const ergebnis = importiereQuiz(await datei.text())
      const titel = ergebnis.titel || datei.name.replace(/(\.quizzo)?\.json$/i, '')
      const probleme = pruefeQuiz(titel, ergebnis.fragen)
      if (probleme.length) {
        setFehler([`Die Datei „${datei.name}“ wurde nicht importiert:`, ...probleme])
        return
      }
      const neu = await speichereQuiz(null, titel, ergebnis.fragen)
      // Import landet im gerade geöffneten Ordner (Fach/Jahrgang/Thema)
      const ziel = ordnungAusWahl(wahl)
      if (!istLeer(ziel) && typeof neu === 'string') await ordneQuizEin(neu, ziel).catch(() => undefined)
      melde(`„${titel}“ wurde importiert (${ergebnis.fragen.length} Fragen).`)
      laden()
    } catch (err) {
      setFehler([err instanceof Error && !('code' in err) ? err.message : fehlerText(err)])
    }
  }

  const fehlerMeldung = (err: unknown) => setFehler([err instanceof Error && !('code' in err) ? err.message : fehlerText(err)])

  async function einordnenSpeichern(q: QuizUebersicht, o: Ordnung) {
    try {
      const neu = await ordneQuizEin(q.id, o)
      setEinordnen(null)
      melde(istLeer(neu) ? `„${q.titel}“ ist jetzt nicht eingeordnet.` : `„${q.titel}“ liegt jetzt in „${ordnungKurz(neu)}“.`)
      laden()
    } catch (err) {
      fehlerMeldung(err)
    }
  }

  async function alteOrdnerUebernehmen(liste: { q: QuizUebersicht; o: Ordnung }[]) {
    let geschafft = 0
    try {
      for (const { q, o } of liste) {
        await ordneQuizEin(q.id, o)
        geschafft++
      }
      setUebernehmen(false)
      melde(`${geschafft} ${geschafft === 1 ? 'Quiz wurde' : 'Quizze wurden'} nach den alten Ordnern eingeordnet.`)
    } catch (err) {
      setUebernehmen(false)
      fehlerMeldung(err)
    }
    laden()
  }

  const teile = wahlTeile(wahl)

  return (
    <main className={`flex min-h-dvh flex-col gap-6 px-6 py-5 lg:px-10 ${duellWahl !== null ? 'pb-32' : ''}`}>
      <LehrkraftKopf />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <nav className="flex gap-2 rounded-2xl bg-white/5 p-1.5" aria-label="Ansicht">
          <Reiter aktiv={ansicht === 'quizze'} onClick={() => setParams({}, { replace: true })}>
            📚 Meine Quizze {quizze && <span className="opacity-60">({quizze.length})</span>}
          </Reiter>
          <Reiter aktiv={ansicht === 'aufgaben'} onClick={() => setParams({ ansicht: 'aufgaben' }, { replace: true })}>
            📝 Verteilte Aufgaben
          </Reiter>
        </nav>
        {ansicht === 'quizze' && (
          <div className="flex flex-wrap gap-3">
            <Knopf
              art="rahmen"
              onClick={() => setDuellWahl((w) => (w === null ? [] : null))}
              aria-pressed={duellWahl !== null}
              className={`!py-3 ${duellWahl !== null ? '!bg-quizzo-yellow !text-quizzo-navy' : ''}`}
            >
              🏆 Klassen-Duell
            </Knopf>
            <Knopf art="rahmen" onClick={() => dateiWahl.current?.click()} className="!py-3">
              Importieren
            </Knopf>
            <input ref={dateiWahl} type="file" accept=".json,application/json" className="hidden" onChange={importieren} aria-label="Quiz-Datei importieren" />
            <Link
              to={`/leiten/quiz/neu${ordnungAlsParameter(ordnungAusWahl(wahl))}`}
              className="rounded-2xl bg-quizzo-yellow px-6 py-3 text-xl font-extrabold text-quizzo-navy shadow-[0_5px_0_var(--color-quizzo-yellow-dark)] transition hover:brightness-105 active:translate-y-1 active:shadow-none"
            >
              + Neues Quiz
            </Link>
          </div>
        )}
      </div>

      {hinweis && <Meldung art="erfolg">{hinweis}</Meldung>}
      {duellWahl !== null && ansicht === 'quizze' && (
        <p className="rounded-2xl bg-quizzo-yellow/15 px-5 py-3 text-xl ring-2 ring-quizzo-yellow/60">
          🏆 <b>Klassen-Duell:</b> Hake {MIN_KATEGORIEN} bis {MAX_KATEGORIEN} Quizze ab – jedes wird eine Kategorie (in der Reihenfolge, in der du sie abhakst).
        </p>
      )}
      {fehler.length === 1 && <Meldung art="fehler">{fehler[0]}</Meldung>}
      {fehler.length > 1 && (
        <div role="alert" className="rounded-2xl bg-red-500/20 px-5 py-4 text-lg font-semibold text-red-100 ring-2 ring-red-400/60">
          <p>{fehler[0]}</p>
          <ul className="mt-1 list-disc pl-6">
            {fehler.slice(1).map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      )}

      {ansicht === 'quizze' && mitAltemOrdner.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/10 px-5 py-3 ring-1 ring-quizzo-yellow/50">
          <p className="min-w-0 flex-1 text-lg">
            🗂️ {mitAltemOrdner.length} {mitAltemOrdner.length === 1 ? 'Quiz liegt' : 'Quizze liegen'} noch in alten Ordnern und {mitAltemOrdner.length === 1 ? 'ist' : 'sind'} nicht eingeordnet.
          </p>
          <Knopf onClick={() => setUebernehmen(true)} className="!px-5 !py-2.5 !text-lg">
            Alte Ordner übernehmen …
          </Knopf>
        </div>
      )}

      {ansicht === 'aufgaben' ? (
        <AufgabenUebersicht neuLaden={aufgabenStand} leerHinweis />
      ) : (
        <>
          {quizze === null && fehler.length === 0 && <p className="text-2xl text-white/70">Quizze werden geladen …</p>}

          {quizze?.length === 0 && (
            <div className="flex flex-col items-center gap-3 rounded-3xl border-3 border-dashed border-white/25 px-6 py-16 text-center">
              <p className="text-3xl font-bold">Noch keine Quizze</p>
              <p className="text-xl text-white/70">Lege mit „+ Neues Quiz“ dein erstes Quiz an oder importiere eine Quiz-Datei.</p>
            </div>
          )}

          {quizze && quizze.length > 0 && (
            <div className="grid items-start gap-6 lg:grid-cols-[15rem_1fr]">
              {/* Ordner Fach › Jahrgang › Thema: am iPad quer als Spalte links, schmaler als Leiste zum Wischen */}
              <nav aria-label="Ordner" className="flex gap-2 overflow-x-auto pb-1 lg:sticky lg:top-4 lg:flex-col lg:overflow-visible">
                <OrdnerKnopf aktiv={wahl.fach === null} onClick={() => setWahl(ALLE)} symbol="📚" name="Alle Quizze" anzahl={quizze.length} />
                {[...faecherIn(alle), ...(ohneFach && ohneFach < alle.length ? [OHNE] : [])].map((f) => {
                  const fw: Wahl = { fach: f, stufe: null, thema: null }
                  const offen = wahl.fach === f
                  return (
                    <div key={f} className="contents">
                      <OrdnerKnopf
                        aktiv={offen && wahl.stufe === null}
                        onClick={() => setWahl(fw)}
                        symbol={f === OHNE ? '📄' : fachSymbol(f)}
                        name={f === OHNE ? 'Ohne Fach' : fachName(f)}
                        anzahl={anzahl(fw)}
                      />
                      {offen &&
                        kinder(fw).map((s) => (
                          <div key={s.wahl.stufe} className="contents">
                            <OrdnerKnopf
                              aktiv={wahl.stufe === s.wahl.stufe && wahl.thema === null}
                              onClick={() => setWahl(s.wahl)}
                              symbol={wahl.stufe === s.wahl.stufe ? '📂' : '📁'}
                              name={s.text}
                              anzahl={anzahl(s.wahl)}
                              tiefe={1}
                              titel={wahlTeile(s.wahl).map((t) => t.text).join(' › ')}
                            />
                            {wahl.stufe === s.wahl.stufe &&
                              kinder(s.wahl).map((t) => (
                                <OrdnerKnopf
                                  key={t.wahl.thema}
                                  aktiv={wahl.thema === t.wahl.thema}
                                  onClick={() => setWahl(t.wahl)}
                                  symbol="🏷️"
                                  name={t.text}
                                  anzahl={anzahl(t.wahl)}
                                  tiefe={2}
                                  titel={wahlTeile(t.wahl).map((x) => x.text).join(' › ')}
                                />
                              ))}
                          </div>
                        ))}
                    </div>
                  )
                })}
                {ohneFach === alle.length && (
                  <p className="hidden px-2 pt-2 text-base text-white/60 lg:block">Ordne Quizze über „⋯ → Einordnen“ nach Fach, Jahrgang und Thema.</p>
                )}
              </nav>

              <section className="flex min-w-0 flex-col gap-4" aria-labelledby="ordner-titel">
                <div className="min-w-0">
                  {teile.length > 0 && (
                    <nav aria-label="Ordnerpfad" className="flex flex-wrap items-center gap-1 text-lg text-white/65">
                      <button onClick={() => setWahl(ALLE)} className="hover:text-quizzo-yellow hover:underline">
                        Alle Quizze
                      </button>
                      {teile.slice(0, -1).map((t) => (
                        <span key={t.text} className="flex items-center gap-1">
                          <span aria-hidden="true">›</span>
                          <button onClick={() => setWahl(t.wahl)} className="hover:text-quizzo-yellow hover:underline">
                            {t.text}
                          </button>
                        </span>
                      ))}
                    </nav>
                  )}
                  <h2 id="ordner-titel" className="text-3xl font-extrabold break-words">
                    {teile.length ? teile[teile.length - 1].text : 'Alle Quizze'}
                  </h2>
                </div>
                <div className="flex flex-wrap gap-3">
                  <input
                    type="search"
                    value={suche}
                    onChange={(e) => setSuche(e.target.value)}
                    placeholder="Quiz suchen …"
                    aria-label="Quiz suchen"
                    className="min-w-0 flex-1 rounded-2xl bg-white px-4 py-3 text-lg text-quizzo-navy placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-quizzo-yellow/60"
                  />
                  <select
                    value={sortierung}
                    onChange={(e) => setSortierung(e.target.value as Sortierung)}
                    aria-label="Sortieren"
                    className="rounded-2xl bg-white/10 px-4 py-3 text-lg font-semibold text-white focus:outline-none focus:ring-4 focus:ring-quizzo-yellow/60"
                  >
                    {SORTIERUNGEN.map((s) => (
                      <option key={s.wert} value={s.wert} className="text-quizzo-navy">
                        {s.text}
                      </option>
                    ))}
                  </select>
                </div>

                {!suche && kacheln.length > 0 && (
                  <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Unterordner">
                    {kacheln.map((k) => (
                      <li key={k.text}>
                        <button
                          onClick={() => setWahl(k.wahl)}
                          className="flex w-full items-center gap-3 rounded-2xl bg-white/10 px-5 py-4 text-left ring-1 ring-white/10 transition hover:bg-white/15 hover:ring-quizzo-yellow"
                        >
                          <span className="text-3xl" aria-hidden="true">
                            {k.wahl.thema !== null ? '🏷️' : '📁'}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xl font-extrabold">{k.text}</span>
                            <span className="text-base text-white/60">
                              {anzahl(k.wahl)} {anzahl(k.wahl) === 1 ? 'Quiz' : 'Quizze'}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {sichtbar.length === 0 ? (
                  !(!suche && kacheln.length > 0) && (
                    <p className="rounded-2xl bg-white/5 px-5 py-8 text-center text-xl text-white/70">
                      {suche ? 'Kein Quiz gefunden.' : 'Hier liegt noch kein Quiz. Ordne eines über „⋯ → Einordnen“ ein.'}
                    </p>
                  )
                ) : (
                  <ul className="flex flex-col gap-3">
                    {sichtbar.map((q) => (
                      <QuizZeile
                        key={q.id}
                        q={q}
                        duellNummer={duellWahl === null ? undefined : duellWahl.indexOf(q.id) + 1}
                        duellUmschalten={() =>
                          setDuellWahl((w) =>
                            w === null ? w : w.includes(q.id) ? w.filter((x) => x !== q.id) : w.length >= MAX_KATEGORIEN ? w : [...w, q.id],
                          )
                        }
                        startet={startet}
                        spielen={() => setStartDialog(q)}
                        verteilen={() => aufgabeOeffnen(q)}
                        einordnen={() => setEinordnen(q)}
                        kopieren={() => kopieren(q)}
                        exportieren={() => exportieren(q)}
                        loeschen={() => loeschen(q)}
                      />
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </>
      )}

      {duellWahl !== null && ansicht === 'quizze' && (
        <div className="fixed bottom-4 left-1/2 z-30 flex max-w-[calc(100%-2rem)] -translate-x-1/2 flex-wrap items-center gap-3 rounded-3xl bg-quizzo-navy-dark px-5 py-3 shadow-2xl ring-2 ring-quizzo-yellow">
          <span className="text-xl font-extrabold">
            🏆 {duellWahl.length} {duellWahl.length === 1 ? 'Quiz' : 'Quizze'} gewählt
          </span>
          <Knopf onClick={() => setDuellDialog(true)} disabled={duellWahl.length < MIN_KATEGORIEN} className="!py-3">
            Weiter
          </Knopf>
          <Knopf art="leise" onClick={() => setDuellWahl(null)} className="!py-3">
            Abbrechen
          </Knopf>
        </div>
      )}

      {duellDialog && duellWahl && (
        <DuellEinrichten
          titel={duellWahl.map((id) => quizze?.find((q) => q.id === id)?.titel ?? '?')}
          starten={(e) => navigate(alsAdresse({ ...e, quizIds: duellWahl }))}
          abbrechen={() => setDuellDialog(false)}
        />
      )}

      {uebernehmen && (
        <UebernehmenDialog
          vorschlaege={mitAltemOrdner.map((q) => ({ q, o: ordnungAusOrdner(q.ordner) }))}
          speichern={alteOrdnerUebernehmen}
          abbrechen={() => setUebernehmen(false)}
        />
      )}
      {einordnen && (
        <EinordnenDialog quiz={einordnen} themen={alleThemen} speichern={(o) => einordnenSpeichern(einordnen, o)} abbrechen={() => setEinordnen(null)} />
      )}

      {aufgabeDialog && (
        <AufgabeErstellen
          titel={aufgabeDialog.quiz.titel}
          medienHinweis={aufgabeDialog.medien}
          laeuft={aufgabeLaeuft}
          erstellen={(modus: Aufgabenmodus, frist: Date | null, codes: number | null, zeit: number | null, mischen: boolean) =>
            void aufgabeErstellen(aufgabeDialog.quiz, modus, frist, codes, zeit, mischen)
          }
          abbrechen={() => setAufgabeDialog(null)}
        />
      )}

      {startDialog && (
        <SpielStarten
          titel={startDialog.titel}
          laeuft={startet !== null}
          starten={(modus, teams) => spielen(startDialog, modus, teams)}
          abbrechen={() => setStartDialog(null)}
        />
      )}
    </main>
  )
}

function Reiter({ aktiv, onClick, children }: { aktiv: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-current={aktiv ? 'page' : undefined}
      className={`rounded-xl px-5 py-2.5 text-xl font-extrabold transition ${aktiv ? 'bg-quizzo-yellow text-quizzo-navy' : 'text-white/80 hover:bg-white/10'}`}
    >
      {children}
    </button>
  )
}

function OrdnerKnopf({
  aktiv,
  onClick,
  symbol,
  name,
  anzahl,
  tiefe = 0,
  titel,
}: {
  aktiv: boolean
  onClick: () => void
  symbol: string
  name: string
  anzahl: number
  /** Ebene im Baum (eingerückt) */
  tiefe?: number
  titel?: string
}) {
  return (
    <button
      onClick={onClick}
      aria-current={aktiv ? 'true' : undefined}
      title={titel}
      style={{ ['--tiefe' as string]: `${tiefe * 1.1}rem` }}
      className={`flex shrink-0 items-center gap-2 rounded-2xl px-4 py-3 text-left text-lg font-bold transition lg:ml-[var(--tiefe)] lg:w-[calc(100%-var(--tiefe))] ${
        aktiv ? 'bg-quizzo-yellow text-quizzo-navy' : 'bg-white/5 text-white/85 hover:bg-white/15'
      }`}
    >
      <span aria-hidden="true">{symbol}</span>
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <span className={`rounded-full px-2 text-base tabular-nums ${aktiv ? 'bg-quizzo-navy/15' : 'bg-white/10'}`}>{anzahl}</span>
    </button>
  )
}

function QuizZeile({
  q,
  startet,
  spielen,
  verteilen,
  einordnen,
  kopieren,
  exportieren,
  loeschen,
  duellNummer,
  duellUmschalten,
}: {
  q: QuizUebersicht
  /** Klassen-Duell-Auswahl: undefined = aus, 0 = nicht gewählt, sonst Nummer der Kategorie */
  duellNummer?: number
  duellUmschalten?: () => void
  startet: string | null
  spielen: () => void
  verteilen: () => void
  einordnen: () => void
  kopieren: () => void
  exportieren: () => void
  loeschen: () => void
}) {
  const leer = q.anzahlFragen === 0
  const gewaehlt = !!duellNummer
  return (
    <li
      className={`flex flex-wrap items-center gap-x-4 gap-y-3 rounded-3xl bg-quizzo-navy-light/70 px-5 py-4 ring-1 ${gewaehlt ? 'ring-4 ring-quizzo-yellow' : 'ring-white/10'}`}
    >
      {duellNummer !== undefined && (
        <button
          type="button"
          onClick={duellUmschalten}
          disabled={leer}
          role="checkbox"
          aria-checked={gewaehlt}
          aria-label={`${q.titel} fürs Klassen-Duell wählen`}
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-2xl font-black transition disabled:opacity-30 ${
            gewaehlt ? 'bg-quizzo-yellow text-quizzo-navy' : 'bg-white/10 ring-2 ring-white/40 hover:ring-quizzo-yellow'
          }`}
        >
          {gewaehlt ? duellNummer : ''}
        </button>
      )}
      <Link to={`/leiten/quiz/${q.id}`} className="group min-w-56 flex-1" title="Bearbeiten">
        <h3 className="text-2xl font-extrabold leading-tight break-words group-hover:text-quizzo-yellow">{q.titel}</h3>
        <p className="mt-1 text-base text-white/65">
          {q.anzahlFragen} {q.anzahlFragen === 1 ? 'Frage' : 'Fragen'} · bearbeitet {datumFormat.format(new Date(q.geaendert_am))}
          {!istLeer(q) && (
            <span className="ml-2 inline-block rounded-lg bg-white/10 px-2 py-0.5 text-white/80">
              {q.fach ? fachSymbol(q.fach) : '📁'} {ordnungKurz(q)}
            </span>
          )}
        </p>
      </Link>
      <div className="flex items-center gap-2">
        <Knopf onClick={spielen} disabled={leer || startet !== null} className="!px-5 !py-3 !text-xl" aria-label={`${q.titel} spielen`}>
          {startet === q.id ? 'Startet …' : '▶ Spielen'}
        </Knopf>
        <Knopf art="rahmen" onClick={verteilen} disabled={leer} className="!px-4 !py-3 !text-lg" aria-label={`${q.titel} als Aufgabe verteilen`}>
          📝 Verteilen
        </Knopf>
        <Mehr titel={q.titel}>
          {(schliessen) => (
            <>
              <MenuPunkt to={`/leiten/quiz/${q.id}`}>✎ Bearbeiten</MenuPunkt>
              <MenuPunkt onClick={() => (schliessen(), einordnen())} label={`${q.titel} einordnen`}>
                🗂️ Einordnen …
              </MenuPunkt>
              <MenuPunkt onClick={() => (schliessen(), kopieren())} label={`${q.titel} kopieren`}>
                ⧉ Kopieren
              </MenuPunkt>
              <MenuPunkt onClick={() => (schliessen(), exportieren())} label={`${q.titel} exportieren`}>
                ⤓ Exportieren (Datei)
              </MenuPunkt>
              <MenuPunkt onClick={() => (schliessen(), loeschen())} label={`${q.titel} löschen`} gefahr>
                🗑 Löschen
              </MenuPunkt>
            </>
          )}
        </Mehr>
      </div>
    </li>
  )
}

/** „⋯“-Menü mit weiteren Aktionen; schließt bei Klick daneben oder Escape */
function Mehr({ titel, children }: { titel: string; children: (schliessen: () => void) => ReactNode }) {
  const [offen, setOffen] = useState(false)
  const bereich = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!offen) return
    const zu = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !bereich.current?.contains(e.target as Node)) setOffen(false)
    }
    document.addEventListener('pointerdown', zu)
    document.addEventListener('keydown', zu)
    return () => {
      document.removeEventListener('pointerdown', zu)
      document.removeEventListener('keydown', zu)
    }
  }, [offen])
  return (
    <div ref={bereich} className="relative">
      <button
        onClick={() => setOffen((o) => !o)}
        aria-expanded={offen}
        aria-label={`Weitere Aktionen für ${titel}`}
        className="flex h-13 w-13 items-center justify-center rounded-2xl bg-white/10 text-3xl leading-none font-black hover:bg-white/20"
      >
        ⋯
      </button>
      {offen && (
        <div role="menu" className="absolute right-0 z-20 mt-2 flex w-64 flex-col overflow-hidden rounded-2xl bg-white py-1 text-quizzo-navy shadow-2xl">
          {children(() => setOffen(false))}
        </div>
      )}
    </div>
  )
}

function MenuPunkt({ onClick, to, label, gefahr, children }: { onClick?: () => void; to?: string; label?: string; gefahr?: boolean; children: ReactNode }) {
  const klasse = `px-4 py-3 text-left text-lg font-semibold hover:bg-slate-100 ${gefahr ? 'text-red-700' : ''}`
  return to ? (
    <Link role="menuitem" to={to} className={klasse}>
      {children}
    </Link>
  ) : (
    <button role="menuitem" onClick={onClick} aria-label={label} className={klasse}>
      {children}
    </button>
  )
}

/** Quiz einordnen: Fach, Jahrgänge (mehrere möglich) und Thema (frei, mit Vorschlägen) */
function EinordnenDialog({
  quiz,
  themen,
  speichern,
  abbrechen,
}: {
  quiz: QuizUebersicht
  /** schon benutzte Themen als Vorschläge */
  themen: string[]
  speichern: (o: Ordnung) => void
  abbrechen: () => void
}) {
  const [fach, setFach] = useState<string | null>(quiz.fach)
  const [stufen, setStufen] = useState<string[]>(quiz.stufen)
  const [thema, setThema] = useState(quiz.thema ?? '')
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialog.current
    if (!d || d.open) return
    if (typeof d.showModal === 'function') d.showModal()
    else d.setAttribute('open', '')
  }, [])
  // früherer freier Ordner (z. B. „Oberstufe/Evolution“): letzter Teil als Vorschlag fürs Thema
  const alterOrdner = quiz.ordner ? (quiz.ordner.split('/').pop() ?? '').trim() : ''
  const zuLang = (themaBereinigt(thema)?.length ?? 0) > MAX_THEMA
  const wahlKnopf = (aktiv: boolean) =>
    `rounded-2xl px-4 py-2.5 text-lg font-bold transition ${aktiv ? 'bg-quizzo-yellow text-quizzo-navy' : 'bg-white/10 hover:bg-white/20'}`
  return (
    <dialog
      ref={dialog}
      aria-labelledby="einordnen-titel"
      onCancel={(e) => {
        e.preventDefault()
        abbrechen()
      }}
      className="fixed inset-0 z-50 m-auto max-h-[calc(100dvh-2rem)] w-[min(42rem,calc(100%-2rem))] overflow-y-auto rounded-3xl bg-quizzo-navy p-7 text-white shadow-2xl ring-2 ring-quizzo-yellow/60 backdrop:bg-black/60"
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault()
          if (!zuLang) speichern({ fach, stufen, thema: themaBereinigt(thema) })
        }}
      >
        <div>
          <h2 id="einordnen-titel" className="text-3xl font-extrabold">
            Einordnen
          </h2>
          <p className="mt-1 text-lg text-white/70 break-words">{quiz.titel}</p>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-lg font-semibold">Fach</legend>
          <div className="flex flex-wrap gap-2">
            {FAECHER.map((f) => (
              <button key={f.id} type="button" aria-pressed={fach === f.id} onClick={() => setFach(f.id)} className={wahlKnopf(fach === f.id)}>
                {f.symbol} {f.name}
              </button>
            ))}
            <button type="button" aria-pressed={fach === null} onClick={() => setFach(null)} className={wahlKnopf(fach === null)}>
              Ohne Fach
            </button>
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-lg font-semibold">Jahrgänge (mehrere möglich)</legend>
          <div className="flex flex-wrap gap-2">
            {STUFEN.map((s) => {
              const an = stufen.includes(s.id)
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={an}
                  onClick={() => setStufen((alt) => (an ? alt.filter((x) => x !== s.id) : [...alt, s.id]))}
                  className={wahlKnopf(an)}
                >
                  {s.name}
                </button>
              )
            })}
          </div>
        </fieldset>
        <label className="flex flex-col gap-2 text-lg font-semibold">
          Thema
          <input
            value={thema}
            onChange={(e) => setThema(e.target.value)}
            list="einordnen-themen"
            maxLength={MAX_THEMA + 10}
            placeholder="z. B. Evolution"
            className="rounded-2xl bg-white px-4 py-3 text-lg font-normal text-quizzo-navy placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-quizzo-yellow/60"
          />
          <datalist id="einordnen-themen">
            {themen.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </label>
        {zuLang && <p className="text-base text-red-300">Das Thema ist zu lang: höchstens {MAX_THEMA} Zeichen.</p>}
        {alterOrdner && !thema && (
          <p className="text-base text-white/70">
            Früherer Ordner: „{quiz.ordner}“{' '}
            <button type="button" onClick={() => setThema(alterOrdner.slice(0, MAX_THEMA))} className="font-semibold text-quizzo-yellow underline">
              „{alterOrdner}“ als Thema übernehmen
            </button>
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <Knopf art="rahmen" type="button" onClick={abbrechen} className="!text-lg">
            Abbrechen
          </Knopf>
          <Knopf type="submit" disabled={zuLang} className="!text-lg">
            Speichern
          </Knopf>
        </div>
      </form>
    </dialog>
  )
}

/** Vorschau: alte freie Ordner → Fach/Jahrgang/Thema; einzelne Quizze lassen sich abwählen */
function UebernehmenDialog({
  vorschlaege,
  speichern,
  abbrechen,
}: {
  vorschlaege: { q: QuizUebersicht; o: Ordnung }[]
  speichern: (liste: { q: QuizUebersicht; o: Ordnung }[]) => Promise<void>
  abbrechen: () => void
}) {
  const [aus, setAus] = useState<string[]>(() => vorschlaege.filter((v) => istLeer(v.o)).map((v) => v.q.id))
  const [laeuft, setLaeuft] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialog.current
    if (!d || d.open) return
    if (typeof d.showModal === 'function') d.showModal()
    else d.setAttribute('open', '')
  }, [])
  const gewaehlt = vorschlaege.filter((v) => !aus.includes(v.q.id) && !istLeer(v.o))
  return (
    <dialog
      ref={dialog}
      aria-labelledby="uebernehmen-titel"
      onCancel={(e) => {
        e.preventDefault()
        if (!laeuft) abbrechen()
      }}
      className="fixed inset-0 z-50 m-auto max-h-[calc(100dvh-2rem)] w-[min(56rem,calc(100%-2rem))] overflow-y-auto rounded-3xl bg-quizzo-navy p-7 text-white shadow-2xl ring-2 ring-quizzo-yellow/60 backdrop:bg-black/60"
    >
      <div className="flex flex-col gap-5">
        <div>
          <h2 id="uebernehmen-titel" className="text-3xl font-extrabold">
            Alte Ordner übernehmen
          </h2>
          <p className="mt-1 text-lg text-white/70">
            Vorschläge aus den Ordnernamen. Prüfe sie und nimm den Haken weg, wo es nicht passt – das kannst du danach über „⋯ → Einordnen“ von Hand machen.
          </p>
        </div>
        <ul className="flex flex-col gap-2" aria-label="Vorschläge">
          {vorschlaege.map(({ q, o }) => {
            const an = !aus.includes(q.id) && !istLeer(o)
            return (
              <li key={q.id}>
                <label className={`flex items-center gap-4 rounded-2xl px-4 py-3 ${an ? 'bg-white/10' : 'bg-white/5 opacity-60'}`}>
                  <input
                    type="checkbox"
                    checked={an}
                    disabled={istLeer(o) || laeuft}
                    onChange={() => setAus((a) => (a.includes(q.id) ? a.filter((x) => x !== q.id) : [...a, q.id]))}
                    aria-label={`${q.titel} übernehmen`}
                    className="h-6 w-6 shrink-0 accent-quizzo-yellow"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xl font-extrabold break-words">{q.titel}</span>
                    <span className="block text-base text-white/70 break-words">
                      📁 {q.ordner} → <b className="text-white">{istLeer(o) ? 'nichts erkannt' : `${o.fach ? fachSymbol(o.fach) + ' ' : ''}${ordnungKurz(o)}`}</b>
                    </span>
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
        <div className="flex flex-wrap justify-end gap-3">
          <Knopf art="rahmen" type="button" onClick={abbrechen} disabled={laeuft} className="!text-lg">
            Abbrechen
          </Knopf>
          <Knopf
            type="button"
            disabled={!gewaehlt.length || laeuft}
            onClick={() => {
              setLaeuft(true)
              void speichern(gewaehlt)
            }}
            className="!text-lg"
          >
            {laeuft ? 'Wird eingeordnet …' : `${gewaehlt.length} ${gewaehlt.length === 1 ? 'Quiz' : 'Quizze'} einordnen`}
          </Knopf>
        </div>
      </div>
    </dialog>
  )
}
