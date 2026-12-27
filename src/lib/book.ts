// "Nga libri im": pages of the student's own book, and what each learning technique makes from them.
// The clean… functions accept the AI's reply as well as what was saved earlier, so nothing half-made reaches the screen.
import type { Choice, Input } from '../content/types'
import { random, seedOf } from './random'

export type Tech = 'shpjego' | 'harta' | 'kornell' | 'truke' | 'kartela' | 'kuiz' | 'provim' | 'kujto' | 'mesues' | 'bisede'
export type Kind = 'kuptoj' | 'mbaj' | 'provoj'
export const techs: { id: Tech; name: string; info: string; why: string; kind: Kind }[] = [
  { id: 'shpjego', name: 'Shpjegoma', info: 'Hap pas hapi, me pyetje të vogla', why: 'E merr temën pjesë pas pjese. Pas çdo pjese një pyetje të tregon a e kuptove.', kind: 'kuptoj' },
  { id: 'harta', name: 'Harta e temës', info: 'E gjithë tema në një pamje', why: 'Sheh si lidhen idetë me njëra-tjetrën, para se të mësosh hollësitë.', kind: 'kuptoj' },
  { id: 'bisede', name: 'Mëso me pyetje', info: 'Ndihmësi pyet, ti mendon', why: 'Ndihmësi nuk ta jep përgjigjen. Të çon te ajo me pyetje të shkurtra.', kind: 'kuptoj' },
  { id: 'kornell', name: 'Shënime Kornell', info: 'Pyetja majtas, shënimi djathtas', why: 'Fshih anën e djathtë dhe përgjigju me kujtesë. Në fund lexo përmbledhjen.', kind: 'mbaj' },
  { id: 'truke', name: 'Truke kujtese', info: 'Fjalë, figura dhe krahasime', why: 'Një figurë e çuditshme ose një fjali me shkronjat e para ngjitet më mirë se një listë.', kind: 'mbaj' },
  { id: 'kartela', name: 'Kartela', info: 'Kthehen në ditën e duhur', why: 'Çdo kartelë kthehet pak para se ta harrosh.', kind: 'mbaj' },
  { id: 'kuiz', name: 'Kuiz', info: 'Me shpjegim pas çdo pyetjeje', why: 'Të kujtosh diçka vetë e forcon kujtesën më shumë sesa ta lexosh përsëri.', kind: 'provoj' },
  { id: 'provim', name: 'Provim', info: 'Me kohë dhe notë në fund', why: 'Si në klasë: pa ndihmë dhe me orë. Përgjigjet i sheh vetëm në fund.', kind: 'provoj' },
  { id: 'kujto', name: 'Kujto pa parë', info: 'Shkruaj gjithçka që mban mend', why: 'Mbylle librin dhe shkruaj. Pastaj sheh çfarë të mungon.', kind: 'provoj' },
  { id: 'mesues', name: 'Ti je mësuesi', info: 'Shpjegoje me fjalët e tua', why: 'Nëse mund t’ia shpjegosh një fëmije, e ke kuptuar. Kjo quhet teknika Fejnman.', kind: 'provoj' },
]
export const techOf = (id: string) => techs.find(t => t.id === id)

/** Ready-made orders, for students who do not know where to begin. */
export const paths: { id: string; name: string; steps: Tech[] }[] = [
  { id: 'kuptoj', name: 'Dua ta kuptoj', steps: ['shpjego', 'harta', 'bisede', 'mesues'] },
  { id: 'gjate', name: 'Dua ta mbaj mend gjatë', steps: ['shpjego', 'kartela', 'truke', 'kujto'] },
  { id: 'neser', name: 'Kam provim nesër', steps: ['kornell', 'kuiz', 'kujto', 'provim'] },
]

