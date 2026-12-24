import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { Knopf, Marke, Meldung, ZurTafel } from '../../components.tsx'
import { useRueckweg, zurTafel } from '../../lib/tafel.ts'
import { Einpassen } from '../../einpassen.tsx'
import { FRAGETYPEN } from '../../lib/fragetypen.ts'
import { BeamerAuswertung, BeamerFrage, BeamerMedium } from '../../spiel/Beamer.tsx'
import { TonSchalter, useEffektBei, useSchleife } from '../../klang/hooks.tsx'
import { AUFLOESEN, FRAGE, FRAGE_DRINGEND, LOBBY, SIEG, START } from '../../klang/quizzo.ts'
import {
  entferneSpieler,
  ladeLehrkraftZustand,
  loescheSpiel,
  mitspielLink,
  steuereSpiel,
  useCountdown,
  useRegelmaessig,
  standMarke,
  useSpielKanal,
  naechsteRunde,
  wechsleTeam,
  type LehrkraftZustand,
} from '../../lib/spiel.ts'
import { TEAMS, team, teamName } from '../../lib/teams.ts'
import { KlassenBalken, medailleFuer, naechsteMedaille } from '../../spiel/KlassenBalken.tsx'
import { ladeQuizze, type QuizUebersicht } from '../../lib/quizze.ts'
import { fehlerText } from '../../lib/supabase.ts'

