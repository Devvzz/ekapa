import type { Lesson } from '../content/types'
import { checkAnswer, fold, parseNumber } from './answers'
import { near, tryEvaluate } from './calc'

/** Broken fractions or bold text, and calculations that are not true. */
export function checkText(t: string, say: (m: string) => void) {
  if (!t.trim()) say('empty text')
  // Braces are a {3/4} fraction, a set such as {2; 4} or a line of code; only a half-written fraction is a mistake.
  if ((t.match(/\{/g) ?? []).length !== (t.match(/\}/g) ?? []).length || (t.match(/\{[^{}]*\/[^{}]*\}/g) ?? []).some(f => !/^\{[^{}/]+\/[^{}/]+\}$/.test(f))) say('broken fraction in: ' + t)
  if ((t.replace(/(^|\s)\*\*(?=\s)/g, '').match(/\*\*/g) ?? []).length % 2) say('broken bold in: ' + t)
  // Every "a = b" made only of numbers must be true.
  const plain = t.replace(/\{([^{}/]+)\/([^{}/]+)\}/g, '(($1)/($2))').replace(/(\d): /g, '$1. ')
  for (const m of plain.matchAll(/[\d√(−][\d\s,()⁰¹²³⁴⁵⁶⁷⁸⁹⁻√+−×:/%]*(?:=\s*[\d√(−][\d\s,()⁰¹²³⁴⁵⁶⁷⁸⁹⁻√+−×:/%]*)+/g)) {
    // Skip pieces of an equation with an unknown, such as the "3 = 11" in "2x + 3 = 11".
    const before = plain.slice(0, m.index), after = plain.slice(m.index + m[0].length)
    if ((/^[+−×:]/.test(m[0]) && /[\p{L}⁰¹²³⁴⁵⁶⁷⁸⁹)]\s*$/u.test(before)) || /[₀-₉′]\s*$|[\p{L}₀-₉][⁰¹²³⁴⁵⁶⁷⁸⁹]*\s*[+−×:]\s*$|[\p{L}₀-₉°|\]][⁰¹²³⁴⁵⁶⁷⁸⁹]*\(?$|[|\])]\s*[+−×:]?\s*$|(?:ln|log|sin|cos|tg)\s*$/u.test(before) || /^\s*[?xyabcn]\b|^[?\p{L}|°]/u.test(after)) continue
    const parts = m[0].split('=').map(p => tryEvaluate(p.replace(/[\s,:]+$/, '')))
    if (parts.every(p => p !== null) && !parts.every(p => near(p!, parts[0]!))) say('false equation: ' + m[0])
  }
}

/** Checks every lesson and quiz. Runs in the tests and from the debug screen. */
export function verifyLessons(all: Lesson[]): string[] {
  const bad: string[] = []
  const ids = new Set<string>()
  for (const l of all) {
    const say = (m: string) => bad.push(`${l.id}: ${m}`)
    if (ids.has(l.id)) say('duplicate id')
    ids.add(l.id)
    if (!/^[a-z0-9-]+$/.test(l.id)) say('id must be plain letters')
    const texts = [l.title, l.rule, l.mistake, ...(l.widget ? [l.widgetText ?? ''] : []), l.example.task, l.example.answer, ...l.intro,
      ...l.example.steps.flatMap(s => [s.title, s.text]), ...l.deep.flatMap(d => [d.title, d.text]), ...l.more.flatMap(e => [e.task, e.answer, ...e.steps.flatMap(s => [s.title, s.text])]),
      ...[...l.quiz, ...l.hard].flatMap(q => [q.q, q.why, ...(q.text === undefined ? [] : [q.text])])]
    if (/[{}*]/.test(l.title)) say('the title cannot hold a fraction or bold text')
    if (!l.example.steps.length) say('example has no steps')
    if (!Number.isInteger(l.grade) || l.grade < 6 || l.grade > 12) say('grade must be 6 to 12')
    if (l.source && !/^https:\/\//.test(l.source.url)) say('source needs an https address')
    for (const t of texts) {
      checkText(t, say)
    }
    if (l.quiz.length < 5) say('too few questions')
    if (l.hard.length && l.hard.length < 3) say('too few hard questions')
    if (l.more.some(e => !e.steps.length)) say('second example has no steps')
    const asked = [...l.quiz, ...l.hard].map(q => q.q + (q.text ?? ''))
    if (new Set(asked).size !== asked.length) say('repeated question')
    ;[...l.quiz, ...l.hard].forEach((q, i) => {
      const at = i < l.quiz.length ? `question ${i + 1}` : `hard question ${i + 1 - l.quiz.length}`
      const want = q.calc === undefined ? null : tryEvaluate(q.calc)
      if (q.calc !== undefined && want === null) say(`${at}: calc cannot be worked out`)
      if (q.type === 'choice') {
        if (!q.options[q.right]) say(`${at}: no right option`)
        if (new Set(q.options).size !== q.options.length) say(`${at}: repeated option`)
        if (want !== null) q.options.forEach((o, k) => {
          const v = tryEvaluate(o.replace('€', ''))
          if (v === null) return say(`${at}: option "${o}" is not a number`)
          if (near(v, want) !== (k === q.right)) say(`${at}: option "${o}" is marked wrongly`)
        })
      }
      if (q.type === 'input') {
        if (q.words) { /* text answer: nothing to calculate */ }
        else if (want === null) { if (['matematike', 'fizike', 'kimi'].includes(l.subject)) say(`${at}: typed answer needs a calc`); else if (parseNumber(q.answer) === null) say(`${at}: answer is not a number`) }
        else if (!near(parseNumber(q.answer) ?? NaN, want)) say(`${at}: answer ${q.answer} is not ${want}`)
        if (checkAnswer(q.answer, q.answer, q) !== 'right') say(`${at}: own answer is rejected`)
      }
      if (q.type === 'match') {
        if (q.pairs.length < 3 || q.pairs.length > 4) say(`${at}: needs 3 or 4 pairs`)
        if (new Set(q.pairs.map(p => fold(p[1]))).size !== q.pairs.length) say(`${at}: repeated match`)
        if (q.numeric) q.pairs.forEach(([a, b]) => {
          const x = tryEvaluate(a), y = tryEvaluate(b)
          if (x === null || y === null || !near(x, y)) say(`${at}: ${a} does not match ${b}`)
        })
      }
    })
  }
  return bad
}
