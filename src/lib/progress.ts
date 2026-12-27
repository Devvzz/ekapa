// Points, streaks and daily limits. Pure functions, so they are easy to test.

import { cleanBooks, type Book } from './book'

export const VERSION = '0.7.0'
export const DAILY_PHOTOS = 5
export const DAILY_FOLLOWUPS = 30
/** What this device may use each day. Our own server can change it, see lib/server. */
export const limits = { photos: DAILY_PHOTOS, followups: DAILY_FOLLOWUPS }
export const PASS = 0.6
export const HISTORY_MAX = 30
export const GRADES = [6, 7, 8, 9, 10, 11, 12]

export interface Step { title: string; text: string }
export interface Saved {
  id: string
  at: number
  mode: Mode
  exercise: string
  hint: string
  steps: Step[]
  answer: string
  more?: More
  example?: boolean
}
/** What stays with the student after the steps. Older saved explanations do not have it. */
export interface More { idea: string; proof: string; trap: string; ask: { q: string; a: string } | null }
export type Mode = 'explain' | 'hint' | 'check'

export interface ExamResult { id: string; at: number; right: number; total: number; parts: { name: string; right: number; total: number }[] }
/** An exam that has been started. It survives closing the app; the clock keeps running. */
export interface Running { id: string; start: number; end: number; keys: string[]; answers: string[] }

/** Study material made by the AI from the student's own notes. */
export interface StudySet { id: string; at: number; title: string; points: string[]; cards: [string, string][]; quiz: { q: string; options: string[]; right: number; why: string }[]; example?: boolean }
export const OWN_MAX = 300, SETS_MAX = 30, MISTAKES_MAX = 200

export interface State {
  v: 1
  grade: number | null
  size: 0 | 1 | 2
  points: number
  streak: number
  best: number
  lastDay: string | null
  days: string[]
  lessons: Record<string, { best: number; total: number; tries: number }>
  usage: { day: string; photos: number; followups: number }
  history: Saved[]
  reports: { at: number; exercise: string; answer: string; note: string }[]
  draft: string
  exams: ExamResult[]
  running: Running | null
  daily: { day: string; right: number; total: number }
  practice: { right: number; total: number }
  essay: { topic: number; text: string }
  /** Flashcards: the box (0 to 6) and the day the card comes back. */
  cards: Record<string, [number, string]>
  /** The student's own flashcards. */
  own: { id: string; front: string; back: string }[]
  sets: StudySet[]
  /** Keys of questions answered wrongly (see lib/exam), newest first. A right answer removes one. */
  mistakes: string[]
  /** `ids`: the lessons for `day`. They stay the same all day, also after passing them. */
  plan: { exam: string; date: string; day: string; ids: string[] } | null
  games: { sprint: number; pairs: number }
  /** Lessons kept for later, and the student's own words about a lesson. */
  saved: string[]
  notes: Record<string, string>
  /** Points wanted each day, and points earned today. */
  goal: number
  today: { day: string; points: number }
  /** Pages of the student's own books, see lib/book. */
  books: Book[]
}
export const GOALS = [30, 60, 120], NOTE_MAX = 2000

export const fresh = (): State => ({
  v: 1, grade: null, size: 0, points: 0, streak: 0, best: 0, lastDay: null, days: [],
  lessons: {}, usage: { day: '', photos: 0, followups: 0 }, history: [], reports: [], draft: '',
  exams: [], running: null, daily: { day: '', right: 0, total: 0 }, practice: { right: 0, total: 0 }, essay: { topic: 0, text: '' },
  cards: {}, own: [], sets: [], mistakes: [], plan: null, games: { sprint: 0, pairs: 0 }, saved: [], notes: {}, goal: 60, today: { day: '', points: 0 }, books: [],
})

/** Adds the points earned between two states to today's count. */
export function countToday(old: State, next: State, day: string): State {
  const more = next.points - old.points
  return more > 0 ? { ...next, today: { day, points: more + (next.today.day === day ? next.today.points : 0) } } : next
}

/** Local calendar day, never UTC: a lesson at 00:30 counts for the new day where the student is. */
export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + n, 12))
}

/** Marks today as a learning day. */
export function markDay(s: State, today: string): State {
  if (s.lastDay === today) return s
  // The phone's clock went backwards: keep the streak, don't add to it.
  if (s.lastDay && s.lastDay > today) return s
  const streak = s.lastDay === addDays(today, -1) ? s.streak + 1 : 1
  return { ...s, streak, best: Math.max(s.best, streak), lastDay: today, days: [...s.days, today].slice(-60) }
}

/** The streak to show: it is gone once a whole day was missed. */
export function currentStreak(s: State, today: string): number {
  if (!s.lastDay) return 0
  return s.lastDay >= addDays(today, -1) ? s.streak : 0
}

