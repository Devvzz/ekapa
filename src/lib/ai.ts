import { near, tryEvaluate } from './calc'
import { AiError } from './errors'
import { jobs, promptOf, type JobName } from './jobs'
import { log } from './log'
import { askServer, hasServer } from './server'
import { getDebug } from './store'
import type { Mode, More, Step, StudySet } from './progress'
import { random, seedOf } from './random'
import * as sample from './sample'

export { AiError, type AiCode } from './errors'

export type ReadResult =
  | { status: 'ok'; exercises: string[]; work: string; unsure: string[] }
  | { status: 'unclear' | 'none' | 'danger' }
export interface Solution {
  hint: string; steps: Step[]; answer: string; more: More
  verdict: 'right' | 'wrong' | 'unfinished' | null
  /** yes: our calculator agrees. no: it disagrees. unknown: nothing to calculate. */
  checked: 'yes' | 'no' | 'unknown'
}
export interface Advice { good: string; better: string[]; language: string[] }
export interface Extra { q: string; answer: string; why: string }

/** One way to reach the AI: the claude.ai page, or our own server. */
interface Engine { maxImages: number; run: (job: JobName, params: object, images: Blob[], long: boolean, signal: AbortSignal) => Promise<string> }
interface SampleFn {
  (input: string, opts?: object): Promise<{ text: string; truncated?: boolean }>
  limits?: () => Promise<{ images?: { maxCount?: number } }>
}
declare global { interface Window { claude?: { use(name: string): Promise<any> } } }

async function claudePage(): Promise<Engine | null> {
  if (!window.claude?.use) return null
  let fn: SampleFn | null = null
  try { fn = await window.claude.use('sample') } catch { /* not allowed on this page */ }
  if (!fn) return null
  const sample = fn
  let images: { maxCount?: number } | undefined = {}
  try { if (sample.limits) images = (await sample.limits()).images } catch { /* asked again with the picture */ }
  return {
    maxImages: images ? images.maxCount ?? 20 : 0,
    async run(job, params, pictures, _long, signal) {
      if (pictures.length && !images) throw new AiError('missing')
      try {
        const r = await sample(promptOf(job, params), { signal, modelTier: 'default', cache: false, ...(pictures.length ? { images: pictures } : {}) })
        if (r.truncated) throw new AiError('cut')
        return r.text
      } catch (e: any) {
        if (e?.code === 'rate_limited') throw new AiError('busy')
        if (e?.code === 'not_granted') throw new AiError('denied')
        throw e
      }
    },
  }
}
let engine: Promise<Engine | null> | null = null
/** The live AI, or null where this page cannot reach it. */
export function liveAi(): Promise<Engine | null> {
  engine ??= claudePage().then(x => x ?? (hasServer ? { maxImages: 3, run: askServer } : null))
  return engine
}

export interface AiStat { at: number; job: string; ms: number; ok: boolean; tokens: number; example: boolean }
export const stats: AiStat[] = []

const wait = (ms: number, signal: AbortSignal) => new Promise<void>((ok, no) => {
  const t = setTimeout(ok, ms)
  signal.addEventListener('abort', () => { clearTimeout(t); no(new AiError('stopped')) }, { once: true })
})

const LIMIT_MS = 120_000, LONG_MS = 280_000

/** `params`: what the job needs, see lib/jobs. `image`: one picture or several, in the order of the pages. */
export async function ask(job: JobName, params: object, example: string, signal: AbortSignal, image?: Blob | Blob[] | null): Promise<string> {
  const d = getDebug(), images = image ? [image].flat() : [], long = jobs[job].long
  const start = performance.now()
  let ok = false, out = '', practice = d.practice
  try {
    if (d.offline || navigator.onLine === false) throw new AiError('offline')
    if (d.slow) await wait(6000, signal)
    if (d.down) throw new AiError('down')
    if (practice) { await wait(350, signal); out = example }
    else {
      const ai = await Promise.race([liveAi(), wait(15_000, signal).then(() => null)])
      if (!ai) throw new AiError('missing')
      const stop = new AbortController()
      const onStop = () => stop.abort()
      signal.addEventListener('abort', onStop, { once: true })
      let late = false
      const timer = setTimeout(() => { late = true; stop.abort() }, long ? LONG_MS : LIMIT_MS)
      try { out = await ai.run(job, params, images, long, stop.signal) } catch (e: any) {
        if (signal.aborted) throw new AiError('stopped')
        if (late) throw new AiError('slow')
        if (e instanceof AiError) throw e
        log('error', `AI ${job}: ${e?.code ?? ''} ${e?.message ?? e}`)
        throw new AiError('down')
      } finally { clearTimeout(timer); signal.removeEventListener('abort', onStop) }
    }
    if (d.cut) out = out.slice(0, Math.floor(out.length / 2))
    if (signal.aborted) throw new AiError('stopped')
    ok = true
    return out
  } finally {
    const ms = Math.round(performance.now() - start)
    // Tokens are a rough guess from the text length; a photo is counted as 2,000.
    const tokens = Math.round((promptOf(job, params).length + out.length) / 3) + 2000 * images.length
    stats.unshift({ at: Date.now(), job, ms, ok, tokens, example: practice })
    stats.length = Math.min(stats.length, 30)
    log('ai', `${job}: ${ok ? 'ok' : 'failed'} in ${ms} ms${practice ? ' (example)' : ''}`)
  }
}

