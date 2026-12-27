// A hint before the answer, made from the lesson itself. It needs no AI and no internet.
import type { Lesson, Question } from '../content/types'
import { solution } from './grade'

const plain = (s: string) => s.toLowerCase().replace(/[*{}]/g, '').replace(/−/g, '-').replace(/\s+/g, ' ').trim()
const letter = /[\p{L}\p{N}]/u
/** Is it there as a whole word? */
function says(text: string, x: string): boolean {
  for (let i = text.indexOf(x); x && i >= 0; i = text.indexOf(x, i + 1)) if (!letter.test(text[i - 1] ?? '') && !letter.test(text[i + x.length] ?? '')) return true
  return false
}
/** True when the text already says the answer. */
export function tells(text: string, q: Question): boolean {
  const all = q.type === 'match' ? q.pairs.map(p => p[1]) : q.type === 'choice' ? [q.options[q.right]] : [q.answer, solution(q), ...(q.also ?? [])]
  const t = plain(text), has = all.filter(a => says(t, plain(a))).length
  return q.type === 'match' ? has > 1 : has > 0
}
export interface Hint { title: string; text: string }
/** The rule first; if it would give the answer away, the start of the worked example or the usual mistake. */
export function hintFor(q: Question, l: Lesson): Hint | null {
  const first = l.example.steps[0]
  return [
    { title: 'Kujto rregullin', text: l.rule },
    { title: 'Mendo si te ky shembull', text: `${l.example.task}\n${first.title}: ${first.text}` },
    { title: 'Kujdes nga ky gabim', text: l.mistake },
    ...l.intro.map(text => ({ title: 'Nga mësimi', text })),
  ].find(h => !tells(h.text, q)) ?? null
}