export type Level = 'lehte' | 'klase' | 'thelle'
export const levels: [Level, string][] = [['lehte', 'Shumë thjesht'], ['klase', 'Si në klasë'], ['thelle', 'Në thellësi']]
export type Ask = Choice | Input
export interface Explain { level: Level; parts: { title: string; text: string; ask: Ask | null }[] }
export interface Mindmap { center: string; branches: { name: string; items: string[] }[] }
export interface Notes { rows: { cue: string; note: string }[]; summary: string }
export interface Trick { what: string; trick: string; how: string }
export interface Test { questions: Ask[]; minutes: number }
export interface Made { shpjego?: Explain; harta?: Mindmap; kornell?: Notes; truke?: Trick[]; kuiz?: Ask[]; provim?: Test }
export interface Book {
  id: string; at: number; title: string; about: string; topics: string[]
  /** What the pages teach, as notes. The pictures themselves are never kept. */
  text: string; exercises: string[]; pages: number; example?: boolean
  made: Made
  /** The flashcards made from it, see StudySet. */
  set?: string
  done: Tech[]
  /** The order the student chose, see paths. */
  path?: string
  best: { kuiz?: [number, number]; provim?: [number, number] }
}
export const BOOKS_MAX = 20, PAGES_MAX = 10, TEXT_MAX = 30_000, PASTE_MAX = 20_000
/** Pages sent to the AI at once. More would make the notes too short. */
export const CHUNK = 3

const str = (x: unknown, max = 3000) => (typeof x === 'string' ? x.trim().slice(0, max) : typeof x === 'number' ? String(x) : '')
const list = (x: unknown): any[] => (Array.isArray(x) ? x : [])
const words = (x: unknown, n: number, max: number) => [...new Set(list(x).map(y => str(y, max)).filter(Boolean))].slice(0, n)

/** From the AI: {q, right, wrong, why} or {q, answer, also, why}. From the device: a finished question. */
export function cleanAsk(x: any): Ask | null {
  const q = str(x?.q, 500), why = str(x?.why, 800)
  if (!q) return null
  if (Array.isArray(x.options)) {
    const options = x.options.map((o: unknown) => str(o, 300))
    return options.length > 1 && options.every(Boolean) && Number.isInteger(x.right) && options[x.right] ? { type: 'choice', q, why, options, right: x.right } : null
  }
  if (Array.isArray(x.wrong)) {
    const right = str(x.right, 300), wrong = words(x.wrong, 9, 300).filter(o => o.toLowerCase() !== right.toLowerCase()).slice(0, 3)
    if (!right || wrong.length < 2) return null
    // The AI likes to put the right one first.
    const options = random(seedOf(q)).shuffle([right, ...wrong])
    return { type: 'choice', q, why, options, right: options.indexOf(right) }
  }
  const answer = str(x.answer, 80)
  if (!answer) return null
  const plain = /^[−-]?\d+(?:[.,]\d+)?(?:\/\d+)?$/.test(answer)
  return { type: 'input', q, why, answer, ...(!plain && { words: true, also: words(x.also, 6, 80) }) }
}
export function cleanAsks(x: unknown, max = 20): Ask[] {
  const out: Ask[] = []
  for (const y of list(x)) { const a = cleanAsk(y); if (a && !out.some(o => o.q === a.q)) out.push(a) }
  return out.slice(0, max)
}

export function cleanExplain(o: any, level: Level = 'klase'): Explain | null {
  const parts = list(o?.parts).map(p => ({ title: str(p?.title, 120), text: str(p?.text, 4000), ask: p?.ask ? cleanAsk(p.ask) : null })).filter(p => p.title && p.text).slice(0, 12)
  return parts.length ? { level: levels.some(l => l[0] === o.level) ? o.level : level, parts } : null
}
export function cleanMap(o: any): Mindmap | null {
  const branches = list(o?.branches).map(b => ({ name: str(b?.name, 80), items: words(b?.items, 7, 160) })).filter(b => b.name && b.items.length).slice(0, 8)
  return branches.length > 1 && str(o.center) ? { center: str(o.center, 80), branches } : null
}
export function cleanNotes(o: any): Notes | null {
  const rows = list(o?.rows).map(r => ({ cue: str(r?.cue, 200), note: str(r?.note, 800) })).filter(r => r.cue && r.note).slice(0, 16)
  return rows.length > 1 && str(o.summary) ? { rows, summary: str(o.summary, 1500) } : null
}
export function cleanTricks(x: unknown): Trick[] | null {
  const out = list(x).map(t => ({ what: str(t?.what, 200), trick: str(t?.trick, 400), how: str(t?.how, 600) })).filter(t => t.what && t.trick).slice(0, 10)
  return out.length ? out : null
}
export function cleanMade(o: any): Made {
  const made: Made = {}
  const shpjego = cleanExplain(o?.shpjego), harta = cleanMap(o?.harta), kornell = cleanNotes(o?.kornell), truke = cleanTricks(o?.truke), kuiz = cleanAsks(o?.kuiz), questions = cleanAsks(o?.provim?.questions)
  if (shpjego) made.shpjego = shpjego
  if (harta) made.harta = harta
  if (kornell) made.kornell = kornell
  if (truke) made.truke = truke
  if (kuiz.length) made.kuiz = kuiz
  if (questions.length) made.provim = { questions, minutes: minutesFor(questions.length) }
  return made
}
export const minutesFor = (n: number) => Math.max(5, Math.ceil(n * 1.5))