/** Finds the JSON object in a reply, also inside a code block or after a sentence. */
export function parseObject(text: string): Record<string, unknown> {
  const a = text.indexOf('{'), b = text.lastIndexOf('}')
  if (a < 0 || b <= a) throw new AiError(a >= 0 ? 'cut' : 'bad')
  try {
    const v = JSON.parse(text.slice(a, b + 1))
    if (v && typeof v === 'object' && !Array.isArray(v)) return v
  } catch { /* below */ }
  throw new AiError('bad')
}
const str = (x: unknown, max = 3000) => (typeof x === 'string' ? x.trim().slice(0, max) : '')
const list = (x: unknown) => (Array.isArray(x) ? x : [])

export function toRead(text: string): ReadResult {
  const o = parseObject(text)
  const s = str(o.status).toLowerCase()
  if (s === 'unclear' || s === 'none' || s === 'danger') return { status: s }
  const exercises = list(o.exercises).map(x => str(x)).filter(Boolean).slice(0, 12)
  if (s !== 'ok' || !exercises.length) throw new AiError('bad')
  return { status: 'ok', exercises, work: str(o.work), unsure: list(o.unsure).map(x => str(x, 200)).filter(Boolean).slice(0, 4) }
}

export function toSolution(text: string, mode: Mode): Solution {
  const o = parseObject(text)
  const steps = list(o.steps).map((x: any) => ({ title: str(x?.title, 120), text: str(x?.text) })).filter(x => x.text).slice(0, 15)
  const answer = str(o.answer)
  if (!steps.length || !answer) throw new AiError('bad')
  // Every calculation is repeated by our own calculator. One that does not fit is enough for a doubt.
  const found = [...list(o.checks), o.check].slice(0, 6).flatMap((c: any) => {
    const x = tryEvaluate(str(c?.expression, 200)), y = tryEvaluate(String(c?.value ?? ''))
    return x === null || y === null ? [] : [near(x, y) || Math.abs(x - y) < 0.006]
  })
  const v = str(o.verdict).toLowerCase(), q = (o.ask ?? {}) as Record<string, unknown>
  return {
    hint: str(o.hint) || steps[0].text, steps, answer,
    verdict: mode === 'check' && (v === 'right' || v === 'wrong' || v === 'unfinished') ? v : null,
    checked: !found.length ? 'unknown' : found.every(Boolean) ? 'yes' : 'no',
    more: { idea: str(o.idea, 800), proof: str(o.proof, 800), trap: str(o.trap, 800), ask: str(q.q, 400) && str(q.a, 800) ? { q: str(q.q, 400), a: str(q.a, 800) } : null },
  }
}

export function toExtras(text: string): Extra[] {
  const out = list(parseObject(text).exercises)
    .map((x: any) => ({ q: str(x?.q), answer: str(x?.answer, 60), why: str(x?.why) }))
    .filter(x => x.q && tryEvaluate(x.answer) !== null).slice(0, 3)
  if (!out.length) throw new AiError('bad')
  return out
}

export function toAdvice(text: string): Advice {
  const o = parseObject(text), some = (x: unknown, n: number) => list(x).map(y => str(y, 600)).filter(Boolean).slice(0, n)
  const good = str(o.good), better = some(o.better, 5)
  if (!good || !better.length) throw new AiError('bad')
  return { good, better, language: some(o.language, 8) }
}

