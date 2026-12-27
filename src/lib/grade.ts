import type { Question } from '../content/types'
import { checkAnswer, type Verdict } from './answers'

// An answer in progress is one short text, so it can be saved and marked later:
// choice "2", typed "3/4", match "1,0,,3" (for each left box, the number of its pair; empty = not yet).

export const isFull = (q: Question, v: string) =>
  q.type === 'match' ? v.split(',').length === q.pairs.length && v.split(',').every(Boolean) : v.trim() !== ''

export function mark(q: Question, v: string): Verdict {
  if (!isFull(q, v)) return 'unreadable'
  if (q.type === 'choice') return Number(v) === q.right ? 'right' : 'wrong'
  if (q.type === 'match') return v.split(',').every((x, i) => Number(x) === i) ? 'right' : 'wrong'
  return checkAnswer(v, q.answer, q)
}

export const solution = (q: Question) =>
  q.type === 'choice' ? q.options[q.right]
    : q.type === 'input' ? q.answer + (q.unit && !q.answer.includes(q.unit) ? ' ' + q.unit : '')
      : q.pairs.map(p => p.join(' → ')).join(';  ')

export const given = (q: Question, v: string) => (q.type === 'choice' ? q.options[Number(v)] ?? '' : q.type === 'input' ? v : '')