const score = (x: unknown): [number, number] | undefined => (Array.isArray(x) && Number.isInteger(x[0]) && Number.isInteger(x[1]) && x[1] > 0 && x[0] >= 0 && x[0] <= x[1] ? [x[0], x[1]] : undefined)
/** Saved books, repaired. */
export function cleanBooks(x: unknown): Book[] {
  return list(x).filter(b => b && /^[a-z0-9]+$/.test(str(b.id)) && str(b.title) && str(b.text)).map(b => {
    const kuiz = score(b.best?.kuiz), provim = score(b.best?.provim)
    return {
      id: b.id, at: typeof b.at === 'number' ? b.at : 0, title: str(b.title, 100), about: str(b.about, 1000), topics: words(b.topics, 8, 80), text: str(b.text, TEXT_MAX), exercises: words(b.exercises, 20, 2000),
      pages: Number.isInteger(b.pages) && b.pages > 0 ? b.pages : 0, made: cleanMade(b.made), done: techs.map(t => t.id).filter(t => list(b.done).includes(t)),
      best: { ...(kuiz && { kuiz }), ...(provim && { provim }) }, ...(str(b.set) && { set: b.set }), ...(paths.some(p => p.id === b.path) && { path: b.path }), ...(b.example === true && { example: true }),
    }
  }).slice(0, BOOKS_MAX)
}

export interface Pages { title: string; about: string; topics: string[]; text: string; exercises: string[] }
/** Several replies, each about a few pages, become one text in the order of the pages. */
export function joinPages(l: Pages[]): Pages {
  return {
    title: l[0].title, about: l.map(p => p.about).filter(Boolean).join(' ').slice(0, 1000), topics: [...new Set(l.flatMap(p => p.topics))].slice(0, 8),
    text: l.map(p => p.text).join('\n\n').slice(0, TEXT_MAX), exercises: [...new Set(l.flatMap(p => p.exercises))].slice(0, 20),
  }
}

export interface Feedback { covered: string[]; missing: string[]; wrong: { said: string; right: string }[]; tip: string }
export const cleanFeedback = (o: any): Feedback | null => {
  const f = { covered: words(o?.covered, 12, 400), missing: words(o?.missing, 12, 400), wrong: list(o?.wrong).map(w => ({ said: str(w?.said, 400), right: str(w?.right, 600) })).filter(w => w.said && w.right).slice(0, 8), tip: str(o?.tip, 600) }
  return f.covered.length + f.missing.length + f.wrong.length ? f : null
}

/** The mark of an Albanian school, 4 to 10, as teachers usually spread the points. */
export const markOf = (right: number, total: number) => { const p = 100 * right / total; return p >= 90 ? 10 : p >= 80 ? 9 : p >= 70 ? 8 : p >= 60 ? 7 : p >= 50 ? 6 : p >= 40 ? 5 : 4 }

/** "3-7" typed as two numbers: always in order, inside the book and at most PAGES_MAX pages. */
export function pageRange(from: number, to: number, pages: number, room = PAGES_MAX): number[] {
  const inside = (n: number) => Math.min(pages, Math.max(1, Math.round(n) || 1)), a = inside(from), b = Math.max(a, inside(to))
  return Array.from({ length: Math.min(b - a + 1, room) }, (_, i) => a + i)
}
export const chunks = <T>(l: T[], n = CHUNK): T[][] => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, (i + 1) * n))