export type Made = Pick<StudySet, 'title' | 'points' | 'cards' | 'quiz'>
/** Only complete cards and questions are kept; the choices are mixed, as the AI likes to put the right one first. */
export function toSet(text: string): Made | { status: 'unclear' | 'none' | 'danger' } {
  const o = parseObject(text), s = str(o.status)
  if (s === 'unclear' || s === 'none' || s === 'danger') return { status: s }
  const points = list(o.points).map(x => str(x, 500)).filter(Boolean).slice(0, 10)
  const cards = list(o.cards).map((c: any): [string, string] => [str(c?.front, 200), str(c?.back, 400)]).filter(c => c[0] && c[1]).slice(0, 16)
  const quiz = list(o.quiz).flatMap((q: any) => {
    const right = str(q?.right, 200), wrong = [...new Set(list(q?.wrong).map(x => str(x, 200)))].filter(x => x && x !== right).slice(0, 3), ask = str(q?.q, 400)
    if (!ask || !right || wrong.length < 2) return []
    const options = random(seedOf(ask)).shuffle([right, ...wrong])
    return [{ q: ask, options, right: options.indexOf(right), why: str(q?.why, 600) }]
  }).slice(0, 10)
  if (points.length < 2 || cards.length < 3 || quiz.length < 3) throw new AiError('bad')
  return { title: str(o.title, 80) || 'Shënimet e mia', points, cards, quiz }
}

export interface Said { me: string; ai: string }
export function toTutor(text: string): { status: 'ok' | 'danger'; text: string } {
  const o = parseObject(text)
  if (o.status === 'danger') return { status: 'danger', text: '' }
  const t = str(o.text)
  if (!t) throw new AiError('bad')
  return { status: 'ok', text: t }
}

/** A reply that cannot be read gets one more try, never more. */
export async function twice<T>(run: () => Promise<T>): Promise<T> {
  try { return await run() } catch (e) {
    if (e instanceof AiError && (e.code === 'bad' || e.code === 'cut')) return run()
    throw e
  }
}

export const readPhoto = (image: Blob, mode: Mode, signal: AbortSignal) => twice(async () =>
  toRead(await ask('read photo', { mode }, getDebug().blurry ? '{"status":"unclear"}' : sample.exampleRead, signal, image)))
export const readText = (text: string, mode: Mode, signal: AbortSignal) => twice(async () =>
  toRead(await ask('read text', { mode, text }, sample.exampleRead, signal)))

/** `doubt`: the student thinks that the first solution is wrong. Then our server may ask a stronger AI. */
export async function solve(p: { exercise: string; work: string; mode: Mode; grade: number | null; image: Blob | null; doubt?: boolean }, signal: AbortSignal): Promise<Solution> {
  const run = (again: boolean) => twice(async () =>
    toSolution(await ask('solve', { exercise: p.exercise, work: p.work, mode: p.mode, grade: p.grade, image: !!p.image, again }, p.mode === 'check' ? sample.exampleCheck : sample.exampleSolve, signal, p.image), p.mode))
  const first = await run(!!p.doubt)
  // The calculator disagrees: let the AI work it out once more before showing anything.
  if (first.checked !== 'no' || p.doubt) return first
  log('error', 'Answer did not match the calculator; solved again')
  try { return await run(true) } catch (e) {
    // The first solution is still there, and it is shown with a clear warning.
    if (signal.aborted) throw e
    return first
  }
}
export const simpler = async (p: { exercise: string; step: Step; grade: number | null }, signal: AbortSignal) => {
  const t = str(parseObject(await ask('simpler step', p, sample.exampleSimpler, signal)).text)
  if (!t) throw new AiError('bad')
  return t
}
export const similar = (p: { exercise: string; grade: number | null }, signal: AbortSignal) =>
  twice(async () => toExtras(await ask('similar', p, sample.exampleSimilar, signal)))
export const essayAdvice = (p: { topic: string; text: string; grade: number | null }, signal: AbortSignal) =>
  twice(async () => toAdvice(await ask('essay', p, sample.exampleEssay, signal)))
export const studySet = (p: { text: string; grade: number | null }, signal: AbortSignal) =>
  twice(async () => toSet(await ask('study set', p, sample.exampleSet, signal)))
export const tutor = (p: { about: string; talk: Said[]; question: string; grade: number | null }, signal: AbortSignal) =>
  twice(async () => toTutor(await ask('tutor', p, sample.exampleTutor, signal)))
