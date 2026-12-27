// Text may use {3/4} for a stacked fraction and **word** for bold.

export type WidgetName =
  | 'line' | 'order' | 'fraction' | 'fractionAdd' | 'fractionTimes'
  | 'percent' | 'ratio' | 'balance' | 'area' | 'pythagoras'

interface Base {
  q: string
  /** Shown after answering: why the right answer is right. */
  why: string
  /** A reading passage shown above the question. */
  text?: string
  /** Same value as the right answer, worked out by the calculator in the tests. */
  calc?: string
}
export interface Choice extends Base { type: 'choice'; options: string[]; right: number }
/** `words`: the answer is text, with other accepted spellings in `also`. */
export interface Input extends Base { type: 'input'; answer: string; unit?: string; reduced?: boolean; words?: boolean; also?: string[] }
export interface Match extends Base { type: 'match'; pairs: [string, string][]; numeric?: boolean }
export type Question = Choice | Input | Match

export interface Example { task: string; steps: { title: string; text: string }[]; answer: string }

export interface Lesson {
  id: string
  subject: string
  topic: string
  title: string
  grade: number
  minutes: number
  words: string
  intro: string[]
  rule: string
  example: Example
  widget?: WidgetName
  widgetText?: string
  mistake: string
  /** An official page to read more. */
  source?: { name: string; url: string }
  quiz: Question[]
  /** The second layer: theory, proofs and harder worked examples. */
  deep: { title: string; text: string }[]
  more: Example[]
  /** The third layer: hard questions, with their own result. */
  hard: Question[]
  /** A whole lesson above the basic course. */
  high?: boolean
}
