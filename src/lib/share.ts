// A quiz as a short code, so a friend gets the same questions without any account or server.
import { byId, lessons } from '../content/lessons'
import { subjects } from '../content/subjects'
import type { Question } from '../content/types'
import { resolve } from './exam'
import { fresh, GRADES } from './progress'
import { random, seedOf } from './random'
import { pickQuiz } from './study'

export const ROUND = 10
export interface Duel { subject: string; grade: number | null; seed: number; score: number | null }
const SEEDS = 36 ** 5, b36 = (n: number, len: number) => n.toString(36).toUpperCase().padStart(len, '0')
export const newDuelSeed = () => Math.floor(Math.random() * SEEDS)
export const duelKeys = (d: Omit<Duel, 'score'>) => pickQuiz({ subjects: d.subject ? [d.subject] : [], topic: '', level: 'easy', count: ROUND, grade: d.grade, from: 'all' }, fresh(), d.seed)
/** Changes when the questions, the score or a letter change: finds typing mistakes, and friends with another version of the app. */
const mark = (body: string, keys: string[]) => b36(seedOf(body + keys.map(k => resolve(k)?.q.q).join('|')) % 1296, 2)

/** Two letters for the subject, one for the grade, five for the questions, one for the score, two to check. */
export function duelCode(d: Duel): string {
  const body = b36(d.subject ? subjects.findIndex(s => s.id === d.subject) + 1 : 0, 2) + b36(d.grade ?? 0, 1) + b36(d.seed, 5) + (d.score === null ? 'Z' : b36(d.score, 1))
  return (body + mark(body, duelKeys(d))).replace(/(.{4})(?=.)/g, '$1-')
}
export function readDuel(code: string): Duel | null {
  const t = code.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (t.length !== 11) return null
  const n = (a: number, b: number) => parseInt(t.slice(a, b), 36), s = n(0, 2), g = n(2, 3), score = t[8] === 'Z' ? null : n(8, 9)
  if (s > subjects.length || (g && !GRADES.includes(g)) || (score ?? 0) > ROUND) return null
  const d: Duel = { subject: s ? subjects[s - 1].id : '', grade: g || null, seed: n(3, 8), score }
  return mark(t.slice(0, 9), duelKeys(d)) === t.slice(9) ? d : null
}

// ---- a test on paper, for teachers ----

export interface PaperWish { subject: string; grade: number | null; topics: string[]; level: 'easy' | 'hard' | 'both'; count: number }
export interface PaperItem { q: Question; options?: string[]; left?: string[]; right?: string[]; key: string }
const inTopics = (w: PaperWish) => (k: string) => { const l = byId(k.split(':')[1]); return !w.topics.length || (!!l && w.topics.includes(l.topic)) }
export function paperKeys(w: PaperWish, seed: number): string[] {
  // Take all fitting questions first, then the wanted number, topic after topic, so that every chosen topic appears.
  const all = pickQuiz({ subjects: [w.subject], topic: '', level: w.level, count: 9999, grade: w.grade, from: 'all' }, fresh(), seed).filter(inTopics(w)).filter(k => !resolve(k)!.q.text)
  const by = new Map<string, string[]>()
  for (const k of all) { const t = resolve(k)!.topic; by.set(t, [...(by.get(t) ?? []), k]) }
  const out: string[] = [], groups = [...by.values()]
  for (let i = 0; out.length < w.count && groups.some(g => i < g.length); i++) for (const g of groups) if (g[i] && out.length < w.count) out.push(g[i])
  return out
}
export const topicsFor = (subject: string, grade: number | null) => [...new Set(lessons.filter(l => l.subject === subject && (!grade || l.grade <= grade)).map(l => l.topic))]
const letter = (i: number) => String.fromCharCode(65 + i)
/** The same questions for every group, but in another order and with the choices mixed again. */
export function paper(keys: string[], seed: number, group: number): PaperItem[] {
  const r = random(seedOf(`${seed}/${group}`)), order = group ? r.shuffle(keys) : keys
  return order.flatMap((k): PaperItem[] => {
    const q = resolve(k)?.q
    if (!q) return []
    if (q.type === 'choice') { const o = r.shuffle(q.options.map((_, i) => i)); return [{ q, options: o.map(i => q.options[i]), key: letter(o.indexOf(q.right)) }] }
    if (q.type === 'match') { const o = r.shuffle(q.pairs.map((_, i) => i)); return [{ q, left: q.pairs.map(p => p[0]), right: o.map(i => q.pairs[i][1]), key: q.pairs.map((_, i) => `${i + 1}${letter(o.indexOf(i))}`).join(', ') }] }
    return [{ q, key: q.answer + (q.unit && !q.answer.includes(q.unit) ? ' ' + q.unit : '') }]
  })
}
export const flat = (t: string) => t.replace(/\{([^{}/]+)\/([^{}/]+)\}/g, (_, a, b) => { const p = (s: string) => (/[\s+−×-]/.test(s.trim()) ? `(${s.trim()})` : s.trim()); return `${p(a)}/${p(b)}` }).replace(/\*\*/g, '')
export function paperText(title: string, items: PaperItem[], withKey: boolean): string {
  const rows = items.map((x, i) => `${i + 1}. ${flat(x.q.q)}\n${x.options ? x.options.map((o, k) => `   ${letter(k)}) ${flat(o)}`).join('\n') : x.left ? x.left.map((l, k) => `   ${k + 1}. ${flat(l)}    ${letter(k)}) ${flat(x.right![k])}`).join('\n') : '   Përgjigjja: ____________'}`)
  return [title, 'Emri: ____________________   Klasa: ______   Data: __________', ...rows, ...(withKey ? ['ÇELËSI', items.map((x, i) => `${i + 1}. ${flat(x.key)}`).join('\n')] : [])].join('\n\n')
}
