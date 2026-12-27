import { byId, lessons, ofSubject } from '../content/lessons'
import { subjects } from '../content/subjects'
import type { Lesson } from '../content/types'
import { solution } from './grade'
import { addDays, markDay, type State } from './progress'
import { seedOf } from './random'

/** A flashcard. `key`: one of the most important facts of a subject, written by hand in content/kartela/. */
export interface Card { id: string; front: string; back: string; hint?: string; more?: string; topic: string; subject?: string; lesson?: string; key?: boolean }

const files = import.meta.glob('../content/kartela/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
/** The id comes from the text of the front, so moving a card in the file does not lose what the student learned. */
const hash = (s: string) => seedOf(s).toString(36)

/** "# Topic", then one "front => back" per line. */
export function parseCards(subject: string, src: string): Card[] {
  let topic = ''
  return src.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('//')).flatMap((l, n) => {
    if (l.startsWith('# ')) { topic = l.slice(2).trim(); return [] }
    const at = l.indexOf(' => ')
    if (at < 1 || !topic) throw new Error(`kartela/${subject}.txt, line ${n + 1}: cannot read "${l.slice(0, 40)}"`)
    const front = l.slice(0, at).trim()
    return [{ id: `k:${subject}:${hash(front)}`, front, back: l.slice(at + 4).trim(), topic, subject, key: true }]
  })
}
const keys = new Map(subjects.map(s => [s.id, parseCards(s.id, files[`../content/kartela/${s.id}.txt`] ?? '')]))
export const keyCards = (subject: string) => keys.get(subject) ?? []
export const allKeys = [...keys.values()].flat()

/** Questions that make sense without their choices. "Which of these…" does not. */
const alone = /^(Kush|Kur|Ku|Pse|Sa|Çfarë|Si|Nga|What|Why|When|Where|How) [^:]*\?$/
/** Asks about the choices or about something shown above it. */
const needsMore = /(këto|këta|këtij|kësaj|këtë|këtu|mësipërm|sipër|nga të|NUK|\*\*nuk\*\*|these|this)/

/** The cards of a lesson are made from its own questions, so they are never out of step with it. */
export function lessonCards(l: Lesson): Card[] {
  const out: Card[] = [], seen = new Set<string>()
  const add = (front: string, back: string, more?: string, hint?: string) => {
    if (seen.has(front)) return
    seen.add(front); out.push({ id: `c:${l.id}:${hash(front)}`, front, back, ...(more && { more }), ...(hint && { hint }), topic: l.title, subject: l.subject, lesson: l.id })
  }
  add(l.title, l.rule, undefined, 'Çfarë duhet mbajtur mend?')
  for (const q of [...l.quiz, ...l.hard]) {
    if (q.text) continue
    if (q.type === 'match') { if (!q.numeric) for (const [a, b] of q.pairs) add(a, b, undefined, q.q) }
    else if (!needsMore.test(q.q) && (q.type === 'input' || alone.test(q.q))) add(q.q, solution(q), q.why)
  }
  return out
}

const made = new Map<string, Card[]>()
const ofLesson = (l: Lesson) => { let c = made.get(l.id); if (!c) made.set(l.id, c = lessonCards(l)); return c }
export const subjectCards = (subject: string) => [...keyCards(subject), ...ofSubject(subject).flatMap(ofLesson)]

export function cardOf(id: string, s: State): Card | undefined {
  const [kind, a] = id.split(':')
  if (kind === 'k') return keyCards(a).find(c => c.id === id)
  if (kind === 'c') { const l = byId(a); return l && ofLesson(l).find(c => c.id === id) }
  const own = kind === 'm' ? s.own.find(c => c.id === id) : undefined
  if (own) return { ...own, topic: 'Kartelat e mia' }
  const set = kind === 's' ? s.sets.find(x => x.id === a) : undefined, card = set?.cards[Number(id.split(':')[2])]
  return set && card && { id, front: card[0], back: card[1], topic: set.title }
}

