import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Rückweg zur Tafel (Lehrraum, Etappe S8): Startet die Lehrkraft ein Spiel aus der Lehrraum-Tafel, trägt die Adresse
 * `?tafel=frei` bzw. `?tafel=<Kennung der Klasse>`. Dann zeigt die Beamer-Ansicht „‹ Tafel“, und „Spiel beenden“ führt
 * zurück. Die Adresse der Tafel entsteht nur hier aus der geprüften Kennung – nie wird eine Adresse übernommen.
 * Gemerkt wird die Kennung im sessionStorage (nur dieser Tab), damit sie auch nach einem Wechsel innerhalb von Quizzo gilt.
 */
const MERK = 'quizzo-zur-tafel'
const KENNUNG = /^(frei|[0-9a-f]{8,64})$/

export function tafelAdresse(tafel: string, basis = '/'): string | null {
  if (!KENNUNG.test(tafel)) return null
  return tafel === 'frei' ? `${basis}Lehrraum/#/tafel` : `${basis}Lehrraum/#/tafel?klasse=${tafel}`
}

/** Kennung aus der Adresse (und merken) oder die gemerkte dieses Tabs; null = nicht aus der Tafel gestartet */
export function rueckweg(aus: string | null): string | null {
  let tafel = aus && KENNUNG.test(aus) ? aus : null
  try {
    if (tafel) window.sessionStorage.setItem(MERK, tafel)
    else tafel = window.sessionStorage.getItem(MERK)
  } catch {
    /* ohne Speicher gilt nur die Adresse */
  }
  return tafel ? tafelAdresse(tafel) : null
}

export function useRueckweg(): string | null {
  const [suche] = useSearchParams()
  const tafel = suche.get('tafel')
  return useMemo(() => rueckweg(tafel), [tafel])
}

/**
 * Zurück zur Tafel: Der Tab wurde von der Tafel geöffnet und lässt sich deshalb schließen – dann ist die Tafel wieder
 * vorn, so wie sie verlassen wurde. Lässt der Browser das nicht zu, öffnet sich die Tafel in diesem Tab.
 */
export function zurTafel(adresse: string): void {
  try {
    window.sessionStorage.removeItem(MERK)
  } catch {
    /* egal */
  }
  window.close()
  window.setTimeout(() => window.location.assign(adresse), 300)
}
