import { useEffect, useRef, useState } from 'react'
import type { Lesson, Question } from '../content/types'
import { tutor, type Said } from '../lib/ai'
import { solution } from '../lib/grade'
import { followupsLeft, use } from '../lib/progress'
import { get, setDebug, today, update, useDebug, useStore } from '../lib/store'
import { Lines } from '../ui/bits'
import { codeOf, NotAlone, Trouble, type Problem } from '../ui/trouble'

const quick = ['Shpjegoma më thjeshtë', 'Më jep një shembull tjetër', 'Ku më duhet kjo?']
/** What the AI may rely on: the lesson itself. */
export const aboutLesson = (l: Lesson) => [`Lesson: ${l.title} (${l.topic}, grade ${l.grade})`, ...l.intro, 'Rule: ' + l.rule, 'Example: ' + l.example.task, ...l.example.steps.map(x => `${x.title}: ${x.text}`), 'Answer: ' + l.example.answer, 'Common mistake: ' + l.mistake, ...l.deep.map(d => `${d.title}: ${d.text}`)].join('\n').slice(0, 6000)
export const aboutQuestion = (q: Question, picked: string) => [q.text ?? '', 'Question: ' + q.q, q.type === 'choice' ? 'Choices: ' + q.options.join(' | ') : '', 'Right answer: ' + solution(q), 'Why: ' + q.why, picked && 'The student answered: ' + picked].filter(Boolean).join('\n')

/** Questions to the AI about one lesson or one exercise. */
export function Tutor({ about, label }: { about: string; label: string }) {
  const s = useStore(), debug = useDebug(), [open, setOpen] = useState(false), [talk, setTalk] = useState<Said[]>([]), [text, setText] = useState(''), [asked, setAsked] = useState(''), [problem, setProblem] = useState<Problem | null>(null), [danger, setDanger] = useState(false)
  const stop = useRef<AbortController | null>(null), left = debug.limit ? 0 : followupsLeft(s, today())
  useEffect(() => () => stop.current?.abort(), [])
  const send = async (q: string) => {
    q = q.trim()
    if (!q || stop.current) return
    if (!left) return setProblem('follow')
    const c = new AbortController(); stop.current = c; setAsked(q); setProblem(null)
    try {
      const r = await tutor({ about, talk, question: q, grade: get().grade }, c.signal)
      update(x => use(x, 'followups', today()))
      if (r.status === 'danger') setDanger(true); else setTalk(t => [...t, { me: q, ai: r.text }])
      setText(old => (old.trim() === q ? '' : old))
    } catch (e) { const k = codeOf(e); if (k !== 'stopped') setProblem(k) } finally { stop.current = null; setAsked('') }
  }
  if (!open) return <p className="ask-open"><button onClick={() => setOpen(true)}>{label}</button></p>
  if (danger) return <NotAlone back={() => { setDanger(false); setOpen(false) }} />
  return <section className="tutor" aria-label="Pyet ndihmësin"><h2>Pyet ndihmësin</h2>
    {debug.practice && <p className="example">Do të shohësh një përgjigje shembull, jo përgjigjen për pyetjen tënde. <button className="quiet" onClick={() => setDebug({ practice: false })}>Fik shembullin</button></p>}
    <div aria-live="polite">{talk.map((t, i) => <div className="said" key={i}><p className="me">{t.me}</p><div className="ai"><Lines t={t.ai} /></div></div>)}{asked && <p className="me">{asked}</p>}</div>
    {asked && <div className="busy" role="status"><i /><span>Po mendoj…</span><button className="quiet" onClick={() => stop.current?.abort()}>Ndalo</button></div>}
    <Trouble problem={problem} set={setProblem} />
    {!asked && <><div className="row">{quick.map(q => <button className="pill" key={q} onClick={() => void send(q)}>{q}</button>)}</div>
      <form onSubmit={e => { e.preventDefault(); void send(text) }}><label htmlFor="question">Pyetja jote</label><textarea id="question" rows={2} maxLength={500} value={text} onChange={e => setText(e.target.value)} placeholder="Shkruaj çfarë nuk kupton" /><button className="main" disabled={!text.trim()}>Pyet</button></form></>}
    <p className="note">Përgjigjet i bën inteligjenca artificiale dhe mund të gabojë. Sot të kanë mbetur {left} pyetje.</p></section>
}