// Beamer-Ansicht (iPad quer): alles groß und kontrastreich
export default function SpielLeiten() {
  const { id } = useParams()
  const navigate = useNavigate()
  const tafel = useRueckweg()
  const [z, setZ] = useState<LehrkraftZustand | null | undefined>(undefined)
  const [fehler, setFehler] = useState<string | null>(null)
  const [beschaeftigt, setBeschaeftigt] = useState(false)

  const laden = useCallback(async () => {
    if (!id) return
    try {
      const neu = await ladeLehrkraftZustand(id)
      setZ(neu)
      setFehler(null)
      return neu
    } catch (err) {
      setFehler(fehlerText(err))
    }
  }, [id])

  const { signal } = useSpielKanal(id, laden)
  useRegelmaessig(laden, 1500)
  const sekunden = useCountdown(z?.restzeit_ms, `${z?.status}-${z?.frage_nr}`)

  // Ton am Beamer: Musik in Lobby und Frage (nicht, wenn die Frage selbst Ton/Video hat), Effekte beim Wechsel
  const frageArt = z?.frage?.medium?.art
  const eigenerTon = frageArt === 'audio' || frageArt === 'video' || frageArt === 'youtube'
  const musik = useMemo(() => {
    if (!z) return null
    if (z.status === 'lobby') return LOBBY
    if (z.status === 'frage' && z.frage && z.frage.typ !== 'folie' && !eigenerTon) return sekunden !== null && sekunden <= 5 && sekunden > 0 ? FRAGE_DRINGEND : FRAGE
    return null
  }, [z, eigenerTon, sekunden])
  useSchleife(musik)
  const istFolie = z?.frage?.typ === 'folie'
  const ereignis = !z ? null : z.status === 'ende' ? `ende-${z.runde ?? 1}` : (z.status === 'frage' || z.status === 'auswertung') && !istFolie ? `${z.status}-${z.frage_nr}-${z.runde ?? 1}` : null
  useEffektBei(ereignis, z?.status === 'frage' ? START : z?.status === 'auswertung' ? AUFLOESEN : z?.status === 'ende' ? SIEG : null)

  const steuern = useCallback(
    async (aktion: 'weiter' | 'aufloesen') => {
      if (!id) return
      setBeschaeftigt(true)
      try {
        await steuereSpiel(id, aktion)
        const neu = await laden()
        signal(neu ? standMarke(neu) : undefined)
      } catch (err) {
        setFehler(fehlerText(err))
      } finally {
        setBeschaeftigt(false)
      }
    },
    [id, laden, signal],
  )

  // Frage automatisch auflösen, wenn die Zeit um ist oder alle geantwortet haben
  const aufgeloest = useRef(-1)
  useEffect(() => {
    if (z?.status !== 'frage' || z.frage?.typ === 'folie') return
    const alleFertig = z.spieler.length > 0 && z.beantwortet >= z.spieler.length
    if ((sekunden === 0 || alleFertig) && aufgeloest.current !== z.frage_nr) {
      aufgeloest.current = z.frage_nr
      steuern('aufloesen')
    }
  }, [z, sekunden, steuern])

  async function beenden(nachfragen: boolean) {
    if (!id) return
    if (nachfragen && !window.confirm('Spiel beenden? Alle Spitznamen, Antworten und Punkte werden gelöscht.')) return
    try {
      await loescheSpiel(id)
      signal()
      // Aus der Lehrraum-Tafel gestartet: nach dem Beenden direkt zurück dorthin
      if (tafel) zurTafel(tafel)
      else navigate('/leiten', { replace: true, state: { hinweis: 'Spiel beendet. Alle Spieldaten wurden gelöscht.' } })
    } catch (err) {
      setFehler(fehlerText(err))
    }
  }

  async function entfernen(spielerId: string, name: string) {
    if (!window.confirm(`„${name}“ aus dem Spiel entfernen?`)) return
    try {
      await entferneSpieler(spielerId)
      await laden()
      signal()
    } catch (err) {
      setFehler(fehlerText(err))
    }
  }

  async function rundeStarten(quizId: string) {
    if (!id) return
    setBeschaeftigt(true)
    try {
      await naechsteRunde(id, quizId)
      const neu = await laden()
      signal(neu ? standMarke(neu) : undefined)
    } catch (err) {
      setFehler(fehlerText(err))
    } finally {
      setBeschaeftigt(false)
    }
  }

  async function teamWechseln(spielerId: string) {
    try {
      await wechsleTeam(spielerId)
      await laden()
      signal()
    } catch (err) {
      setFehler(fehlerText(err))
    }
  }

  if (z === undefined) {
    return <Rahmen>{fehler ? <Meldung art="fehler">{fehler}</Meldung> : <p className="text-3xl text-white/70">Spiel wird geladen …</p>}</Rahmen>
  }
  if (z === null) {
    return (
      <Rahmen>
        <p className="text-4xl font-bold">Dieses Spiel gibt es nicht mehr.</p>
        {tafel && <ZurTafel adresse={tafel} zurueck={zurTafel} />}
        <Link to="/leiten" className="text-2xl text-quizzo-yellow underline">
          Zu meinen Quizzen
        </Link>
      </Rahmen>
    )
  }

  return (
    // Genau eine Bildschirmhöhe: Einpassen verkleinert den Inhalt, statt dass gescrollt werden muss
    <main className="flex h-dvh flex-col gap-4 overflow-hidden px-8 py-5 lg:px-12">
      <header className="flex shrink-0 items-center justify-between gap-4">
        <div className="flex items-center gap-5">
          {tafel && <ZurTafel adresse={tafel} zurueck={zurTafel} />}
          <div className="flex items-baseline gap-5">
          <span className="flex items-center gap-2"><Marke /></span>
          <span className="text-2xl text-white/70">
            {z.quiz_titel}
            {(z.runde ?? 1) > 1 && <span className="ml-3 rounded-lg bg-quizzo-yellow px-3 py-1 text-xl font-extrabold text-quizzo-navy">Runde {z.runde}</span>}
          </span>
          </div>
        </div>
        <div className="flex items-center gap-5 text-2xl">
          {z.status !== 'lobby' && (
            <span className="rounded-xl bg-white/10 px-4 py-2 font-bold">PIN {z.pin}</span>
          )}
          <TonSchalter />
          <Knopf art="leise" className="!text-lg" onClick={() => beenden(true)}>
            {z.status === 'lobby' ? 'Abbrechen' : 'Spiel beenden'}
          </Knopf>
        </div>
      </header>

      {fehler && <Meldung art="fehler">{fehler}</Meldung>}

      <Einpassen key={`${z.status}-${z.frage_nr}`}>
        {z.status === 'lobby' && <Lobby z={z} beschaeftigt={beschaeftigt} starten={() => steuern('weiter')} entfernen={entfernen} teamWechseln={teamWechseln} />}
        {z.status === 'frage' && <FrageAnsicht z={z} sekunden={sekunden} beschaeftigt={beschaeftigt} aufloesen={() => steuern('aufloesen')} weiter={() => steuern('weiter')} />}
        {z.status === 'auswertung' && <Auswertung z={z} beschaeftigt={beschaeftigt} weiter={() => steuern('weiter')} />}
        {z.status === 'ende' && (
          <Endstand z={z} aktionen={<EndeAktionen beenden={() => beenden(true)} naechsteRunde={rundeStarten} runde={z.runde ?? 1} beschaeftigt={beschaeftigt} diagnose={`/leiten/spiel/${id}/diagnose`} />} />
        )}
      </Einpassen>
    </main>
  )
}

