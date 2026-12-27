import type { Lesson, Question } from './types'

/*
Lessons are plain text files, so a teacher can read and correct them without knowing code.

# id | klasa | tema | titulli | fjalë kyçe        starts a lesson
. text           a paragraph of the introduction (one or more)
> text           the rule
~ text           the example task
+ title | text   one step of the example
= text           the answer of the example
! text           the common mistake
@ name | url     an official page to read more (optional)
" text           a reading passage for all the questions after it (optional)

? question       then ONE of these kinds of answer:
* right / - wrong                  choices
$ answer | unit | calculation      a typed number (unit and calculation may be left out)
$$ answer ; other spelling         typed words
a => b                             pairs to match
: text           why the answer is right

The deeper layer, in lende/thelle/:
#+ id            adds to a lesson that already exists
& title | text   a deeper paragraph: theory, a proof, a connection
~ + =            again: one more worked example
?? question      a hard question, for the "Sfida" quiz
*/

/** Mixes the choices the same way every time, so the right one is not always first. */
function mix<T>(items: T[], key: string): T[] {
  let h = 2166136261
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ i
    const j = (h >>> 0) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** `base` are the lessons that `#+ id` may add to. */
export function parseLessons(subject: string, src: string, base: Lesson[] = [], high = false): Lesson[] {
  const out: Lesson[] = []
  let l: Lesson | undefined, passage = '', q: { q: string; right: string[]; wrong: string[]; typed?: string; words?: string; pairs: [string, string][]; why: string; text?: string; hard: boolean } | undefined
  const fail = (n: number, m: string): never => { throw new Error(`${subject}.txt line ${n + 1}: ${m}`) }
  const finish = (n: number) => {
    if (!q || !l) return
    const base = { q: q.q, why: q.why || fail(n, `no ": why" for "${q.q}"`), ...(q.text && { text: q.text }) }
    let done: Question
    if (q.pairs.length) done = { type: 'match', pairs: q.pairs, ...base }
    else if (q.words) {
      const [answer, ...also] = q.words.split(';').map(x => x.trim())
      done = { type: 'input', words: true, answer, also, ...base }
    } else if (q.typed) {
      const [answer, unit, calc] = q.typed.split('|').map(x => x.trim())
      done = { type: 'input', answer, ...(unit && { unit }), ...(calc && { calc }), ...base }
    } else {
      if (q.right.length !== 1 || !q.wrong.length) fail(n, `"${q.q}" needs one right and some wrong answers`)
      const options = mix([...q.right, ...q.wrong], q.q)
      done = { type: 'choice', options, right: options.indexOf(q.right[0]), ...base }
    }
    ;(q.hard ? l.hard : l.quiz).push(done)
    q = undefined
  }
  const lines = src.split(/\r?\n/)
  lines.forEach((raw, n) => {
    const line = raw.trim()
    if (!line || line.startsWith('//')) return
    const cut = line.indexOf(' '), mark = cut < 0 ? line : line.slice(0, cut), text = cut < 0 ? '' : line.slice(cut + 1).trim()
    if (mark === '#+') {
      finish(n); passage = ''
      l = base.find(x => x.id === text) ?? fail(n, `no lesson "${text}" to add to`)
      return
    }
    if (mark === '#') {
      finish(n); passage = ''
      const [id, grade, topic, title, words = ''] = text.split('|').map(x => x.trim())
      if (!title) fail(n, 'a lesson needs id | grade | topic | title')
      out.push(l = { id, subject, topic, title, grade: Number(grade), minutes: 0, words, intro: [], rule: '', example: { task: '', steps: [], answer: '' }, mistake: '', quiz: [], deep: [], more: [], hard: [], ...(high && { high }) })
      return
    }
    if (!l) return fail(n, 'text before the first lesson')
    if (mark === '?' || mark === '??') { finish(n); q = { hard: mark === '??', q: text, right: [], wrong: [], pairs: [], why: '', ...(passage && { text: passage }) }; return }
    if (mark === '"') { finish(n); passage = text; return }
    if (q) {
      if (mark === '*') q.right.push(text)
      else if (mark === '-') q.wrong.push(text)
      else if (mark === '$$') q.words = text
      else if (mark === '$') q.typed = text
      else if (mark === ':') q.why = text
      else if (line.includes(' => ')) q.pairs.push(line.split(' => ').map(x => x.trim()) as [string, string])
      else fail(n, `cannot read "${line.slice(0, 40)}"`)
      return
    }
    const ex = l.more.at(-1) ?? l.example
    if (mark === '&') { const [title, ...rest] = text.split('|'); l.deep.push({ title: title.trim(), text: rest.join('|').trim() }) }
    else if (mark === '.') l.intro.push(text)
    else if (mark === '>') l.rule = text
    else if (mark === '~') { if (l.example.task) l.more.push({ task: text, steps: [], answer: '' }); else l.example.task = text }
    else if (mark === '+') { const [title, ...rest] = text.split('|'); ex.steps.push({ title: title.trim(), text: rest.join('|').trim() }) }
    else if (mark === '=') ex.answer = text
    else if (mark === '!') l.mistake = text
    else if (mark === '@') { const [name, url] = text.split('|').map(x => x.trim()); l.source = { name, url } }
    else fail(n, `cannot read "${line.slice(0, 40)}"`)
  })
  finish(lines.length)
  for (const x of new Set([...out, ...base])) {
    const chars = JSON.stringify(x).length
    // Maths lessons with moving pictures already say how long they take.
    if (x.widget) continue
    x.minutes = Math.max(4, Math.round(chars / 450))
  }
  return out
}
