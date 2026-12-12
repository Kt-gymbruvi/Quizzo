import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from './lib/auth.tsx'
import { supabase } from './lib/supabase.ts'
import { useRueckweg, zurTafel } from './lib/tafel.ts'

const LOGO = `${import.meta.env.BASE_URL}logo.png`
const LOGO_SYMBOL = `${import.meta.env.BASE_URL}logo-symbol.png`

/** Großes Logo (Startseite) bzw. kleines Q-Zeichen mit Schriftzug (Kopfzeilen). */
export function Logo({ gross = false }: { gross?: boolean }) {
  if (gross) {
    return (
      <h1>
        <img src={LOGO} alt="Quizzo" className="mx-auto h-56 w-auto drop-shadow-[0_6px_0_rgba(0,0,0,0.25)] sm:h-72 lg:h-96" />
      </h1>
    )
  }
  return (
    <h1 className="flex items-center gap-3">
      <Marke />
    </h1>
  )
}

/** Q-Zeichen mit Schriftzug „Quizzo“ in Gelb, für Kopfzeilen von Spiel und Beamer. */
export function Marke({ klein = false }: { klein?: boolean }) {
  return (
    <>
      <img src={LOGO_SYMBOL} alt="" className={`shrink-0 rounded-xl ${klein ? 'h-9 w-9' : 'h-12 w-12'}`} />
      <span className={`font-black tracking-tight text-quizzo-yellow ${klein ? 'text-2xl' : 'text-4xl'}`}>Quizzo</span>
    </>
  )
}

/** Adresse der Startseite der Plattform („Lehrraum“) */
export const LEHRRAUM = 'https://kt-gymbruvi.github.io/'

/** Kleiner Knopf zur Startseite der Plattform. Steht nur außerhalb des laufenden Spiels (kein versehentliches Antippen). */
export function ZurLehrraum({ ecke = false }: { ecke?: boolean }) {
  return (
    <a
      href={LEHRRAUM}
      title="Zur Startseite Lehrraum"
      aria-label="Zur Startseite Lehrraum"
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-base font-semibold text-white/85 ring-1 ring-white/15 hover:bg-white/20 hover:text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-white ${
        ecke ? 'absolute top-3 left-3 z-20' : ''
      }`}
    >
      <span aria-hidden="true">←</span>
      <span>Lehrraum</span>
    </a>
  )
}

/** „‹ Tafel“: zurück zur Lehrraum-Tafel, wenn das Spiel dort gestartet wurde (`useRueckweg` in lib/tafel.ts) */
export function ZurTafel({ adresse, zurueck }: { adresse: string; zurueck: (adresse: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => zurueck(adresse)}
      title="Zurück zur Tafel – das Spiel läuft weiter, bis du es beendest"
      aria-label="Zurück zur Tafel"
      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-4 py-1.5 text-lg font-semibold text-white/90 ring-1 ring-white/15 hover:bg-white/20 hover:text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-white"
    >
      <span aria-hidden="true">‹</span>
      <span>Tafel</span>
    </button>
  )
}

export function ZurueckLink({ zu = '/', text = '← Startseite' }: { zu?: string; text?: string }) {
  return (
    <Link to={zu} className="text-lg text-white/80 underline-offset-4 hover:text-quizzo-yellow hover:underline">
      {text}
    </Link>
  )
}

type KnopfArt = 'gelb' | 'rahmen' | 'leise' | 'gefahr'
const knopfStil: Record<KnopfArt, string> = {
  gelb: 'bg-quizzo-yellow text-quizzo-navy shadow-[0_5px_0_var(--color-quizzo-yellow-dark)] hover:brightness-105 active:translate-y-1 active:shadow-none',
  rahmen: 'border-3 border-quizzo-yellow text-quizzo-yellow hover:bg-quizzo-yellow hover:text-quizzo-navy',
  leise: 'bg-white/10 text-white hover:bg-white/20',
  gefahr: 'bg-red-500/90 text-white hover:bg-red-500',
}

export function Knopf({ art = 'gelb', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { art?: KnopfArt }) {
  return (
    <button
      className={`rounded-2xl px-6 py-3 text-xl font-extrabold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50 ${knopfStil[art]} ${className}`}
      {...rest}
    />
  )
}

export function Eingabe({ label, className = '', ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="flex flex-col gap-2 text-left text-lg font-semibold">
      {label}
      <input
        className={`rounded-xl border-2 border-white/20 bg-white px-4 py-3 text-xl font-normal text-quizzo-navy placeholder:text-slate-400 focus:border-quizzo-yellow focus:outline-none focus:ring-4 focus:ring-quizzo-yellow/40 ${className}`}
        {...rest}
      />
    </label>
  )
}

export function Meldung({ art, children }: { art: 'fehler' | 'erfolg'; children: ReactNode }) {
  return (
    <p
      role={art === 'fehler' ? 'alert' : 'status'}
      className={`rounded-xl px-4 py-3 text-lg font-semibold ${
        art === 'fehler' ? 'bg-red-500/20 text-red-100 ring-2 ring-red-400/60' : 'bg-green-500/20 text-green-100 ring-2 ring-green-400/60'
      }`}
    >
      {children}
    </p>
  )
}

/** Kopfzeile der Lehrkraft-Ansicht mit Abmelden-Knopf; kam die Lehrkraft aus der Lehrraum-Tafel, zuerst „‹ Tafel“. */
export function LehrkraftKopf({ links }: { links?: ReactNode }) {
  const { session } = useAuth()
  const tafel = useRueckweg()
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-6">
        {tafel && <ZurTafel adresse={tafel} zurueck={zurTafel} />}
        <ZurLehrraum />
        <Link to="/" aria-label="Zur Startseite">
          <Logo />
        </Link>
        {links}
      </div>
      {session && (
        <div className="flex items-center gap-4 text-lg">
          <span className="hidden text-white/70 md:inline">{session.user.email}</span>
          <Link to="/passwort" className="text-white/80 underline-offset-4 hover:text-quizzo-yellow hover:underline">
            Passwort ändern
          </Link>
          <Knopf art="leise" className="!py-2 !text-lg" onClick={() => supabase?.auth.signOut()}>
            Abmelden
          </Knopf>
        </div>
      )}
    </header>
  )
}