/** Every deck has an address: "sot", "te-mia", "l-<lesson>", "s-<subject>", "k-<subject>" (key facts only) or "g-<set>". */
export function deck(name: string, s: State, today: string): { title: string; cards: Card[]; back: string } | null {
  const kind = name.slice(0, 2), id = name.slice(2), subject = subjects.find(x => x.id === id)
  const some = (ids: string[]) => ids.map(x => cardOf(x, s)).filter((c): c is Card => !!c)
  if (name === 'sot') return { title: 'Kartelat për sot', cards: some(dueIds(s, today)), back: 'perserit' }
  if (name === 'te-mia') return { title: 'Kartelat e mia', cards: some(s.own.map(c => c.id)), back: 'kartelat-e-mia' }
  if (kind === 'l-') { const l = byId(id); return l ? { title: l.title, cards: ofLesson(l), back: l.id } : null }
  if (kind === 'k-') return subject ? { title: `${subject.name}: më e rëndësishmja`, cards: keyCards(id), back: 'permbledhje-' + id } : null
  if (kind === 's-') return subject ? { title: subject.name, cards: subjectCards(id), back: 'lenda-' + id } : null
  const set = kind === 'g-' ? s.sets.find(x => x.id === id) : undefined
  return set ? { title: set.title, cards: some(set.cards.map((_, i) => `s:${id}:${i}`)), back: 'set-' + id } : null
}

// Spaced repetition with boxes: every "I knew it" moves the card one box up, and it returns after a longer pause.
export const PAUSE = [0, 1, 3, 7, 16, 35, 90]
export type Grade = 'again' | 'hard' | 'good'

export const isDue = (s: State, id: string, today: string) => { const c = s.cards[id]; return !!c && c[1] <= today }
export const dueIds = (s: State, today: string) => Object.keys(s.cards).filter(id => isDue(s, id, today) && cardOf(id, s)).sort((a, b) => (s.cards[a][1] < s.cards[b][1] ? -1 : 1))
export const learned = (s: State, cards: Card[]) => cards.filter(c => (s.cards[c.id]?.[0] ?? 0) >= 3).length

export function rate(s: State, id: string, g: Grade, today: string): State {
  const old = s.cards[id]
  // Looking at a card before its day is fine, but it does not move it up faster.
  if (old && old[1] > today && g === 'good') return s
  const box = g === 'again' ? 0 : g === 'hard' ? Math.max(1, old?.[0] ?? 0) : Math.min(PAUSE.length - 1, (old?.[0] ?? 0) + 1)
  const pause = g === 'hard' ? 1 : PAUSE[box]
  return { ...s, points: s.points + (g === 'good' ? 1 : 0), cards: { ...s.cards, [id]: [box, addDays(today, pause)] } }
}
/** When the card would come back after "I knew it". */
export const nextDay = (s: State, id: string, today: string) => rate(s, id, 'good', today).cards[id][1]
/** A short session counts as a learning day, a single card does not. */
export const finishCards = (s: State, known: number, today: string) => (known >= 5 ? markDay(s, today) : s)

export const SESSION = 15
/** What to show now: first the cards whose day has come, then new ones, at most 15. */
export function session(cards: Card[], s: State, today: string, all = false): Card[] {
  const due = cards.filter(c => isDue(s, c.id, today)), fresh = cards.filter(c => !s.cards[c.id])
  return (all ? cards : [...due, ...fresh]).slice(0, SESSION)
}

/** Six pairs with short texts for the matching game; no two may look alike. */
export function pairsFor(subject: string, shuffle: <T>(l: readonly T[]) => T[], n = 6): Card[] {
  const out: Card[] = []
  for (const c of shuffle(keyCards(subject)))
    if (out.length < n && c.front.length <= 44 && c.back.length <= 44 && !out.some(o => o.back === c.back || o.front === c.front)) out.push(c)
  return out
}
export const cardCount = () => allKeys.length + lessons.reduce((a, l) => a + ofLesson(l).length, 0)
