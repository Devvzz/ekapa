import { describe, expect, it, test } from 'vitest'
import { evaluate, tryEvaluate } from '../src/lib/calc'
import { checkAnswer, fold } from '../src/lib/answers'
import * as P from '../src/lib/progress'
import { verifyLessons } from '../src/lib/verify'
import { searchLessons } from '../src/lib/search'
import { checkFile } from '../src/lib/image'
import { lessons, ofSubject } from '../src/content/lessons'
import { parseLessons } from '../src/content/parse'
import { subjects } from '../src/content/subjects'
import { build, daily, exams, gradeExam, resolve, share, sizes, examOf, sizesOf, type Size } from '../src/lib/exam'
import { mark } from '../src/lib/grade'
import { make, makers } from '../src/lib/practice'
import { near } from '../src/lib/calc'
import { parseNumber } from '../src/lib/answers'

test.each([
  ['2+3*4', 14], ['20 − (2 + 4) × 3', 2], ['12 : 3 × 2', 8], ['-3^2', -9], ['(-3)^2', 9], ['{1/2} + {1/3}', 5 / 6],
  ['4,5 : 3 × 7', 10.5], ['60-60*30%', 42], ['√144', 12], ['sqrt(6²+8²)', 10], ['2 - -3', 5], ['10 000 : 4', 2500], ['1 250 000 + 1', 1250001], ['2⁵', 32], ['10⁻²', 0.01], ['3 × 2¹⁰', 3072],
])('calculator: %s', (s, v) => expect(evaluate(s)).toBeCloseTo(v, 10))
test.each(['', '1/0', '2+', 'alert(1)', '(1', '1 2', '9^9^9^9', '1'.repeat(300)])('calculator refuses %s', s => expect(tryEvaluate(s)).toBeNull())

describe('typed answers', () => {
  test.each([
    ['0,5', '1/2', 'right'], ['0.5', '1/2', 'right'], [' x = 8 ', '8', 'right'], ['−5', '-5', 'right'], ['28 cm', '28', 'right'],
    ['10,50 €', '10,5', 'right'], ['40', '40%', 'right'], ['0,4', '40%', 'right'], ['1 7/8', '15/8', 'right'], ['7', '8', 'wrong'],
    ['12 000', '12000', 'right'], ['12000 lekë', '12000', 'right'], ['15 m/s', '15', 'right'], ['3 A', '3', 'right'], ['3 1/2', '3,5', 'right'],
    ['', '8', 'unreadable'], ['nuk e di', '8', 'unreadable'], ['3+5', '8', 'unreadable'], ['1/0', '8', 'unreadable'],
  ])('%s for %s is %s', (a, b, v) => expect(checkAnswer(a, b)).toBe(v))
  it('asks to simplify', () => {
    expect(checkAnswer('6/8', '3/4', { reduced: true })).toBe('reduce')
    expect(checkAnswer('3/4', '3/4', { reduced: true })).toBe('right')
    expect(checkAnswer('0,75', '3/4', { reduced: true })).toBe('right')
  })
  it('folds ë and ç', () => expect(fold('  Përqindja  ÇMIMI ')).toBe('perqindja cmimi'))
})

