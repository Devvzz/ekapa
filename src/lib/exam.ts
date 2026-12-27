import { byId, lessons } from '../content/lessons'
import type { Lesson, Question } from '../content/types'
import { subjects } from '../content/subjects'
import { mark } from './grade'
import { make, makers } from './practice'
import type { ExamResult } from './progress'
import { random, seedOf, type Rng } from './random'

/** Practice exams. Our own questions; only the topics and their weights come from the official programmes. */
export interface Part { name: string; weight: number; subject?: string; topics?: string[] }
export interface Exam {
  id: string; name: string; kind: 'pkab' | 'matura'; subject: string
  parts: Part[]
  /** False where the programme gives no clear percentages: then every part counts the same. */
  weighted: boolean
  source: { name: string; url: string }
}
const Q = 'https://qsha.gov.al/wp-content/uploads/2026/10/'
const srcOf = (id: string) => subjects.find(s => s.id === id)!.source
const pkab = (f: string) => ({ name: 'Programi PKAB 2026–2027, QSHA', url: `${Q}${f}-PKAB-2026-2027.pdf` })
const parts = (o: Record<string, number>): Part[] => Object.entries(o).map(([name, weight]) => ({ name, weight }))
const matura = (subject: string, name: string, o: Record<string, number>, weighted = true): Exam =>
  ({ id: 'matura-' + subject, name, kind: 'matura', subject, parts: parts(o), weighted, source: srcOf(subject) })

export const exams: Exam[] = [
  { id: 'pkab-matematike', name: 'Matematikë', kind: 'pkab', subject: 'matematike', weighted: true, source: pkab('MATEMATIKE'), parts: parts({ Numri: 37, Matja: 14, Gjeometria: 16, 'Algjebra dhe funksioni': 20, 'Statistika dhe probabiliteti': 13 }) },
  { id: 'pkab-gjuhe-shqipe', name: 'Gjuhë shqipe', kind: 'pkab', subject: 'gjuhe-shqipe', weighted: true, source: pkab('GJUHE-SHQIPE'), parts: parts({ 'Leximi i teksteve': 45, 'Përdorimi i gjuhës': 40, 'Të shkruarit': 15 }) },
  { id: 'pkab-anglisht', name: 'Anglisht', kind: 'pkab', subject: 'anglisht', weighted: true, source: pkab('GJUHE-E-HUAJ'), parts: parts({ Leximi: 50, 'Gramatika dhe leksiku': 30, 'Të shkruarit': 20 }) },
  matura('matematike', 'Matematikë', { Numri: 17, Matja: 15, Gjeometria: 13, 'Algjebra dhe funksioni': 38, 'Statistika dhe probabiliteti': 17 }),
  { id: 'matura-gjuhe-shqipe', name: 'Gjuhë shqipe dhe letërsi', kind: 'matura', subject: 'gjuhe-shqipe', weighted: true, source: srcOf('gjuhe-shqipe'), parts: [
    { name: 'Leximi i teksteve', weight: 22 }, { name: 'Përdorimi i gjuhës', weight: 18 },
    { name: 'Letërsia', weight: 40, subject: 'letersi', topics: ['Analiza e teksteve', 'Letërsia shqipe', 'Letërsia botërore'] }, { name: 'Të shkruarit', weight: 20 }] },
  matura('anglisht', 'Anglisht', { Leximi: 50, 'Gramatika dhe leksiku': 25, 'Të shkruarit': 25 }),
  matura('fizike', 'Fizikë', { Kinematika: 12, Dinamika: 15, 'Puna dhe energjia': 10, Termodinamika: 8, Elektrostatika: 10, 'Rryma elektrike': 13, Magnetizmi: 10, 'Lëkundjet dhe valët': 12, 'Optika gjeometrike': 6, 'Fizika kuantike': 4 }),
  matura('kimi', 'Kimi', { 'Struktura e atomit': 10, 'Sistemi periodik': 17, 'Lidhjet kimike': 11, 'Barazimet dhe stekiometria': 13, 'Acidet, bazat dhe kripërat': 5, 'Termokimia dhe kinetika': 10, Ekuilibrat: 10, Elektrokimia: 8, 'Kimia organike': 16 }),
  matura('biologji', 'Biologji', { Diversiteti: 25, Ciklet: 16, Sistemet: 51, Ndërveprimet: 8 }),
  matura('histori', 'Histori', { Antikiteti: 12, Mesjeta: 13, 'Periudha moderne': 25, 'Periudha bashkëkohore': 50 }),
  matura('gjeografi', 'Gjeografi', { 'Proceset natyrore': 40, 'Njerëzit, vendet dhe rajonet': 60 }),
  matura('ekonomi', 'Ekonomi', { 'Tregu dhe firma': 44, 'Shteti dhe paraja': 38, 'Tregtia ndërkombëtare': 6, 'Financat dhe sipërmarrja': 12 }),
  matura('qytetari', 'Qytetari', { 'Ligji dhe ne': 20, Kushtetuta: 20, 'Të drejtat e njeriut': 20, 'Konsumatori dhe puna': 20, 'Mjedisi dhe siguria': 20 }, false),
  matura('shoqeria', 'Psikologji, sociologji, filozofi', { Psikologji: 34, Sociologji: 33, Filozofi: 33 }, false),
]
export const examOf = (id: string) => exams.find(e => e.id === id)

