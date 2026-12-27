// Everything the app may ask the AI for. The browser sends only the name of a job and its parts; on our own server the
// request text is put together there. So nobody can use the server for anything but these jobs.
import * as book from './bookprompts'
import type { Mode } from './progress'
import * as sample from './sample'

type Raw = Record<string, unknown>
const text = (x: unknown, max: number) => (typeof x === 'string' ? x.slice(0, max) : '')
const grade = (x: unknown) => (Number.isInteger(x) && (x as number) >= 6 && (x as number) <= 12 ? (x as number) : null)
const one = <T extends string>(x: unknown, all: readonly T[]): T => (all.includes(x as T) ? (x as T) : all[0])
const int = (x: unknown, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(x)) || min))
const list = (x: unknown, n: number) => (Array.isArray(x) ? x.slice(-n) : [])
const talk = (x: unknown, n: number) => list(x, n).map((t: any) => ({ me: text(t?.me, 2000), ai: text(t?.ai, 3000) }))
const mode = (x: unknown) => one<Mode>(x, ['explain', 'hint', 'check'])

const MATERIAL = 30_000
const from = (p: Raw) => ({ text: text(p.text, MATERIAL), grade: grade(p.grade) })

export interface Job {
  /** Which daily count it belongs to. Reading comes before the real work and has its own, wider count. */
  kind: 'read' | 'photos' | 'followups'
  /** The most pictures it takes. */
  images: number
  /** May take a few minutes. */
  long: boolean
  /** Parts that must not be empty. */
  need: string[]
  /** Clips every part to its allowed size and form, whatever was sent. */
  clean: (p: Raw) => Raw
  prompt: (p: any) => string
}
const job = <P extends Raw>(kind: Job['kind'], need: (keyof P & string)[], clean: (p: Raw) => P, prompt: (p: P) => string, o: { images?: number; long?: boolean } = {}): Job =>
  ({ kind, need, clean, prompt, images: o.images ?? 0, long: o.long ?? false })
const long = { long: true }
const test = (exam: boolean) => job('followups', ['text'], p => ({ ...from(p), count: int(p.count, 3, 30), hard: p.hard === true, exam, not: list(p.not, 60).map(x => text(x, 200)) }), book.testPrompt, long)

export const jobs = {
  'read photo': job('read', [], p => ({ mode: mode(p.mode) }), p => sample.readPrompt(p.mode, null), { images: 1 }),
  'read text': job('read', ['text'], p => ({ mode: mode(p.mode), text: text(p.text, 3000) }), p => sample.readPrompt(p.mode, p.text)),
  solve: job('photos', ['exercise'], p => ({ exercise: text(p.exercise, 3000), work: text(p.work, 3000), mode: mode(p.mode), grade: grade(p.grade), image: p.image === true, again: p.again === true }), sample.solvePrompt, { images: 1 }),
  'simpler step': job('followups', ['exercise'], p => { const s = (p.step ?? {}) as Raw; return { exercise: text(p.exercise, 3000), step: { title: text(s.title, 200), text: text(s.text, 3000) }, grade: grade(p.grade) } }, sample.simplerPrompt),
  similar: job('followups', ['exercise'], p => ({ exercise: text(p.exercise, 3000), grade: grade(p.grade) }), sample.similarPrompt),
  essay: job('photos', ['text'], p => ({ topic: text(p.topic, 500), text: text(p.text, 8000), grade: grade(p.grade) }), sample.essayPrompt),
  tutor: job('followups', ['question'], p => ({ about: text(p.about, 12_000), talk: talk(p.talk, 4), question: text(p.question, 2000), grade: grade(p.grade) }), sample.tutorPrompt),
  'study set': job('followups', ['text'], from, sample.setPrompt, long),
  'read notes': job('photos', ['text'], p => ({ grade: grade(p.grade), text: text(p.text, MATERIAL) }), p => book.pagesPrompt({ ...p, count: 0, part: 1, parts: 1 }), long),
  'read pages': job('photos', [], p => ({ grade: grade(p.grade), count: int(p.count, 1, 20), part: int(p.part, 1, 20), parts: int(p.parts, 1, 20) }), p => book.pagesPrompt({ ...p, text: null }), { images: 3, long: true }),
  'explain book': job('followups', ['text'], p => ({ ...from(p), level: one(p.level, ['klase', 'lehte', 'thelle'] as const) }), book.explainPrompt, long),
  'mind map': job('followups', ['text'], from, book.mapPrompt, long),
  'cornell notes': job('followups', ['text'], from, book.notesPrompt, long),
  'memory tricks': job('followups', ['text'], from, book.tricksPrompt, long),
  'book quiz': test(false),
  'book test': test(true),
  feedback: job('followups', ['text', 'mine'], p => ({ ...from(p), mine: text(p.mine, 10_000), how: one(p.how, ['kujto', 'mesues'] as const) }), book.feedbackPrompt, long),
  questions: job('followups', ['text'], p => ({ ...from(p), talk: talk(p.talk, 10), answer: text(p.answer, 3000) }), book.talkPrompt, long),
} satisfies Record<string, Job>
export type JobName = keyof typeof jobs

/** The request text for the AI. */
export const promptOf = (name: JobName, params: object) => { const j: Job = jobs[name]; return j.prompt(j.clean(params as Raw)) }

/** The cleaned parts of a request from outside, or null when it is not a job of this app. */
export function readJob(name: unknown, params: unknown, pictures: number): { name: JobName; job: Job; params: Raw } | null {
  if (typeof name !== 'string' || !Object.hasOwn(jobs, name) || !params || typeof params !== 'object' || Array.isArray(params)) return null
  const j: Job = jobs[name as JobName], p = j.clean(params as Raw)
  if (pictures > j.images || j.need.some(k => !String(p[k] ?? '').trim())) return null
  if ((name === 'read photo' || name === 'read pages') && !pictures) return null
  if (name === 'read pages') p.count = pictures
  if (name === 'solve') p.image = pictures > 0
  return { name: name as JobName, job: j, params: p }
}