/** Points only for improving on the best result, so repeating an easy quiz earns nothing. */
export function finishQuiz(s: State, id: string, right: number, total: number, today: string) {
  const old = s.lessons[id]
  const before = old?.best ?? 0
  const passedBefore = !!old && old.best / old.total >= PASS
  const passed = right / total >= PASS
  const earned = Math.max(0, right - before) * 10 + (passed && !passedBefore ? 20 : 0)
  const next: State = {
    ...s,
    points: s.points + earned,
    lessons: { ...s.lessons, [id]: { best: Math.max(before, right), total, tries: (old?.tries ?? 0) + 1 } },
  }
  return { state: markDay(next, today), earned, passed }
}

export function finishExam(s: State, r: ExamResult, today: string) {
  const earned = r.right * 5
  const next = { ...s, running: null, exams: [r, ...s.exams].slice(0, 30), points: s.points + earned }
  return { state: r.total && r.right ? markDay(next, today) : next, earned }
}

/** The daily quiz pays once a day. */
export function finishDaily(s: State, right: number, total: number, today: string) {
  if (s.daily.day === today) return { state: s, earned: 0 }
  const earned = right * 10
  return { state: markDay({ ...s, daily: { day: today, right, total }, points: s.points + earned }, today), earned }
}

export const countPractice = (s: State, right: boolean, today: string): State => {
  const next = { ...s, practice: { right: s.practice.right + (right ? 1 : 0), total: s.practice.total + 1 }, points: s.points + (right ? 1 : 0) }
  return right ? markDay(next, today) : next
}

/** The student's own quizzes and games: two points for each right answer. */
export const finishOwn = (s: State, right: number, today: string): State => (right ? markDay({ ...s, points: s.points + right * 2 }, today) : s)

/** Remembers wrong answers and forgets the ones answered right since. */
export function noteAnswers(s: State, right: string[], wrong: string[]): State {
  if (!wrong.length && !right.some(k => s.mistakes.includes(k))) return s
  return { ...s, mistakes: [...new Set([...wrong, ...s.mistakes.filter(k => !right.includes(k))])].slice(0, MISTAKES_MAX) }
}

/** The hard quiz of a lesson keeps its own result. */
export const hardId = (id: string) => id + '~sfida'

export const isPassed = (s: State, id: string) => {
  const l = s.lessons[id]
  return !!l && l.best / l.total >= PASS
}

export const stars = (best: number, total: number) => {
  const r = best / total
  return r >= 1 ? 3 : r >= 0.8 ? 2 : r >= PASS ? 1 : 0
}

const usageToday = (s: State, today: string) =>
  s.usage.day === today ? s.usage : { day: today, photos: 0, followups: 0 }

export const photosLeft = (s: State, today: string) => Math.max(0, limits.photos - usageToday(s, today).photos)
export const followupsLeft = (s: State, today: string) => Math.max(0, limits.followups - usageToday(s, today).followups)

export function use(s: State, kind: 'photos' | 'followups', today: string): State {
  const u = usageToday(s, today)
  return { ...s, usage: { ...u, [kind]: u[kind] + 1 } }
}

export const addHistory = (s: State, e: Saved): State => ({
  ...s, history: [e, ...s.history.filter(h => h.id !== e.id)].slice(0, HISTORY_MAX),
})

