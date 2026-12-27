import { lessons } from '../content/lessons'
import type { Choice, Question } from '../content/types'
import { dueIds } from './cards'
import { examOf, exams, fits, looks, partLessons, resolve, type Exam } from './exam'
import { weakLessons } from './extras'
import { addDays, isPassed, type State } from './progress'
import { random } from './random'

export interface Wish { subjects: string[]; topic: string; level: 'easy' | 'hard' | 'both'; count: number; grade: number | null; from: 'all' | 'seen' | 'weak' }

/** Question keys for the student's own quiz. The subjects take turns, so a small one is not lost among big ones. */
export function pickQuiz(w: Wish, s: State, seed: number): string[] {
  const r = random(seed), seen = new Set<string>(), out: string[] = [], weak = w.from === 'weak' ? new Set(weakLessons(s)) : null
  const groups = [...new Set(lessons.map(l => l.subject))].filter(x => !w.subjects.length || w.subjects.includes(x)).map(x => r.shuffle(
    lessons.filter(l => l.subject === x && (!w.topic || l.topic === w.topic) && (!w.grade || l.grade <= w.grade) && (w.from !== 'seen' || s.lessons[l.id]) && (!weak || weak.has(l)))
      .flatMap(l => [...(w.level === 'hard' ? [] : l.quiz.map((_, i) => `l:${l.id}:${i}`)), ...(w.level === 'easy' ? [] : l.hard.map((_, i) => `h:${l.id}:${i}`))])))
  const order = r.shuffle(groups)
  for (let more = true; more && out.length < w.count;) {
    more = false
    for (const g of order) {
      const k = out.length < w.count ? g.pop() : undefined
      if (!k) continue
      more = true
      if (!seen.has(looks(k))) { seen.add(looks(k)); out.push(k) }
    }
  }
  return out
}

/** Wrongly answered questions that still exist. */
export const mistakesOf = (s: State) => s.mistakes.flatMap(key => { const x = resolve(key); return x ? [{ key, ...x }] : [] })

export interface Claim { key: string; q: string; says: string; right: boolean; answer: string }
/** For the 60-second game: a short question with one answer, true or false. */
export function claims(grade: number | null, seed: number): Claim[] {
  const r = random(seed)
  return r.shuffle(lessons.filter(l => l.grade <= Math.max(grade ?? 9, 7)).flatMap(l => l.quiz.flatMap((q: Question, i) => {
    if (q.type !== 'choice' || q.text || q.q.length > 90 || q.options.some(o => o.length > 60)) return []
    return [{ key: `l:${l.id}:${i}`, q }]
  }))).slice(0, 80).map(({ key, q }: { key: string; q: Choice }) => {
    const right = r.next() < 0.5, wrong = q.options.filter((_, i) => i !== q.right)
    return { key, q: q.q, says: right ? q.options[q.right] : r.pick(wrong), right, answer: q.options[q.right] }
  })
}

export const daysTo = (today: string, date: string) => {
  const at = (k: string) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d) }
  return Math.round((at(date) - at(today)) / 86_400_000)
}
/** The lessons an exam asks for, in the order of its parts. */
export const examLessons = (e: Exam) => e.parts.flatMap(p => partLessons(e, p)).filter(l => fits(e, l.grade))
/** The last days belong to practice exams and repetition, not to new lessons. */
const REST = 5

/** The plan with the lessons for today. They are chosen once a day. */
export function planToday(s: State, today: string): State['plan'] {
  const p = s.plan, e = p && examOf(p.exam)
  if (!p || !e || p.day === today) return p
  const open = examLessons(e).filter(l => !isPassed(s, l.id)), left = daysTo(today, p.date), days = Math.max(1, left > REST * 2 ? left - REST : left)
  return { ...p, day: today, ids: left < 0 ? [] : open.slice(0, Math.min(8, Math.ceil(open.length / days))).map(l => l.id) }
}
export const newPlan = (s: State, exam: string, date: string, today: string) => planToday({ ...s, plan: { exam, date, day: '', ids: [] } }, today)
export const planExams = exams
export const firstDate = (today: string) => addDays(today, 1)

/** What waits for the student today, shown on the first page. */
export const waiting = (s: State, today: string) => ({ cards: dueIds(s, today).length, mistakes: mistakesOf(s).length })
