import { useEffect, useMemo, useState } from 'react'
import { subjectOf } from '../content/subjects'
import { build, examOf, exams, gradeExam, resolve, sizes, sizesOf, type Exam, type Size } from '../lib/exam'
import { given, isFull, mark } from '../lib/grade'
import { log } from '../lib/log'
import { finishExam, noteAnswers, type ExamResult } from '../lib/progress'
import { newSeed } from '../lib/random'
import { get, today, update, useStore } from '../lib/store'
import { Rich, Title } from '../ui/bits'
import { Out } from './Lessons'
import { Bar, Field, Passage, Review } from './Quiz'

const percent = (r: { right: number; total: number }) => Math.round(100 * r.right / r.total)
export const examName = (e: Exam) => `${e.name}, ${e.kind === 'pkab' ? 'klasa 9' : 'Matura'}`

export function ExamList() {
  const s = useStore(), run = s.running && examOf(s.running.id)
  const row = (e: Exam) => {
    const best = s.exams.filter(x => x.id === e.id).reduce((a, x) => Math.max(a, percent(x)), -1)
    return <a className="lesson" key={e.id} href={'#provim-' + e.id}><span><b>{e.name}</b><small>{e.parts.length} tema{!e.weighted && ', me peshë të njëjtë'}</small></span>{best >= 0 ? <b className="best">{best}%</b> : <small className="new">Provo</small>}</a>
  }
  return <div className="page">
    <Title>Provime prove</Title>
    <p>Pyetje të reja çdo herë, me temat dhe peshat e programeve shqiptare 2026–2027. Në fund sheh cilat tema duhet të përsërisësh.</p>
    {run && <section className="rule"><h2>Ke një provim të hapur</h2><p>{examName(run)}. Ora vazhdon.</p><a className="main" href={'#provim-' + run.id}>Vazhdo provimin</a></section>}
    <div className="topics">
      <section><h2>Klasa 9: Provimet Kombëtare (PKAB)</h2>{exams.filter(e => e.kind === 'pkab').map(row)}
        <h2 className="gap">Stërvitje</h2>
        <a className="lesson" href="#ushtrime"><span><b>Ushtrime pa fund</b><small>Me numra të rinj, sa të duash</small></span><small className="new">Hape</small></a>
        <a className="lesson" href="#ese"><span><b>Shkruaj një ese</b><small>Tema, listë kontrolli dhe këshilla</small></span><small className="new">Hape</small></a>
        <a className="lesson" href="#si-te-mesosh-per-provimin"><span><b>Si të përgatitesh</b><small>Plani, koha dhe qetësia</small></span><small className="new">Lexo</small></a></section>
      <section><h2>Matura Shtetërore</h2>{exams.filter(e => e.kind === 'matura').map(row)}</section>
    </div>
    <p className="note">Këto nuk janë teste zyrtare. Pyetjet i kemi shkruar vetë. Testet dhe modelet zyrtare gjenden te <Out s={{ name: 'qsha.gov.al', url: 'https://qsha.gov.al/' }} />.</p>
  </div>
}

const clock = (ms: number) => {
  const t = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, p = (n: number) => String(n).padStart(2, '0')
  return (h ? h + ':' + p(m) : m) + ':' + p(t % 60)
}
export function Clock({ end, onEnd }: { end: number; onEnd: () => void }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const over = now >= end
  useEffect(() => { if (over) onEnd() }, [over])
  return <span className={'clock' + (end - now < 300_000 ? ' last' : '')} role="timer" aria-label="Koha e mbetur">{clock(end - now)}</span>
}

type Finished = { result: ExamResult; earned: number; keys: string[]; answers: string[]; late: boolean }

