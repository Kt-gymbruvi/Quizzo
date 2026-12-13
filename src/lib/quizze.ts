import { db } from './supabase.ts'
import { bereinigeFrage, type Frage } from './fragetypen.ts'
import { pfadeIn, raeumeMedienAuf } from './medien.ts'
import { pruefeOrdnung, type Ordnung } from './ordnung.ts'

export type QuizUebersicht = Ordnung & {
  id: string
  titel: string
  geaendert_am: string
  anzahlFragen: number
  /** früherer freier Ordner (Migration 008) – nur noch als Hinweis beim Einordnen */
  ordner: string | null
  /** zuletzt gespielt oder als Aufgabe verteilt */
  zuletztBenutzt: string | null
}

type QuizZeile = {
  id: string
  titel: string
  geaendert_am: string
  ordner?: string | null
  zuletzt_benutzt?: string | null
  fach?: string | null
  stufen?: string[] | null
  thema?: string | null
  fragen: { count: number }[] | null
}

export async function ladeQuizze(): Promise<QuizUebersicht[]> {
  const abfrage = (spalten: string) => db().from('quizze').select(spalten).order('geaendert_am', { ascending: false })
  let { data, error } = await abfrage('id, titel, geaendert_am, ordner, zuletzt_benutzt, fach, stufen, thema, fragen(count)')
  // Datenbank noch ohne Migration 025 (Fach/Jahrgang/Thema) bzw. 008 (Ordner): ohne die neuen Spalten laden
  if (error && /fach|stufen|thema/.test(error.message ?? '')) ({ data, error } = await abfrage('id, titel, geaendert_am, ordner, zuletzt_benutzt, fragen(count)'))
  if (error && /ordner|zuletzt_benutzt/.test(error.message ?? '')) ({ data, error } = await abfrage('id, titel, geaendert_am, fragen(count)'))
  if (error) throw error
  return ((data ?? []) as unknown as QuizZeile[]).map((q) => ({
    id: q.id,
    titel: q.titel,
    geaendert_am: q.geaendert_am,
    anzahlFragen: q.fragen?.[0]?.count ?? 0,
    ordner: q.ordner ?? null,
    zuletztBenutzt: q.zuletzt_benutzt ?? null,
    fach: q.fach ?? null,
    stufen: q.stufen ?? [],
    thema: q.thema ?? null,
  }))
}

/** Quiz einordnen (Fach, Jahrgänge, Thema). Das Änderungsdatum bleibt. Liefert die bereinigte Ordnung. */
export async function ordneQuizEin(id: string, ordnung: Ordnung): Promise<Ordnung> {
  const o = pruefeOrdnung(ordnung)
  const { error } = await db().from('quizze').update({ fach: o.fach, stufen: o.stufen, thema: o.thema }).eq('id', id)
  if (error) {
    if (/fach|stufen|thema/.test(error.message ?? ''))
      throw new Error('Die Datenbank kennt Fach, Jahrgang und Thema noch nicht – bitte Migration 025 im Supabase SQL Editor ausführen.')
    throw error
  }
  return o
}

/** Merkt sich „zuletzt benutzt“ (zum Sortieren). Fehler sind egal. */
export async function merkeBenutzt(id: string) {
  try {
    await db().from('quizze').update({ zuletzt_benutzt: new Date().toISOString() }).eq('id', id)
  } catch {
    /* nur eine Komfortfunktion */
  }
}

export async function ladeQuiz(id: string): Promise<{ titel: string; fragen: Frage[] }> {
  const abfrage = (spalten: string) =>
    db().from('quizze').select(`titel, fragen(${spalten})`).eq('id', id).order('position', { referencedTable: 'fragen' }).single()
  let { data, error } = await abfrage('position, typ, text, inhalt, zeitlimit, punkte, medium, schwierigkeit')
  // Datenbank noch ohne Migration 010 (Schwierigkeit): ohne die neue Spalte laden
  if (error && /schwierigkeit/.test(error.message ?? '')) ({ data, error } = await abfrage('position, typ, text, inhalt, zeitlimit, punkte, medium'))
  if (error) throw error
  const quiz = data as unknown as { titel: string; fragen: (Frage & { position: number })[] }
  return {
    titel: quiz.titel,
    fragen: quiz.fragen.map(
      ({ typ, text, inhalt, zeitlimit, punkte, medium, schwierigkeit }) =>
        ({ typ, text, inhalt, zeitlimit, punkte, ...(medium ? { medium } : {}), ...(schwierigkeit ? { schwierigkeit } : {}) }) as Frage,
    ),
  }
}

/** Speichert Titel und alle Fragen in einem Schritt (bereinigt). Liefert die Quiz-ID. */
export async function speichereQuiz(id: string | null, titel: string, fragen: Frage[]): Promise<string> {
  const { data, error } = await db().rpc('quiz_speichern', {
    p_id: id,
    p_titel: titel.trim(),
    p_fragen: fragen.map(bereinigeFrage),
  })
  if (error) throw error
  return data as string
}

/** Löscht das Quiz samt Fragen und danach die nicht mehr verwendeten Mediendateien. */
export async function loescheQuiz(id: string): Promise<void> {
  const { data } = await db().from('fragen').select('typ, medium, inhalt').eq('quiz_id', id)
  const pfade = pfadeIn((data ?? []) as Pick<Frage, 'typ' | 'medium' | 'inhalt'>[])
  const { error } = await db().from('quizze').delete().eq('id', id)
  if (error) throw error
  if (pfade.length) await raeumeMedienAuf(pfade)
}
