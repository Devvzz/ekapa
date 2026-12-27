import { lessons, ofSubject } from '../content/lessons'
import { subjects } from '../content/subjects'
import { fold } from './answers'
import { allKeys, keyCards, type Card } from './cards'
import { hardId, isPassed, repair, stars, type State } from './progress'
import { random } from './random'

export interface Badge { name: string; info: string; have: number; need: number }
/** Everything is counted from the saved progress, so a badge can never be out of step with it. */
export function badges(s: State): Badge[] {
  const passed = lessons.filter(l => isPassed(s, l.id)), full = lessons.filter(l => { const r = s.lessons[l.id]; return r && stars(r.best, r.total) === 3 }).length
  const b = (name: string, info: string, have: number, need: number): Badge => ({ name, info, have: Math.min(have, need), need })
  return [
    b('Hapi i parë', 'Kalo një mësim', passed.length, 1), b('Në rrugë', 'Kalo 10 mësime', passed.length, 10),
    b('Nxënës i palodhur', 'Kalo 50 mësime', passed.length, 50), b('Mjeshtër', 'Kalo 150 mësime', passed.length, 150),
    b('Një javë', 'Mëso 7 ditë radhazi', s.best, 7), b('Një muaj', 'Mëso 30 ditë radhazi', s.best, 30),
    b('Pa asnjë gabim', 'Tre yje në 10 mësime', full, 10), b('Sfidues', 'Kalo 5 sfida', lessons.filter(l => isPassed(s, hardId(l.id))).length, 5),
    b('Kureshtar', 'Kalo një mësim në çdo lëndë', subjects.filter(x => passed.some(l => l.subject === x.id)).length, subjects.length),
    b('Kujtesë e fortë', 'Mëso mirë 50 kartela', Object.values(s.cards).filter(c => c[0] >= 3).length, 50),
    b('Gati për provim', 'Merr 80% në një provim prove', s.exams.reduce((a, x) => Math.max(a, Math.floor(100 * x.right / x.total)), 0), 80),
    b('Rrufe', 'Bëj 20 pikë te “60 sekonda”', s.games.sprint, 20),
  ]
}

const HEAD = 'MESO1.'
/** All progress as one line of plain letters, so it survives any chat or note app. Pages of books stay out: they would make it far too long. */
export const toCode = (s: State) => HEAD + btoa(Array.from(new TextEncoder().encode(JSON.stringify({ ...s, books: [] })), b => String.fromCharCode(b)).join(''))
/** Null when the code is damaged, cut off or something else. */
export function fromCode(code: string): State | null {
  const t = code.replace(/\s+/g, '')
  if (!t.startsWith(HEAD)) return null
  try {
    const o = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(t.slice(HEAD.length)), c => c.charCodeAt(0))))
    return o?.v === 1 ? repair(o) : null
  } catch { return null }
}

export interface Event { id: string; text: string; when: string; year: number }
/** The dated key facts of history. Years before our era are negative. */
export const events: Event[] = keyCards('histori').flatMap(c => {
  const old = /(\d+) p\.e\.s\./.exec(c.front), m = old ?? /(\d{3,4})(?!\d)/.exec(c.front)
  return m ? [{ id: c.id, text: c.back, when: c.front, year: old ? -Number(m[1]) : Number(m[1]) }] : []
})
/** Five events from five different years, mixed. */
export function timeline(seed: number, n = 5): Event[] {
  const r = random(seed), out: Event[] = []
  for (const e of r.shuffle(events)) if (out.length < n && !out.some(o => o.year === e.year)) out.push(e)
  const sorted = out.every((e, i) => !i || out[i - 1].year < e.year)
  return sorted ? out.reverse() : out
}

export function searchFacts(q: string): Card[] {
  const parts = fold(q).split(' ').filter(Boolean)
  return parts.length ? allKeys.filter(c => { const t = fold(c.front + ' ' + c.back); return parts.every(p => t.includes(p)) }) : []
}

/** Many own cards at once: one per line, with a tab, "=" or " - " in the middle. */
export function parseOwn(text: string): [string, string][] {
  return text.split(/\r?\n/).flatMap((l): [string, string][] => {
    const m = /^(.+?)(?:\t+|\s+=+>?\s+|\s+[-–—]\s+)(.+)$/.exec(l.trim())
    return m && m[1].trim() && m[2].trim() ? [[m[1].trim().slice(0, 200), m[2].trim().slice(0, 400)]] : []
  })
}

/** Lessons that did not go well: fewer than two stars, or with a question on the list of mistakes. */
export function weakLessons(s: State) {
  const bad = new Set(s.mistakes.filter(k => !k.startsWith('g:')).map(k => k.split(':')[1]))
  return subjects.flatMap(x => ofSubject(x.id)).filter(l => { const r = s.lessons[l.id]; return bad.has(l.id) || (r && stars(r.best, r.total) < 2) })
}
