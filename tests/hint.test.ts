import { expect, test } from 'vitest'
import { lessons } from '../src/content/lessons'
import { hintFor, tells } from '../src/lib/hint'

test('nearly every question has a hint, and no hint says the answer', () => {
  const by: Record<string, number> = {}; let all = 0; const bad: string[] = []
  for (const l of lessons) for (const q of [...l.quiz, ...l.hard]) {
    const h = hintFor(q, l); all++; by[h?.title ?? 'none'] = (by[h?.title ?? 'none'] ?? 0) + 1
    if (h && tells(h.text, q)) bad.push(l.id + ' ' + q.q)
  }
  if (process.env.SHOW) console.log(by, all)
  expect(bad).toEqual([])
  expect((by.none ?? 0) / all).toBeLessThan(0.02)
})
test('answers are found as whole words', () => {
  const q = { type: 'input' as const, q: '', why: '', answer: '5' }
  expect([tells('x = 5.', q), tells('x = 15', q), tells('**5** cm', q), tells('2,5', { ...q, answer: '25' })]).toEqual([true, false, true, false])
})