describe('streak', () => {
  const s = P.fresh()
  it('uses the local day', () => {
    expect(P.dayKey(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
    expect(P.dayKey(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01')
  })
  it('crosses months, years and clock changes', () => {
    expect(P.addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(P.addDays('2027-03-28', 1)).toBe('2027-03-29')
    expect(P.addDays('2028-03-01', -1)).toBe('2028-02-29')
  })
  it('grows once a day and resets after a missed day', () => {
    let a = P.markDay(P.markDay(s, '2026-12-31'), '2026-12-31')
    expect(a.streak).toBe(1)
    a = P.markDay(a, '2027-01-01')
    expect(a.streak).toBe(2)
    expect(P.currentStreak(a, '2027-01-02')).toBe(2)
    expect(P.currentStreak(a, '2027-01-03')).toBe(0)
    a = P.markDay(a, '2027-01-03')
    expect([a.streak, a.best]).toEqual([1, 2])
  })
  it('survives a clock set back', () => {
    const a = P.markDay(s, '2027-01-05')
    expect(P.markDay(a, '2027-01-01')).toEqual(a)
  })
})

describe('points and limits', () => {
  it('pays only for improvement', () => {
    let r = P.finishQuiz(P.fresh(), 'a', 3, 6, '2027-01-01')
    expect([r.earned, r.passed]).toEqual([30, false])
    r = P.finishQuiz(r.state, 'a', 6, 6, '2027-01-01')
    expect([r.earned, r.passed]).toEqual([50, true])
    r = P.finishQuiz(r.state, 'a', 6, 6, '2027-01-01')
    expect(r.earned).toBe(0)
    r = P.finishQuiz(r.state, 'a', 1, 6, '2027-01-01')
    expect([r.earned, r.state.lessons.a.best, r.state.points]).toEqual([0, 6, 80])
  })
  it('limits photos per day', () => {
    let s = P.fresh()
    for (let i = 0; i < 7; i++) s = P.use(s, 'photos', '2027-01-01')
    expect(P.photosLeft(s, '2027-01-01')).toBe(0)
    expect(P.photosLeft(s, '2027-01-02')).toBe(P.DAILY_PHOTOS)
  })
  it.each([null, 5, 'x', [], { points: -1, days: [3], lessons: { a: null, b: { best: 9, total: 6 } }, history: [{}, null], usage: null }])('repairs damaged data %#', raw => {
    const s = P.repair(raw)
    expect(s.points).toBe(0)
    expect(s.history).toEqual([])
    expect(P.repair(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })
})

test('all lessons are correct', () => {
  expect(lessons.length).toBeGreaterThanOrEqual(190)
  for (const s of subjects) expect(ofSubject(s.id).length, s.id).toBeGreaterThanOrEqual(4)
  expect(verifyLessons(lessons)).toEqual([])
})
test('the lesson checker notices mistakes', () => {
  const l = structuredClone(lessons[0])
  l.quiz[1] = { type: 'input', q: 'Sa?', why: '1 + 1 = 3', answer: '5', calc: '-6+10' }
  expect(verifyLessons([l]).length).toBeGreaterThanOrEqual(2)
})
test('search works without ë and ç', () => {
  expect(searchLessons('perqindja')[0].id).toBe('perqindja')
  expect(searchLessons('PITAGORES')[0].id).toBe('teorema-e-pitagores')
  expect(searchLessons('cmimi').map(l => l.id)).toEqual(expect.arrayContaining(['perqindja', 'kerkesa-dhe-oferta']))
  expect(searchLessons('zzz')).toEqual([])
  expect(searchLessons(' ')).toHaveLength(lessons.length)
  expect(searchLessons('skenderbeu')[0].id).toBe('skenderbeu')
  expect(searchLessons('kimi moli')[0].id).toBe('moli')
})
test('photo files are checked', () => {
  const f = (type: string, size: number, name = 'a.jpg') => () => checkFile({ type, size, name })
  expect(f('image/jpeg', 10)).not.toThrow()
  expect(f('', 10, 'a.HEIC')).not.toThrow()
  expect(f('application/pdf', 10)).toThrow('type')
  expect(f('image/svg+xml', 10)).toThrow('type')
  expect(f('image/png', 1e9)).toThrow('big')
  expect(f('image/png', 0)).toThrow('broken')
})

describe('lesson files', () => {
  const head = '# a | 8 | T | Titull | fjalë\n. Hyrje\n> Rregull\n~ Detyrë\n+ Hapi | teksti\n= 1\n! Kujdes\n'
  it('reads every kind of question', () => {
    const [l] = parseLessons('x', head + '" Teksti.\n? Zgjidh\n* po\n- jo\n: sepse\n? Sa\n$ 4 | cm | 2+2\n: sepse\n? Kush\n$$ Ana ; Anna\n: sepse\n? Lidh\na => b\nc => d\n: sepse')
    expect(l.quiz.map(q => q.type)).toEqual(['choice', 'input', 'input', 'match'])
    expect(l.quiz[0].text).toBe('Teksti.')
    expect(mark(l.quiz[2], ' anna. ')).toBe('right')
    expect(mark(l.quiz[2], 'Eva')).toBe('wrong')
    expect([mark(l.quiz[3], '0,1'), mark(l.quiz[3], '1,0'), mark(l.quiz[3], '0,')]).toEqual(['right', 'wrong', 'unreadable'])
  })
  it.each(['? Zgjidh\n* po\n: s', '? Zgjidh\n* po\n- jo', '? Zgjidh\n* po\n* po\n- jo\n: s', 'xyz'])('says where a mistake is %#', t => expect(() => parseLessons('x', head + t)).toThrow(/x\.txt line/))
  it('reads the deeper layer, for new lessons and for lessons that exist', () => {
    const base = parseLessons('x', head + '? Pse\n* po\n- jo\n: sepse')
    const deep = '& Prova | teksti | me vijë\n~ Detyrë 2\n+ Hapi 2 | teksti\n= 2\n?? Sa\n$ 9 | | 3^2\n: sepse\n'
    const [b] = parseLessons('x', head.replace('# a', '# b') + deep + '#+ a\n' + deep, base, true), [a] = base
    for (const l of [a, b]) {
      expect([l.deep, l.more[0].answer, l.example.answer, l.hard.length]).toEqual([[{ title: 'Prova', text: 'teksti | me vijë' }], '2', '1', 1])
      expect(l.example.steps).toHaveLength(1)
    }
    expect([a.quiz.length, b.quiz.length, a.high, b.high]).toEqual([1, 0, undefined, true])
    expect(() => parseLessons('x', '#+ nuk-ka\n', base)).toThrow(/x\.txt line 1/)
  })
  it('does not always put the right choice first', () => {
    const c = [0, 0, 0, 0]
    for (const l of lessons) for (const q of [...l.quiz, ...l.hard]) if (q.type === 'choice' && q.options.length === 4) c[q.right]++
    const all = c.reduce((a, b) => a + b)
    for (const x of c) expect(x / all).toBeGreaterThan(0.17)
  })
})

test.each(makers.map(m => m.id))('exercise maker %s is right 300 times', id => {
  const seen = new Set<string>()
  for (let i = 0; i < 300; i++) {
    const q = make(id, i * 7919)!
    if (q.type !== 'input') throw new Error('kind')
    expect(near(parseNumber(q.answer)!, evaluate(q.calc!)), q.q + ' ' + q.answer).toBe(true)
    expect(mark(q, q.answer), q.q).toBe('right')
    expect(q.q + q.why).not.toMatch(/NaN|undefined|Infinity|[^\w]-\d|\d\.\d|− −|\+ −/)
    seen.add(q.q)
  }
  expect(seen.size).toBeGreaterThan(id === 'neutronet' ? 7 : 11)
})

describe('exams', () => {
  it('shares questions by weight, never more than there are', () => {
    expect(share([50, 25, 25], 4, [9, 9, 9])).toEqual([2, 1, 1])
    expect(share([50, 25, 25], 8, [1, 9, 9])).toEqual([1, 4, 3])
    expect(share([1, 1], 10, [2, 3])).toEqual([2, 3])
    expect(share([4, 3, 3], 10, [0, 9, 9])).toEqual([0, 5, 5])
  })
  it.each(exams.map(e => [e.id, e] as const))('%s', (_, e) => {
    expect(e.parts.reduce((a, p) => a + p.weight, 0)).toBe(100)
    for (const size of sizesOf(e)) for (let seed = 1; seed <= 25; seed++) {
      const keys = build(e, size, seed), items = keys.map(k => resolve(k)!)
      expect(keys).toEqual(build(e, size, seed))
      expect(keys.length).toBeGreaterThanOrEqual(Math.min(sizes[size].n, 20))
      expect(new Set(items.map(x => x.q.q + (x.q.text ?? '') + JSON.stringify(x.q.type === 'choice' ? x.q.options : x.q.type === 'match' ? x.q.pairs : 0))).size).toBe(keys.length)
      if (e.kind === 'pkab') for (const x of items) if (x.lesson) expect(x.lesson.grade).toBeLessThanOrEqual(9)
      const best = items.map(x => (x.q.type === 'choice' ? String(x.q.right) : x.q.type === 'input' ? x.q.answer : x.q.pairs.map((_, i) => i).join(',')))
      const r = gradeExam(e, keys, best, 1)
      expect([r.right, r.total]).toEqual([keys.length, keys.length])
      expect(gradeExam(e, keys, keys.map(() => ''), 1).right).toBe(0)
      expect(r.parts.length).toBe(e.parts.length)
    }
  })
  it('uses hard questions: some in a Matura, most in the hard size', () => {
    const hard = (id: string, size: Size) => build(examOf(id)!, size, 3).filter(k => k.startsWith('h:')).length
    for (const id of ['matura-matematike', 'matura-fizike', 'matura-kimi', 'matura-biologji']) {
      expect(hard(id, 'full')).toBeGreaterThanOrEqual(3); expect(hard(id, 'full')).toBeLessThanOrEqual(9)
      expect(hard(id, 'hard')).toBeGreaterThanOrEqual(16)
    }
    const l = resolve('h:optimizimi:0')!
    expect(l.q).toBe(l.lesson!.hard[0])
    expect(resolve('h:optimizimi:99')).toBeNull()
  })
  it('an old question that no longer exists is not found', () => expect([resolve('l:nuk-ka:0'), resolve('l:thyesat:99'), resolve('g:x:1'), resolve('')]).toEqual([null, null, null, null]))
  it('daily quiz: five subjects, for the grade, new every day', () => {
    const a = daily('2027-01-01', 6)
    expect(a).toEqual(daily('2027-01-01', 6))
    expect(a).not.toEqual(daily('2027-01-02', 6))
    const ls = a.map(k => resolve(k)!.lesson!)
    expect(new Set(ls.map(l => l.subject)).size).toBe(5)
    for (let d = 1; d < 29; d++) for (const k of daily(`2027-02-${d}`, 9)) expect(resolve(k)!.lesson!.grade).toBeLessThanOrEqual(9)
  })
  it('is saved, finished once and repaired', () => {
    const run = { id: 'pkab-matematike', start: 5, end: 9, keys: ['l:thyesat:0'], answers: [''] }
    let s: P.State = { ...P.fresh(), running: run }
    expect(P.repair(JSON.parse(JSON.stringify(s)))).toEqual(s)
    for (const bad of [{ ...run, answers: [] }, { ...run, keys: [1] }, { ...run, end: 1 }, 7]) expect(P.repair({ running: bad }).running).toBeNull()
    s = P.finishExam(s, { id: run.id, at: 7, right: 1, total: 1, parts: [{ name: 'Numri', right: 1, total: 1 }] }, '2027-01-01').state
    expect([s.running, s.points, s.streak]).toEqual([null, 5, 1])
    expect(P.repair(JSON.parse(JSON.stringify(s)))).toEqual(s)
    expect(P.repair({ exams: [{ id: 'x', right: 9, total: 1 }, null], grade: 12, essay: 5 })).toMatchObject({ exams: [], grade: 12, essay: { topic: 0, text: '' } })
  })
  it('daily quiz pays once', () => {
    const a = P.finishDaily(P.fresh(), 4, 5, '2027-01-01'), b = P.finishDaily(a.state, 5, 5, '2027-01-01')
    expect([a.earned, b.earned, b.state.points]).toEqual([40, 0, 40])
  })
  it('keeps version 0.1 progress', () => {
    const s = P.repair({ v: 1, points: 80, lessons: { thyesat: { best: 6, total: 6, tries: 1 } }, grade: 8 })
    expect([s.points, s.grade, P.isPassed(s, 'thyesat'), s.running]).toEqual([80, 8, true, null])
  })
})