function Rahmen({ children }: { children: React.ReactNode }) {
  return <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-8 text-center">{children}</main>
}

function Lobby({
  z,
  beschaeftigt,
  starten,
  entfernen,
  teamWechseln,
}: {
  z: LehrkraftZustand
  beschaeftigt: boolean
  starten: () => void
  entfernen: (id: string, name: string) => void
  teamWechseln: (id: string) => void
}) {
  const link = mitspielLink(z.pin)
  const [qr, setQr] = useState<string | null>(null)
  useEffect(() => {
    QRCode.toDataURL(link, { margin: 1, width: 480, color: { dark: '#0f5c47', light: '#ffffff' } })
      .then(setQr)
      .catch(() => setQr(null))
  }, [link])
  const adresse = `${window.location.host}${import.meta.env.BASE_URL}`.replace(/\/$/, '')

  return (
    <div className="grid flex-1 gap-8 lg:grid-cols-[auto_1fr]">
      <section className="flex flex-col items-center gap-5 rounded-3xl bg-white p-8 text-quizzo-navy">
        <p className="text-2xl font-semibold">
          Mitmachen auf <span className="font-black">{adresse}</span>
        </p>
        <p className="text-xl">Spiel-PIN:</p>
        <p className="text-8xl font-black tracking-[0.15em] tabular-nums" aria-label="Spiel-PIN">
          {z.pin}
        </p>
        {qr && <img src={qr} alt="QR-Code zum Mitspielen" className="h-56 w-56" />}
      </section>

      <section className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-4xl font-extrabold">
            {z.spieler.length} {z.spieler.length === 1 ? 'Spieler' : 'Spieler'} dabei
          </h2>
          <Knopf onClick={starten} disabled={beschaeftigt || z.spieler.length === 0} className="!px-10 !py-5 !text-3xl">
            Spiel starten
          </Knopf>
        </div>
        {z.modus === 'challenge' && (
          <p className="rounded-2xl bg-white/10 px-6 py-4 text-2xl font-bold">
            🎯 Klassen-Challenge: Alle gemeinsam – Bronze ab 50 %, Silber ab 70 %, Gold ab 90 % richtig.
          </p>
        )}
        {z.modus === 'team' && z.anzahl_teams ? (
          <TeamLobby z={z} entfernen={entfernen} teamWechseln={teamWechseln} />
        ) : z.spieler.length === 0 ? (
          <p className="text-2xl text-white/70">Warte auf Mitspielende … Zum Entfernen später einfach auf einen Namen tippen.</p>
        ) : (
          <ul className="flex flex-wrap gap-3">
            {z.spieler.map((s) => (
              <li key={s.id}>
                <button
                  onClick={() => entfernen(s.id, s.spitzname)}
                  title="Antippen zum Entfernen"
                  className="rounded-2xl bg-quizzo-navy-light px-5 py-3 text-2xl font-bold ring-1 ring-white/15 transition hover:bg-red-500/60"
                >
                  {s.spitzname}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/** Lobby im Teamspiel: eine Spalte pro Team. Name antippen = entfernen, ⇄ = ins nächste Team. */
function TeamLobby({ z, entfernen, teamWechseln }: { z: LehrkraftZustand; entfernen: (id: string, name: string) => void; teamWechseln: (id: string) => void }) {
  const anzahl = z.anzahl_teams ?? 2
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xl text-white/70">Alle werden automatisch verteilt. Mit ⇄ setzt du jemanden ins nächste Team, Name antippen entfernt.</p>
      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${Math.min(anzahl, 3)}, minmax(0, 1fr))` }}>
        {TEAMS.slice(0, anzahl).map((t, i) => {
          const mitglieder = z.spieler.filter((s) => s.team === i + 1)
          return (
            <section key={t.name} className={`flex flex-col gap-2 rounded-3xl bg-quizzo-navy-light p-4 ring-4 ${t.rand}`} aria-label={`Team ${t.name}`}>
              <h3 className={`rounded-2xl px-4 py-2 text-2xl font-extrabold ${t.farbe}`}>
                {t.zeichen} {t.name} <span className="font-semibold text-white/80">({mitglieder.length})</span>
              </h3>
              <ul className="flex flex-wrap gap-2">
                {mitglieder.map((s) => (
                  <li key={s.id} className="flex items-center overflow-hidden rounded-xl bg-white/10 text-xl font-bold">
                    <button onClick={() => entfernen(s.id, s.spitzname)} title="Antippen zum Entfernen" className="px-3 py-2 hover:bg-red-500/60">
                      {s.spitzname}
                    </button>
                    <button
                      onClick={() => teamWechseln(s.id)}
                      aria-label={`${s.spitzname} ins nächste Team`}
                      title="Ins nächste Team"
                      className="border-l border-white/15 px-3 py-2 hover:bg-white/20"
                    >
                      ⇄
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}

/** Teamwertung als Balken (Durchschnittspunkte pro Person) */
function TeamRangliste({ z }: { z: LehrkraftZustand }) {
  const wertung = z.teams ?? []
  const max = Math.max(1, ...wertung.map((t) => t.punkte))
  return (
    <ol className="flex flex-col gap-3">
      {wertung.map((w) => {
        const t = team(w.team)!
        return (
          <li key={w.team} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-4 text-2xl font-bold">
              <span>
                <span className="mr-3 text-quizzo-yellow">{w.platz}.</span>
                {t.zeichen} {t.name}{' '}
                <span className="text-lg font-semibold text-white/60">
                  · {w.mitglieder} {w.mitglieder === 1 ? 'Person' : 'Personen'}
                </span>
              </span>
              <span className="tabular-nums">{w.punkte}</span>
            </div>
            <div className="h-5 rounded-full bg-white/10">
              <div className={`h-5 rounded-full ${t.farbe}`} style={{ width: `${(w.punkte / max) * 100}%` }} />
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function FrageKopf({ z, rechts }: { z: LehrkraftZustand; rechts: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6">
      <p className="text-2xl font-bold text-white/70">
        Frage {z.frage_nr + 1} von {z.anzahl_fragen}
      </p>
      {rechts}
    </div>
  )
}

function FrageAnsicht({
  z,
  sekunden,
  beschaeftigt,
  aufloesen,
  weiter,
}: {
  z: LehrkraftZustand
  sekunden: number | null
  beschaeftigt: boolean
  aufloesen: () => void
  weiter: () => void
}) {
  if (!z.frage) return null
  const istFolie = z.frage.typ === 'folie'
  const medium = z.frage.medium
  const letzte = z.frage_nr + 1 >= z.anzahl_fragen
  return (
    <div className="flex flex-1 flex-col gap-6">
      <FrageKopf
        z={z}
        rechts={
          istFolie ? (
            <Knopf onClick={weiter} disabled={beschaeftigt} className="!px-10 !py-5 !text-3xl">
              {letzte ? 'Endergebnis zeigen' : 'Weiter'}
            </Knopf>
          ) : (
            <div className="flex items-center gap-6">
              <span className="text-2xl">
                <b className="text-4xl">{z.beantwortet}</b> / {z.spieler.length} Antworten
              </span>
              <span
                className="flex h-24 w-24 items-center justify-center rounded-full bg-quizzo-yellow text-5xl font-black text-quizzo-navy tabular-nums"
                aria-label="Verbleibende Sekunden"
              >
                {sekunden ?? ''}
              </span>
              <Knopf art="rahmen" onClick={aufloesen} disabled={beschaeftigt}>
                Auflösen
              </Knopf>
            </div>
          )
        }
      />
      <h2
        className={`rounded-3xl bg-white px-8 text-center font-extrabold leading-tight text-quizzo-navy ${
          medium ? 'py-5 text-4xl' : istFolie ? 'py-12 text-6xl' : 'py-8 text-5xl'
        }`}
      >
        {z.frage.text}
      </h2>
      {/* key: Audio/Video bei jeder neuen Frage neu laden (und stoppen) */}
      {medium?.art === 'audio' && <BeamerMedium key={z.frage_nr} medium={medium} />}
      {medium && medium.art !== 'audio' ? (
        <div className="grid min-h-0 flex-1 grid-cols-2 items-center gap-6">
          <div className="flex h-full min-h-0 items-center justify-center">
            <BeamerMedium key={z.frage_nr} medium={medium} />
          </div>
          <div className="flex h-full min-h-0 flex-col">
            <BeamerFrage frage={z.frage} />
          </div>
        </div>
      ) : (
        <BeamerFrage frage={z.frage} />
      )}
    </div>
  )
}

function Rangliste({ z, anzahl }: { z: LehrkraftZustand; anzahl: number }) {
  return (
    <ol className="flex flex-col gap-3">
      {z.spieler.slice(0, anzahl).map((s, i) => (
        <li key={s.id} className="flex items-center justify-between gap-4 rounded-2xl bg-quizzo-navy-light px-5 py-3 text-2xl font-bold">
          <span>
            <span className="mr-3 text-quizzo-yellow">{i + 1}.</span>
            {s.spitzname}
          </span>
          <span className="tabular-nums">{s.punkte}</span>
        </li>
      ))}
    </ol>
  )
}

function Auswertung({ z, beschaeftigt, weiter }: { z: LehrkraftZustand; beschaeftigt: boolean; weiter: () => void }) {
  if (!z.frage) return null
  const letzte = z.frage_nr + 1 >= z.anzahl_fragen
  const bewertet = FRAGETYPEN[z.frage.typ].bewertet
  return (
    <div className="flex flex-1 flex-col gap-6">
      <FrageKopf
        z={z}
        rechts={
          <Knopf onClick={weiter} disabled={beschaeftigt} className="!px-10 !py-5 !text-3xl">
            {letzte ? 'Endergebnis zeigen' : 'Nächste Frage'}
          </Knopf>
        }
      />
      {/* Die Wortwolke zeigt die Frage selbst in ihrer Mitte */}
      {z.frage.typ !== 'wortwolke' && <h2 className="text-4xl font-extrabold leading-tight">{z.frage.text}</h2>}
      <div className={`grid flex-1 gap-8 ${bewertet ? 'lg:grid-cols-[3fr_2fr]' : ''}`}>
        <BeamerAuswertung frage={z.frage} antworten={z.antworten} />
        {bewertet && (
          <section className="flex flex-col gap-4">
            {z.modus === 'challenge' && z.klasse ? (
              <>
                <h3 className="text-3xl font-extrabold text-quizzo-yellow">🎯 Klassen-Challenge</h3>
                <KlassenBalken klasse={z.klasse} />
                {typeof z.klasse.letzte === 'number' && <p className="text-2xl text-white/80">Diese Frage: {z.klasse.letzte} % richtig</p>}
                <ChallengeZiel prozent={z.klasse.prozent} />
              </>
            ) : z.modus === 'team' ? (
              <>
                <h3 className="text-3xl font-extrabold text-quizzo-yellow">Teamwertung</h3>
                <p className="-mt-2 text-lg text-white/60">Punkteschnitt pro Person</p>
                <TeamRangliste z={z} />
              </>
            ) : (
              <>
                <h3 className="text-3xl font-extrabold text-quizzo-yellow">Bestenliste</h3>
                <Rangliste z={z} anzahl={5} />
              </>
            )}
          </section>
        )}
      </div>
    </div>
  )
}

/** Endstand im Teamspiel: Siegerpodest der Teams, darunter die drei besten Einzelnen */
function TeamEndstand({ z, aktionen }: { z: LehrkraftZustand; aktionen: React.ReactNode }) {
  const w = z.teams ?? []
  const stufe = (e: (typeof w)[number] | undefined, hoehe: string) => {
    const t = e && team(e.team)
    if (!e || !t) return null
    return (
      <div className="flex w-60 flex-col items-center gap-3">
        <span className="text-center text-4xl font-extrabold">
          {t.zeichen} {t.name}
        </span>
        <span className="text-center text-xl tabular-nums text-white/80">{e.punkte} Punkte im Schnitt</span>
        <div className={`flex w-full items-start justify-center rounded-t-3xl pt-4 text-6xl font-black text-white ${t.farbe} ${hoehe}`}>{e.platz}</div>
      </div>
    )
  }
  const gleichstand = w.length > 1 && w[0].punkte === w[1].punkte
  return (
    <div className="flex flex-1 flex-col items-center gap-8">
      <h2 className="text-6xl font-black text-quizzo-yellow">{w[0] && !gleichstand ? `${teamName(w[0].team)} gewinnt!` : 'Endstand'}</h2>
      {(z.runde ?? 1) > 1 && <p className="-mt-6 text-2xl text-white/70">Gesamtpunkte aus {z.runde} Runden</p>}
      <div className="flex items-end justify-center gap-6">
        {stufe(w[1], 'h-40')}
        {stufe(w[0], 'h-56')}
        {stufe(w[2], 'h-28')}
      </div>
      {w.length > 3 && (
        <ol className="flex w-full max-w-2xl flex-col gap-2">
          {w.slice(3).map((e) => (
            <li key={e.team} className="flex justify-between rounded-xl bg-quizzo-navy-light px-5 py-2 text-xl font-bold">
              <span>
                {e.platz}. {teamName(e.team)}
              </span>
              <span className="tabular-nums">{e.punkte}</span>
            </li>
          ))}
        </ol>
      )}
      <section className="w-full max-w-2xl">
        <h3 className="mb-3 text-2xl font-extrabold text-white/80">Beste Einzelne</h3>
        <Rangliste z={z} anzahl={3} />
      </section>
      {aktionen}
    </div>
  )
}

/** Was der Klasse zur nächsten Medaille fehlt */
function ChallengeZiel({ prozent }: { prozent: number }) {
  const naechste = naechsteMedaille(prozent)
  return <p className="text-xl text-white/70">{naechste ? `Noch ${naechste.ab - prozent} % bis ${naechste.zeichen} ${naechste.name}` : 'Gold erreicht – stark!'}</p>
}

/** Endstand der Klassen-Challenge: Ergebnis der ganzen Klasse, keine Namen */
function ChallengeEndstand({ z, aktionen }: { z: LehrkraftZustand; aktionen: React.ReactNode }) {
  const k = z.klasse ?? { prozent: 0, fragen: 0 }
  const medaille = medailleFuer(k.prozent)
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8">
      <h2 className="text-6xl font-black text-quizzo-yellow">{medaille ? `${medaille.name} für die Klasse!` : 'Geschafft!'}</h2>
      {medaille && (
        <p className="text-9xl" aria-hidden="true">
          {medaille.zeichen}
        </p>
      )}
      <div className="w-full max-w-4xl">
        <KlassenBalken klasse={k} gross />
      </div>
      <p className="text-2xl text-white/80">
        {z.spieler.length} Mitspielende · {k.fragen} {k.fragen === 1 ? 'Frage' : 'Fragen'} mit Wertung
        {!medaille && ' · Beim nächsten Mal knackt ihr Bronze (50 %)!'}
      </p>
      {aktionen}
    </div>
  )
}

function Endstand({ z, aktionen }: { z: LehrkraftZustand; aktionen: React.ReactNode }) {
  if (z.modus === 'challenge') return <ChallengeEndstand z={z} aktionen={aktionen} />
  if (z.modus === 'team') return <TeamEndstand z={z} aktionen={aktionen} />
  const [erster, zweiter, dritter] = z.spieler
  const stufe = (s: (typeof z.spieler)[number] | undefined, platz: number, hoehe: string) =>
    s && (
      <div className="flex w-56 flex-col items-center gap-3">
        <span className="text-center text-3xl font-extrabold break-words">{s.spitzname}</span>
        <span className="text-2xl tabular-nums text-white/80">{s.punkte} Punkte</span>
        <div className={`flex w-full items-start justify-center rounded-t-3xl bg-quizzo-yellow pt-4 text-6xl font-black text-quizzo-navy ${hoehe}`}>{platz}</div>
      </div>
    )
  return (
    <div className="flex flex-1 flex-col items-center gap-8">
      <h2 className="text-6xl font-black text-quizzo-yellow">Endstand</h2>
      {(z.runde ?? 1) > 1 && <p className="-mt-6 text-2xl text-white/70">Gesamtpunkte aus {z.runde} Runden</p>}
      <div className="flex items-end justify-center gap-6">
        {stufe(zweiter, 2, 'h-40')}
        {stufe(erster, 1, 'h-56')}
        {stufe(dritter, 3, 'h-28')}
      </div>
      {z.spieler.length > 3 && (
        <div className="w-full max-w-4xl">
          {/* Plätze 4–10 zweispaltig, damit der Endstand auf einen Bildschirm passt */}
          <ol start={4} className="grid grid-flow-col grid-cols-2 grid-rows-4 gap-x-4 gap-y-2">
            {z.spieler.slice(3, 10).map((s, i) => (
              <li key={s.id} className="flex justify-between rounded-xl bg-quizzo-navy-light px-5 py-2 text-xl font-bold">
                <span>
                  {i + 4}. {s.spitzname}
                </span>
                <span className="tabular-nums">{s.punkte}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
      {aktionen}
    </div>
  )
}

/** Knöpfe unter dem Endstand: Turnier mit einem weiteren Quiz fortsetzen oder Spiel beenden */
function EndeAktionen({
  beenden,
  naechsteRunde,
  runde,
  beschaeftigt,
  diagnose,
}: {
  beenden: () => void
  naechsteRunde: (quizId: string) => void
  runde: number
  beschaeftigt: boolean
  /** Adresse der Diagnose-Seite (nur für die Lehrkraft) */
  diagnose: string
}) {
  const [quizze, setQuizze] = useState<QuizUebersicht[] | null>(null)
  const [offen, setOffen] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)

  function oeffnen() {
    setOffen(true)
    ladeQuizze()
      .then((q) => setQuizze(q.filter((x) => x.anzahlFragen > 0)))
      .catch((err) => setFehler(fehlerText(err)))
  }

  return (
    <div className="flex w-full max-w-3xl flex-col items-center gap-4">
      <div className="flex flex-wrap justify-center gap-4">
        {!offen && (
          <Knopf art="rahmen" onClick={oeffnen} className="!px-8 !py-5 !text-2xl">
            🏆 Turnier: Runde {runde + 1} mit anderem Quiz
          </Knopf>
        )}
        <Knopf onClick={beenden} className="!px-10 !py-5 !text-2xl">
          Spiel beenden und Daten löschen
        </Knopf>
      </div>
      <Link to={diagnose} className="text-xl font-semibold text-white/80 underline decoration-white/40 underline-offset-4 hover:text-quizzo-yellow">
        📊 Diagnose: Welche Fragen waren schwer? (nur für dich, nicht am Beamer)
      </Link>
      {offen && (
        <section className="flex w-full flex-col gap-3 rounded-3xl bg-quizzo-navy-light p-5 ring-1 ring-white/15" aria-label="Quiz für die nächste Runde">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-2xl font-extrabold">Mit welchem Quiz geht es weiter?</h3>
            <button onClick={() => setOffen(false)} className="text-lg text-white/70 hover:text-white">
              Abbrechen
            </button>
          </div>
          <p className="text-lg text-white/70">Alle bleiben im Spiel, die Punkte werden weitergezählt.</p>
          {fehler && <Meldung art="fehler">{fehler}</Meldung>}
          {quizze === null && !fehler && <p className="text-xl text-white/70">Quizze werden geladen …</p>}
          <ul className="grid gap-3 sm:grid-cols-2">
            {quizze?.map((q) => (
              <li key={q.id}>
                <button
                  onClick={() => naechsteRunde(q.id)}
                  disabled={beschaeftigt}
                  className="w-full rounded-2xl bg-white/10 px-4 py-3 text-left text-xl font-bold hover:bg-quizzo-yellow hover:text-quizzo-navy disabled:opacity-50"
                >
                  {q.titel}
                  <span className="block text-base font-semibold opacity-70">
                    {q.anzahlFragen} {q.anzahlFragen === 1 ? 'Frage' : 'Fragen'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