export const sizes = { short: { n: 15, minutes: 30 }, full: { n: 25, minutes: 150 }, hard: { n: 20, minutes: 120 } } as const
export type Size = keyof typeof sizes

/** Shares n questions by weight; the largest leftovers get the last ones. Never more than a part has. */
export function share(weights: number[], n: number, have: number[]): number[] {
  const out = weights.map(() => 0)
  let left = Math.min(n, have.reduce((a, b) => a + b, 0))
  while (left > 0) {
    const open = weights.map((_, i) => i).filter(i => out[i] < have[i]), sum = open.reduce((a, i) => a + weights[i], 0), round = left
    const exact = open.map(i => ({ i, x: (weights[i] / sum) * round }))
    for (const { i, x } of exact) { const k = Math.min(Math.floor(x), have[i] - out[i]); out[i] += k; left -= k }
    if (!left) break
    for (const { i } of exact.sort((a, b) => (b.x % 1) - (a.x % 1))) if (left && out[i] < have[i]) { out[i]++; left-- }
  }
  return out
}

export const partLessons = (e: Exam, p: Part) => lessons.filter(l => l.subject === (p.subject ?? e.subject) && (p.topics ?? [p.name]).includes(l.topic))
export const fits = (e: Exam, grade: number) => (e.kind === 'pkab' ? grade <= 9 : grade >= 9)

/** Two questions that look the same to the student, wherever they come from. */
export const looks = (key: string) => { const q = resolve(key)!.q; return q.q + (q.text ?? '') + (q.type === 'choice' ? [...q.options].sort().join('|') : q.type === 'match' ? q.pairs.join('|') : '') }

