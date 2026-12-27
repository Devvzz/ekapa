import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { sheets } from '../src/content/formulas'
import { byId } from '../src/content/lessons'
import { subjectOf, subjects } from '../src/content/subjects'
import { evaluate } from '../src/lib/calc'
import { resolve } from '../src/lib/exam'
import { duelCode, duelKeys, flat, paper, paperKeys, paperText, readDuel, ROUND, topicsFor } from '../src/lib/share'

test('formulas: every example is calculated right and readable', () => {
  const names = new Set<string>()
  for (const s of sheets) { expect(subjectOf(s.subject)).toBeTruthy(); for (const f of s.list) {
    expect(names.has(s.subject + f.name), f.name).toBe(false); names.add(s.subject + f.name)
    if (f.calc) expect(evaluate(f.calc), f.name).toBeCloseTo(f.is!, 6)
    if (f.calc) expect(f.example, f.name).toBeTruthy()
    // Stacked fractions must be closed, or the student sees the brackets.
    for (const t of [f.f, f.where, f.example ?? '']) expect(t.replace(/\{[^{}/]+\/[^{}/]+\}/g, ''), f.name).not.toMatch(/[{}]/)
  } }
  expect(names.size).toBeGreaterThan(60)
})

test('challenge: the code brings back the same questions and score', () => {
  for (const d of [{ subject: '', grade: null, seed: 5, score: 7 }, { subject: 'kimi', grade: 9, seed: 36 ** 5 - 1, score: 10 }, { subject: 'jeta', grade: 12, seed: 0, score: 0 }, { subject: 'matematike', grade: 6, seed: 99, score: null }]) {
    const code = duelCode(d); expect(code).toMatch(/^\w{4}-\w{4}-\w{3}$/); expect(readDuel(code)).toEqual(d); expect(readDuel(code.toLowerCase().replaceAll('-', ''))).toEqual(d)
    expect(new Set(duelKeys(d)).size).toBe(ROUND)
  }
  for (const s of subjects) expect(duelKeys({ subject: s.id, grade: 12, seed: 3 })).toHaveLength(ROUND)
})
test('challenge: wrong codes are refused', () => {
  const code = duelCode({ subject: 'kimi', grade: 9, seed: 1234, score: 6 }).replaceAll('-', '')
  for (const x of ['', 'x', 'ZZZZZZZZZZZ', '0'.repeat(11), code + '1', '<script>alert']) expect(readDuel(x)).toBeNull()
  let through = 0
  for (let i = 0; i < 11; i++) for (const c of 'A7K') if (code[i] !== c && readDuel(code.slice(0, i) + c + code.slice(i + 1))) through++
  expect(through).toBeLessThanOrEqual(1)
})

test('test on paper: groups have the same questions, and the key is right', () => {
  for (const s of subjects) {
    const w = { subject: s.id, grade: 12, topics: [], level: 'both' as const, count: 20 }, keys = paperKeys(w, 4)
    expect(keys.length).toBe(20); expect(new Set(keys).size).toBe(20)
    const [a, b] = [paper(keys, 4, 0), paper(keys, 4, 1)]
    expect(a.map(x => x.q.q).sort()).toEqual(b.map(x => x.q.q).sort()); expect(a.map(x => x.q.q)).not.toEqual(b.map(x => x.q.q))
    for (const x of [...a, ...b]) {
      if (x.q.type === 'choice') expect(x.options![x.key.charCodeAt(0) - 65]).toBe(x.q.options[x.q.right])
      if (x.q.type === 'match') for (const [i, k] of x.key.split(', ').entries()) expect(x.right![k.charCodeAt(1) - 65]).toBe(x.q.pairs[i][1])
      if (x.q.type === 'input') expect(x.key).toContain(x.q.answer)
    }
  }
})
test('test on paper: chosen topics all appear, and nothing else', () => {
  const topics = topicsFor('fizike', 12).slice(0, 3), keys = paperKeys({ subject: 'fizike', grade: 12, topics, level: 'easy', count: 10 }, 1)
  expect([...new Set(keys.map(k => resolve(k)!.topic))].sort()).toEqual([...topics].sort())
})
test('test as text has no app markup', () => {
  expect(flat('**Sa** bën {1/2} + {x + 1/3}?')).toBe('Sa bën 1/2 + (x + 1)/3?')
  const keys = paperKeys({ subject: 'matematike', grade: 9, topics: [], level: 'both', count: 25 }, 8), t = paperText('Test', paper(keys, 8, 0), true)
  expect(t).not.toMatch(/\*\*|\{[^{}]*\/[^{}]*\}/); expect(t).toContain('ÇELËSI')
})

test('no page has the same address as a lesson', () => {
  const main = readFileSync('src/main.tsx', 'utf8'), pages = [...main.matchAll(/at === '([a-z-]+)'/g), ...main.matchAll(/^\s*'?([a-z-]+)'?: (?:\(\) =>|[A-Z])/gm), ...main.matchAll(/'([a-z-]+)': (?:\(\) =>|[A-Z])|(?<=[,{] )([a-z]+): (?:\(\) =>|[A-Z])/g)].map(m => m[1] ?? m[2])
  expect(pages).toContain('te-dhenat'); expect(pages).toContain('sfida'); expect(pages).toContain('formula')
  expect(pages.filter(x => byId(x))).toEqual([])
})