/** Whatever was stored, return something the app can run on. */
export function repair(raw: unknown): State {
  const f = fresh()
  if (!raw || typeof raw !== 'object') return f
  const r = raw as Record<string, unknown>
  const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : d)
  const str = (x: unknown) => (typeof x === 'string' ? x : '')
  const obj = (x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, any>) : {})
  const arr = (x: unknown) => (Array.isArray(x) ? x : [])
  const isDay = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x)
  const lessons: State['lessons'] = {}
  for (const [k, v] of Object.entries(obj(r.lessons))) {
    if (v && num(v.total, 0) > 0) lessons[k] = { best: Math.min(num(v.best, 0), v.total), total: v.total, tries: num(v.tries, 1) }
  }
  const u = obj(r.usage), run = obj(r.running), day = obj(r.daily), pr = obj(r.practice), es = obj(r.essay)
  const strings = (x: unknown): x is string[] => Array.isArray(x) && x.every(y => typeof y === 'string')
  const text = (x: unknown): x is string => typeof x === 'string' && x.trim() !== ''
  const cards: State['cards'] = {}
  for (const [k, v] of Object.entries(obj(r.cards))) if (Array.isArray(v) && Number.isInteger(v[0]) && v[0] >= 0 && v[0] <= 6 && isDay(v[1])) cards[k] = [v[0], v[1]]
  const plan = obj(r.plan), games = obj(r.games), now = obj(r.today)
  const score = (x: any) => x && typeof x === 'object' && num(x.total, 0) > 0 && num(x.right, -1) >= 0 && x.right <= x.total
  return {
    v: 1,
    grade: GRADES.includes(r.grade as number) ? (r.grade as number) : null,
    size: ([0, 1, 2].includes(r.size as number) ? r.size : 0) as State['size'],
    points: num(r.points, 0), streak: num(r.streak, 0), best: num(r.best, 0),
    lastDay: isDay(r.lastDay) ? r.lastDay : null,
    days: arr(r.days).filter(isDay),
    lessons,
    usage: { day: str(u.day), photos: num(u.photos, 0), followups: num(u.followups, 0) },
    history: arr(r.history)
      .filter(h => h && typeof h.id === 'string' && typeof h.exercise === 'string' && Array.isArray(h.steps))
      .map(h => ({
        id: h.id, at: num(h.at, 0), mode: ['explain', 'hint', 'check'].includes(h.mode) ? h.mode : 'explain',
        exercise: h.exercise, hint: str(h.hint), answer: str(h.answer), example: h.example === true,
        ...(h.more && typeof h.more === 'object' ? { more: { idea: str(h.more.idea), proof: str(h.more.proof), trap: str(h.more.trap), ask: h.more.ask && typeof h.more.ask.q === 'string' && typeof h.more.ask.a === 'string' ? { q: h.more.ask.q, a: h.more.ask.a } : null } } : {}),
        steps: h.steps.filter((x: any) => x && typeof x.text === 'string').map((x: any) => ({ title: str(x.title), text: x.text })),
      })),
    reports: arr(r.reports).filter(x => x && typeof x.exercise === 'string')
      .map(x => ({ at: num(x.at, 0), exercise: x.exercise, answer: str(x.answer), note: str(x.note) })),
    draft: str(r.draft),
    exams: arr(r.exams).filter(x => score(x) && typeof x.id === 'string')
      .map(x => ({ id: x.id, at: num(x.at, 0), right: x.right, total: x.total, parts: arr(x.parts).filter(p => score(p) && typeof p.name === 'string').map(p => ({ name: p.name, right: p.right, total: p.total })) })),
    running: typeof run.id === 'string' && num(run.start, 0) > 0 && num(run.end, 0) > run.start && strings(run.keys) && run.keys.length > 0 && strings(run.answers) && run.answers.length === run.keys.length
      ? { id: run.id, start: run.start, end: run.end, keys: run.keys, answers: run.answers } : null,
    daily: isDay(day.day) ? { day: day.day, right: num(day.right, 0), total: num(day.total, 5) } : f.daily,
    practice: { right: Math.min(num(pr.right, 0), num(pr.total, 0)), total: num(pr.total, 0) },
    essay: { topic: num(es.topic, 0), text: str(es.text) },
    cards,
    own: arr(r.own).filter(c => c && text(c.id) && text(c.front) && text(c.back)).map(c => ({ id: c.id, front: c.front, back: c.back })).slice(0, OWN_MAX),
    sets: arr(r.sets).filter(x => x && text(x.id) && text(x.title)).map(x => ({
      id: x.id, at: num(x.at, 0), title: x.title, points: arr(x.points).filter(text),
      cards: arr(x.cards).filter((c): c is [string, string] => Array.isArray(c) && c.length === 2 && c.every(text)),
      quiz: arr(x.quiz).filter(q => q && text(q.q) && strings(q.options) && q.options.length > 1 && Number.isInteger(q.right) && q.right >= 0 && q.right < q.options.length)
        .map(q => ({ q: q.q, options: q.options, right: q.right, why: str(q.why) })), ...(x.example === true && { example: true }),
    })).slice(0, SETS_MAX),
    mistakes: arr(r.mistakes).filter(text).slice(0, MISTAKES_MAX),
    plan: text(plan.exam) && isDay(plan.date) ? { exam: plan.exam, date: plan.date, day: str(plan.day), ids: arr(plan.ids).filter(text) } : null,
    games: { sprint: num(games.sprint, 0), pairs: num(games.pairs, 0) },
    saved: [...new Set(arr(r.saved).filter(text))],
    notes: Object.fromEntries(Object.entries(obj(r.notes)).filter(([, v]) => text(v)).map(([k, v]) => [k, v.slice(0, NOTE_MAX)])),
    goal: GOALS.includes(r.goal as number) ? (r.goal as number) : f.goal,
    today: isDay(now.day) ? { day: now.day, points: num(now.points, 0) } : f.today,
    books: cleanBooks(r.books),
  }
}
