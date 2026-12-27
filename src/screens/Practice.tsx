import { useMemo, useState } from 'react'
import { subjects } from '../content/subjects'
import { daily, resolve } from '../lib/exam'
import { make, makers, makerOf } from '../lib/practice'
import { countPractice, currentStreak, finishDaily, noteAnswers } from '../lib/progress'
import { newSeed } from '../lib/random'
import { get, today, update, useStore } from '../lib/store'
import { Title } from '../ui/bits'
import { Ask, daysText, Review, Run } from './Quiz'

export function Practice() {
  const [id, setId] = useState(''), [seed, setSeed] = useState(newSeed), [score, setScore] = useState({ right: 0, total: 0 })
  const m = makerOf(id), q = useMemo(() => make(id, seed), [id, seed])
  if (!m || !q) return <div className="page"><a className="quiet" href="#provimet">Provimet</a><Title>Ushtrime pa fund</Title><p>Zgjidh një lloj. Numrat janë të rinj çdo herë dhe shpjegimi vjen menjëherë.</p>
    {subjects.filter(s => makers.some(x => x.subject === s.id)).map(s => <section key={s.id}><h2>{s.name}</h2><div className="row">{makers.filter(x => x.subject === s.id).map(x => <button key={x.id} onClick={() => { setId(x.id); setSeed(newSeed()); setScore({ right: 0, total: 0 }); window.scrollTo(0, 0) }}>{x.name}</button>)}</div></section>)}</div>
  return <div className="page narrow"><button className="quiet" onClick={() => setId('')}>Lloje të tjera</button><Title key={id}>{m.name}</Title>
    <section className="panel quiz"><p className="note" role="status">{score.total ? `${score.right} nga ${score.total} të sakta` : 'Ushtrimi i parë'}</p>
      <Ask key={seed} id="practice-answer" q={q} next="Tjetrin" onDone={right => { setScore(s => ({ right: s.right + (right ? 1 : 0), total: s.total + 1 })); update(s => countPractice(right ? s : noteAnswers(s, [], [`g:${id}:${seed}`]), right, today())) }} onNext={() => setSeed(newSeed())} /></section></div>
}

export function Daily() {
  const [n, setN] = useState(0)
  return <DailyPage key={n} again={() => { setN(n + 1); window.scrollTo(0, 0) }} />
}
function DailyPage({ again }: { again: () => void }) {
  const s = useStore(), t = today()
  // Fixed when the page opens, so nothing changes under the student at midnight.
  const [day] = useState(t), [keys] = useState(() => daily(day, get().grade)), [items] = useState(() => keys.map(k => resolve(k)!)), [end, setEnd] = useState<{ earned: number; wrong: number[] } | null>(null)
  const played = s.daily.day === day
  return <div className="page narrow"><Title>Kuizi i ditës</Title>
    {end ? <section className="panel end"><p className="score">{items.length - end.wrong.length}/{items.length}</p><h2 tabIndex={-1} ref={x => x?.focus()}>{end.wrong.length ? 'Mirë! Nesër ka pyetje të reja.' : 'Të gjitha saktë!'}</h2>
      <p><b>+{end.earned} pikë</b> · {daysText(currentStreak(s, t))} radhazi</p>
      {end.wrong.length > 0 && <Review list={end.wrong.map(k => items[k])} />}
      <div className="row"><a className="main" href="#mesimet">Shiko lëndët</a><a className="button" href="#ushtrime">Ushtrime pa fund</a></div></section>
      : played && t !== day ? <section className="panel"><h2>Ka një kuiz të ri</h2><p>Dje pate {s.daily.right} nga {s.daily.total}.</p><button className="main" onClick={again}>Luaj kuizin e sotëm</button></section>
      : played ? <section className="panel"><h2>E bëre për sot: {s.daily.right} nga {s.daily.total}</h2><p>Nesër ka pesë pyetje të reja.</p><a className="main" href="#ushtrime">Ushtrime pa fund</a></section>
        : <><p>Pesë pyetje nga pesë lëndë.</p><Run questions={items.map(x => x.q)} keys={keys} onEnd={wrong => { const r = finishDaily(get(), items.length - wrong.length, items.length, day); update(() => r.state); setEnd({ earned: r.earned, wrong }) }} /></>}
  </div>
}