function Paper({ e, onEnd }: { e: Exam; onEnd: (f: Finished) => void }) {
  const run = useStore().running!, [i, setI] = useState(0), [sure, setSure] = useState(false)
  const items = useMemo(() => run.keys.map(k => resolve(k)!), [run.keys]), x = items[i], total = items.length
  const full = items.map((q, k) => isFull(q.q, run.answers[k])), open = full.filter(f => !f).length
  const go = (n: number) => { setI(n); setSure(false); document.getElementById('exam-top')?.scrollIntoView({ block: 'start' }) }
  const hand = (late = false) => {
    const r = get().running
    if (!r) return
    const result = gradeExam(e, r.keys, r.answers, Date.now()), ok = (k: string, i: number) => mark(resolve(k)!.q, r.answers[i]) === 'right'
    // Questions left empty are not mistakes.
    const noted = noteAnswers(get(), r.keys.filter(ok), r.keys.filter((k, i) => !ok(k, i) && isFull(resolve(k)!.q, r.answers[i]))), f = finishExam(noted, result, today())
    update(() => f.state); log('step', `exam ${e.id}: ${result.right}/${result.total}`)
    onEnd({ result, earned: f.earned, keys: r.keys, answers: r.answers, late })
  }
  return <section className="panel quiz" id="exam-top">
    <div className="examhead"><p className="note">Pyetja {i + 1} nga {total}</p><Clock end={run.end} onEnd={() => hand(true)} /></div>
    <Bar at={total - open} of={total} />
    <Passage q={x.q} />
    <h2><Rich t={x.q.q} /></h2>
    <Field key={i} id="exam-answer" q={x.q} v={run.answers[i]} set={v => update(s => s.running ? { ...s, running: { ...s.running, answers: s.running.answers.map((a, k) => (k === i ? v : a)) } } : s)} />
    <div className="row"><button disabled={!i} onClick={() => go(i - 1)}>Mbrapa</button>{i + 1 < total ? <button className="main" onClick={() => go(i + 1)}>Përpara</button> : <button className="main" onClick={() => setSure(true)}>Dorëzo</button>}</div>
    <div className="dots" role="group" aria-label="Shko te pyetja">{items.map((_, k) => <button key={k} className={full[k] ? 'full' : ''} aria-current={k === i ? 'step' : undefined} aria-label={`Pyetja ${k + 1}${full[k] ? ', me përgjigje' : ''}`} onClick={() => go(k)}>{k + 1}</button>)}</div>
    {sure ? <div className="careful" role="alertdialog" aria-label="Dorëzimi"><p>{open ? `Ke ende ${open} pyetje pa përgjigje. Ta dorëzojmë?` : 'Iu përgjigje të gjitha pyetjeve. Ta dorëzojmë?'}</p><div className="row"><button className="main" onClick={() => hand()}>Po, dorëzoje</button><button onClick={() => setSure(false)}>Jo ende</button></div></div>
      : i + 1 < total && <button className="quiet" onClick={() => setSure(true)}>Dorëzo provimin</button>}
  </section>
}

export const Parts = ({ parts }: { parts: ExamResult['parts'] }) => <>{parts.map(p => <div className="topic" key={p.name}><span>{p.name}</span><div className="bar"><i style={{ width: `${percent(p)}%` }} /></div><small>{p.right} nga {p.total}</small></div>)}</>

function Result({ e, f, again }: { e: Exam; f: Finished; again: () => void }) {
  const items = f.keys.map((k, i) => ({ ...resolve(k)!, a: f.answers[i] })), wrong = items.filter(x => mark(x.q, x.a) !== 'right')
  const weak = [...f.result.parts].sort((a, b) => a.right / a.total - b.right / b.total)[0], p = percent(f.result)
  return <section className="panel end">
    {f.late && <p>Koha mbaroi, prandaj provimi u dorëzua vetë.</p>}
    <p className="score">{p}%</p>
    <h2 tabIndex={-1} ref={x => x?.focus()}>{f.result.right} nga {f.result.total} të sakta</h2>
    <p>{p >= 80 ? 'Shumë mirë! Je gati për pyetje më të vështira.' : p >= 50 ? 'Mirë. Me pak përsëritje ngjitesh shpejt.' : 'Tani e di ku të fillosh. Merr një temë në ditë.'} <b>+{f.earned} pikë</b></p>
    <h3>Sipas temave</h3><Parts parts={f.result.parts} />
    {weak && weak.right < weak.total && <p>Fillo përsëritjen te <b>{weak.name}</b>.</p>}
    <div className="row"><button className="main" onClick={again}>Provim i ri</button><a className="button" href={'#lenda-' + e.subject}>Mësimet: {subjectOf(e.subject)?.name}</a></div>
    {wrong.length > 0 && <><h3>Gabimet, me shpjegim</h3><Review list={wrong.map(x => ({ q: x.q, mine: isFull(x.q, x.a) ? given(x.q, x.a) || 'çifte të gabuara' : 'pa përgjigje', lesson: x.lesson }))} /></>}
  </section>
}

