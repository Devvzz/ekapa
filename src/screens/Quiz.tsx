import { useState } from 'react'
import type { Input, Lesson, Question } from '../content/types'
import { given, isFull, mark, solution } from '../lib/grade'
import { currentStreak, finishQuiz, hardId, noteAnswers, stars } from '../lib/progress'
import { get, memory, today, update } from '../lib/store'
import { log } from '../lib/log'
import { resolve } from '../lib/exam'
import { hintFor, type Hint } from '../lib/hint'
import { Icon, Lines, Rich, Stars } from '../ui/bits'
import { aboutQuestion, Tutor } from './Tutor'

export type Done = { right: boolean; picked: string }
export const daysText = (n: number) => (n === 1 ? '1 ditë' : `${n} ditë`)

function TypeField({ id, q, v, set }: { id: string; q: Input; v: string; set: (v: string) => void }) {
  return <>
    <label htmlFor={id}>Përgjigjja jote</label>
    <div className={'typed' + (q.words ? ' words' : '')}><input id={id} value={v} onChange={e => set(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={q.words ? 80 : 30} />{q.unit && <span>{q.unit}</span>}</div>
    {/* Phone number pads often have no minus or slash key. */}
    {!q.words && <div className="keys">{['−', '/', ','].map(k => <button type="button" key={k} aria-label={{ '−': 'Shto minus', '/': 'Shto vijë thyese', ',': 'Shto presje' }[k]} onClick={() => { set(v + k); document.getElementById(id)?.focus() }}>{k}</button>)}</div>}
  </>
}

function MatchField({ q, v, set }: { q: Extract<Question, { type: 'match' }>; v: string; set: (v: string) => void }) {
  const made = q.pairs.map((_, i) => v.split(',')[i] ?? '')
  const [sel, setSel] = useState(() => Math.max(0, made.indexOf('')))
  // A fixed mixed order, so the right side never lines up with the left.
  const right = [2, 0, 3, 1].filter(i => i < q.pairs.length)
  const link = (r: number) => {
    const next = made.map((x, i) => (i === sel ? String(r) : x === String(r) ? '' : x))
    set(next.join(','))
    const free = next.indexOf('')
    if (free >= 0) setSel(free)
  }
  const letter = (l: number) => 'ABCD'[l]
  return <>
    <p className="note">Zgjidh një kuti majtas, pastaj çiftin e saj djathtas.</p>
    <div className="match">
      <div>{q.pairs.map(([l], i) => <button type="button" key={i} aria-pressed={sel === i} onClick={() => setSel(i)}><i>{letter(i)}</i><Rich t={l} /></button>)}</div>
      <div>{right.map(r => { const l = made.indexOf(String(r)); return <button type="button" key={r} className={l >= 0 ? 'linked' : ''} onClick={() => link(r)}><i>{l >= 0 ? letter(l) : ''}</i><Rich t={q.pairs[r][1]} /></button> })}</div>
    </div>
  </>
}

/** The place to answer any kind of question. The answer is one short text, see lib/grade. */
export function Field({ id, q, v, set }: { id: string; q: Question; v: string; set: (v: string) => void }) {
  if (q.type === 'input') return <TypeField id={id} q={q} v={v} set={set} />
  if (q.type === 'match') return <MatchField q={q} v={v} set={set} />
  return <div className="options" role="radiogroup" aria-label="Përgjigjet">{q.options.map((o, i) =>
    <button type="button" role="radio" aria-checked={v === String(i)} key={i} onClick={() => set(String(i))}><Rich t={o} /></button>)}</div>
}

function AnswerForm({ id, q, onDone }: { id: string; q: Question; onDone: (d: Done) => void }) {
  const [v, setV] = useState(''), [note, setNote] = useState('')
  return <form onSubmit={e => {
    e.preventDefault()
    const r = mark(q, v)
    if (r === 'unreadable') setNote(q.type === 'input' && q.words ? 'Shkruaj përgjigjen me fjalë.' : 'Shkruaj një numër, p.sh. 12, −3, 2,5 ose 3/4.')
    else if (r === 'reduce') setNote('Vlera është e saktë. Tani thjeshtoje thyesën deri në fund.')
    else onDone({ right: r === 'right', picked: given(q, v) })
  }}>
    <Field id={id} q={q} v={v} set={x => { setV(x); setNote('') }} />
    {note && <p className="note" role="alert">{note}</p>}
    <button className="main" disabled={q.type !== 'input' && !isFull(q, v)}>Kontrollo</button>
  </form>
}
/** For exercises made by the AI in the photo helper. */
export const TypeAnswer = (p: { id: string; answer: string; onDone: (d: Done) => void }) =>
  <AnswerForm id={p.id} q={{ type: 'input', q: '', why: '', answer: p.answer }} onDone={p.onDone} />

export const Passage = ({ q }: { q: Question }) => q.text ? <div className="passage"><Lines t={q.text} /></div> : null

/** One question, then at once whether it was right and why. The hint comes only when the student asks for it. */
export function Ask({ q, id, next, hint, onDone, onNext }: { q: Question; id: string; next: string; hint?: Hint | null; onDone?: (right: boolean) => void; onNext: (right: boolean) => void }) {
  const [done, setDone] = useState<Done | null>(null), [help, setHelp] = useState(false)
  return <>
    <Passage q={q} />
    <h2><Rich t={q.q} /></h2>
    {!done && hint && (help ? <section className="rule hint" role="status"><h3>{hint.title}</h3><Lines t={hint.text} /></section> : <button type="button" className="quiet" onClick={() => setHelp(true)}>Më jep një ndihmë</button>)}
    {!done && <AnswerForm id={id} q={q} onDone={d => { setDone(d); onDone?.(d.right) }} />}
    {done && <div className={'verdict ' + (done.right ? 'good' : 'bad')} role="status">
      <h3><Icon n={done.right ? 'check' : 'cross'} />{done.right ? 'Saktë!' : 'Jo tamam'}</h3>
      {!done.right && done.picked && <p>Ti u përgjigje: <Rich t={done.picked} /></p>}
      {!done.right && <p>Përgjigjja e saktë: <b><Rich t={solution(q)} /></b></p>}
      <p><Rich t={q.why} /></p>
      <button className="main" autoFocus onClick={() => onNext(done.right)}>{next}</button>
    </div>}
    {done && !done.right && <Tutor about={aboutQuestion(q, done.picked)} label="Nuk e kuptoj, pyet ndihmësin" />}
  </>
}

export const Bar = ({ at, of }: { at: number; of: number }) =>
  <div className="bar" role="progressbar" aria-label="Pyetjet" aria-valuemin={0} aria-valuemax={of} aria-valuenow={at}><i style={{ width: `${100 * at / of}%` }} /></div>

export function Review({ list }: { list: { q: Question; mine?: string; lesson?: Lesson }[] }) {
  return <ul className="review">{list.map(({ q, mine, lesson }, k) => <li key={k}>
    <p><b><Rich t={q.q} /></b></p>
    {mine && <p>Ti: <Rich t={mine} /></p>}
    <p>Përgjigjja: <Rich t={solution(q)} /></p><p><Rich t={q.why} /></p>
    {lesson && <a className="quiet" href={'#' + lesson.id}>Mësimi: {lesson.title}</a>}
  </li>)}</ul>
}

/** Questions one after another. `keys` (see lib/exam) let the app remember the mistakes, `name` where the student stopped. */
export function Run({ questions, keys, name = '', onEnd }: { questions: Question[]; keys?: string[]; name?: string; onEnd: (wrong: number[]) => void }) {
  const total = questions.length, from = memory.paused.get(name), [i, setI] = useState(from?.i ?? 0), [wrong, setWrong] = useState<number[]>(from?.wrong ?? [])
  const lesson = keys && resolve(keys[i])?.lesson
  return <section className="panel quiz">
    <Bar at={i} of={total} />
    <p className="note">Pyetja {i + 1} nga {total}</p>
    <Ask key={i} id="quiz-answer" q={questions[i]} hint={lesson ? hintFor(questions[i], lesson) : null} next={i + 1 < total ? 'Vazhdo' : 'Shiko rezultatin'} onDone={right => { if (keys) update(s => noteAnswers(s, right ? [keys[i]] : [], right ? [] : [keys[i]])) }} onNext={right => {
      const w = right ? wrong : [...wrong, i]
      setWrong(w)
      if (i + 1 < total) { setI(i + 1); if (name) memory.paused.set(name, { i: i + 1, wrong: w }) } else { memory.paused.delete(name); onEnd(w) }
    }} />
  </section>
}

export function Quiz({ lesson, nextId, hard, onExit }: { lesson: Lesson; nextId?: string; hard?: boolean; onExit: () => void }) {
  const [end, setEnd] = useState<{ earned: number; passed: boolean; right: number; wrong: number[] } | null>(null)
  const list = hard ? lesson.hard : lesson.quiz, id = hard ? hardId(lesson.id) : lesson.id, total = list.length
  if (!end) return <Run questions={list} name={id} keys={list.map((_, i) => `${hard ? 'h' : 'l'}:${lesson.id}:${i}`)} onEnd={wrong => {
    const right = total - wrong.length, r = finishQuiz(get(), id, right, total, today())
    update(() => r.state)
    log('step', `quiz ${id}: ${right}/${total}`)
    setEnd({ earned: r.earned, passed: r.passed, right, wrong })
  }} />
  return <section className="panel end">
    <Stars n={stars(end.right, total)} />
    <h2 tabIndex={-1} ref={e => e?.focus()}>{end.right} nga {total} të sakta</h2>
    <p>{end.passed ? hard ? 'E kalove sfidën. Ky është nivel i lartë!' : 'E kalove mësimin. Punë e mirë!' : 'Ende jo. Shiko shpjegimet më poshtë dhe provo përsëri.'}</p>
    <p><b>+{end.earned} pikë</b>{end.earned === 0 && ' (pikë merr kur e përmirëson rezultatin)'} · {daysText(currentStreak(get(), today()))} radhazi</p>
    {end.wrong.length > 0 && <><h3>Për t’i parë edhe një herë</h3><Review list={end.wrong.map(k => ({ q: list[k] }))} /></>}
    <div className="row">
      {end.passed && nextId && <a className="main" href={'#' + nextId}>Mësimi tjetër</a>}
      <button className={end.passed ? '' : 'main'} onClick={() => setEnd(null)}>Provo përsëri</button>
      <button className="quiet" onClick={onExit}>Kthehu te mësimi</button>
    </div>
  </section>
}