/** Question keys "l:lesson:2", "h:lesson:2" (hard) or "g:maker:seed": short to save, and still right after an app update. */
function partKeys(e: Exam, p: Part, r: Rng, want: number, size: Size, seen: Set<string>): string[] {
  const ls = partLessons(e, p)
  // Matura prefers the upper grades and falls back on the basics when there are not enough questions.
  const groups = (l: Lesson[]) => r.shuffle(l.flatMap(x => {
    const by = new Map<string, string[]>()
    x.quiz.forEach((q, i) => { const k = q.text ?? String(i); by.set(k, [...(by.get(k) ?? []), `l:${x.id}:${i}`]) })
    return [...by.values()]
  }))
  // The programmes give about a fifth of the points to the high level; "hard" is made of it.
  const tough = r.shuffle(ls.filter(l => e.kind === 'matura' || fits(e, l.grade)).flatMap(l => l.hard.map((_, i) => `h:${l.id}:${i}`)))
  const top = tough.slice(0, size === 'hard' ? want : Math.round(want / 5))
  const pool = [...groups(ls.filter(l => fits(e, l.grade))), ...(e.kind === 'matura' ? groups(ls.filter(l => !fits(e, l.grade))) : [])].flat()
  const own = makers.filter(m => m.subject === e.subject && m.topic === p.name && fits(e, m.grade))
  // About a third are exercises with fresh numbers, so the next try is never the same.
  const rest = want - top.length, fresh = own.length ? Math.max(Math.round(rest / 3), rest - pool.length) : 0
  const made = new Map<string, string>()
  for (let i = 0; made.size < fresh && i < fresh * 20; i++) { const k = `g:${r.pick(own).id}:${r.int(1, 2 ** 30)}`; made.set(resolve(k)!.q.q, k) }
  const out: string[] = []
  for (const k of [...top, ...made.values(), ...pool]) if (out.length < want && !seen.has(looks(k))) { seen.add(looks(k)); out.push(k) }
  return out
}
const partHave = (e: Exam, p: Part) => {
  const n = partLessons(e, p).filter(l => e.kind === 'matura' || fits(e, l.grade)).reduce((a, l) => a + l.quiz.length + l.hard.length, 0)
  return n + (makers.some(m => m.subject === e.subject && m.topic === p.name && fits(e, m.grade)) ? 99 : 0)
}

export function build(e: Exam, size: Size, seed: number): string[] {
  const r = random(seed), seen = new Set<string>(), counts = share(e.parts.map(p => p.weight), sizes[size].n, e.parts.map(p => partHave(e, p)))
  const keys = e.parts.flatMap((p, i) => {
    const got = partKeys(e, p, r, counts[i], size, seen)
    // Choices first, typed answers after them; questions about one text stay together.
    const at = (k: string) => { const q = resolve(k)!.q; return q.text ? 0 : q.type === 'choice' ? 1 : q.type === 'match' ? 2 : 3 }
    return got.map((k, n) => ({ k, n })).sort((a, b) => at(a.k) - at(b.k) || a.n - b.n).map(x => x.k)
  })
  return keys
}

/** The hard size is only offered where at least half of it really is hard. */
export const sizesOf = (e: Exam) => (Object.keys(sizes) as Size[]).filter(k => k !== 'hard' || build(e, k, 1).filter(x => x.startsWith('h:')).length * 2 >= sizes.hard.n)

export function resolve(key: string): { q: Question; lesson?: Lesson; topic: string } | null {
  const [kind, id, x] = key.split(':')
  if (kind === 'g') { const q = make(id, Number(x)), m = makers.find(k => k.id === id); return q && m ? { q, topic: m.topic } : null }
  const lesson = byId(id), q = (kind === 'h' ? lesson?.hard : lesson?.quiz)?.[Number(x)]
  return lesson && q ? { q, lesson, topic: lesson.topic } : null
}

export function gradeExam(e: Exam, keys: string[], answers: string[], at: number): ExamResult {
  const parts = e.parts.map(p => ({ name: p.name, right: 0, total: 0 }))
  keys.forEach((k, i) => {
    const x = resolve(k); if (!x) return
    const p = parts[e.parts.findIndex(p => (p.topics ?? [p.name]).includes(x.topic))]
    if (!p) return
    p.total++
    // An unreduced fraction has the right value; in the exam it does not get the point, as the question asks to simplify.
    if (mark(x.q, answers[i] ?? '') === 'right') p.right++
  })
  const sum = (f: 'right' | 'total') => parts.reduce((a, p) => a + p[f], 0)
  return { id: e.id, at, right: sum('right'), total: sum('total'), parts: parts.filter(p => p.total) }
}

/** Five questions a day, the same for everyone in the same grade, each from another subject. */
export function daily(day: string, grade: number | null): string[] {
  const max = Math.max(grade ?? 8, 7), r = random(seedOf(day + '/' + max))
  return r.shuffle(subjects).flatMap(s => {
    const pool = lessons.filter(l => l.subject === s.id && l.grade <= max).flatMap(l => l.quiz.flatMap((q, i) => (q.text ? [] : [`l:${l.id}:${i}`])))
    return pool.length ? [r.pick(pool)] : []
  }).slice(0, 5)
}