export function ExamPage({ e }: { e: Exam }) {
  const s = useStore(), run = s.running, [size, setSize] = useState<Size>('short'), [done, setDone] = useState<Finished | null>(null)
  const mine = run?.id === e.id, broken = mine && run.keys.some(k => !resolve(k)), old = s.exams.filter(x => x.id === e.id)
  const start = () => { const keys = build(e, size, newSeed()), at = Date.now(); setDone(null); update(x => ({ ...x, running: { id: e.id, start: at, end: at + sizes[size].minutes * 60_000, keys, answers: keys.map(() => '') } })); window.scrollTo(0, 0) }
  // An app update removed one of its questions: the exam cannot go on.
  useEffect(() => { if (broken) update(x => ({ ...x, running: null })) }, [broken])
  const sum = e.parts.reduce((a, p) => a + p.weight, 0)
  return <div className="page narrow">
    <a className="quiet" href="#provimet">Të gjitha provimet</a>
    <Title>{examName(e)}</Title>
    {done ? <Result e={e} f={done} again={() => setDone(null)} /> : mine && !broken ? <Paper e={e} onEnd={f => { setDone(f); window.scrollTo(0, 0) }} /> : <>
      {run && examOf(run.id) && <p className="careful">Ke të hapur edhe provimin <a href={'#provim-' + run.id}>{examName(examOf(run.id)!)}</a>. Nëse nis këtë, ai fshihet.</p>}
      <section><h2>Çfarë përmban</h2>{e.parts.map(p => <div className="topic" key={p.name}><span>{p.name}</span><div className="bar"><i style={{ width: `${100 * p.weight / sum}%` }} /></div><small>{e.weighted && `${p.weight}%`}</small></div>)}
        <p className="note">{e.weighted ? 'Peshat vijnë nga: ' : 'Programi nuk jep pesha të qarta, prandaj temat janë njësoj. Burimi: '}<Out s={e.source} />.{e.subject === 'gjuhe-shqipe' && ' Esenë e vërtetë ushtroje te “Shkruaj një ese”.'}</p></section>
      <section><h2>Sa kohë ke?</h2><div className="modes" role="radiogroup" aria-label="Gjatësia">{sizesOf(e).map(k => { const n = build(e, k, 1).length; return <button key={k} role="radio" aria-checked={size === k} onClick={() => setSize(k)}><b>{{ short: 'I shkurtër', full: 'I plotë', hard: 'I vështirë' }[k]}</b><small>{n} pyetje, deri {{ short: '30 minuta', full: '2 orë e 30 minuta', hard: '2 orë' }[k]}</small></button> })}</div></section>
      <button className="main big" onClick={start}>Fillo provimin</button>
      <p className="note">Mund ta mbyllësh faqen dhe të kthehesh; ora vazhdon. Përgjigjet i sheh vetëm në fund.</p>
      {old.length > 0 && <section><h2>Herët e tjera</h2><ul className="plain">{old.slice(0, 6).map(x => <li key={x.at}><b>{percent(x)}%</b> · {x.right} nga {x.total} · {new Date(x.at).toLocaleDateString('sq')}</li>)}</ul></section>}
    </>}
  </div>
}
