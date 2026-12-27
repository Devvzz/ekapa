import { useEffect, useState } from 'react'
import { pairsFor, type Card } from '../lib/cards'
import { timeline, type Event } from '../lib/extras'
import { subjects } from '../content/subjects'
import { newSeed, random } from '../lib/random'
import { claims, type Claim } from '../lib/study'
import { get, today, update, useStore } from '../lib/store'
import { finishOwn, noteAnswers } from '../lib/progress'
import { many, Rich, Title } from '../ui/bits'

const SECONDS = 60

export function Sprint() {
  const best = useStore().games.sprint
  const [list, setList] = useState<Claim[]>([]), [i, setI] = useState(0), [end, setEnd] = useState(0), [now, setNow] = useState(0), [score, setScore] = useState(0), [wrong, setWrong] = useState<Claim[]>([]), [last, setLast] = useState<{ ok: boolean; c: Claim } | null>(null), [record, setRecord] = useState(false)
  const playing = end > 0 && now < end && i < list.length, over = end > 0 && !playing
  useEffect(() => { if (!playing) return; const t = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(t) }, [playing])
  useEffect(() => {
    if (!over) return
    setRecord(score > get().games.sprint)
    update(s => finishOwn(noteAnswers({ ...s, games: { ...s.games, sprint: Math.max(s.games.sprint, score) } }, [], wrong.map(c => c.key)), Math.ceil(score / 2), today()))
  }, [over])
  const start = () => { setList(claims(get().grade, newSeed())); setI(0); setScore(0); setWrong([]); setLast(null); setNow(Date.now()); setEnd(Date.now() + SECONDS * 1000) }
  const say = (v: boolean) => { const c = list[i], ok = v === c.right; setLast({ ok, c }); if (ok) setScore(score + 1); else { setScore(Math.max(0, score - 1)); setWrong([...wrong, c]) } setI(i + 1) }
  const c = list[i]
  return <div className="page narrow"><a className="quiet" href="#perserit">Përsërit</a><Title>60 sekonda</Title>
    {playing ? <section className="panel quiz"><div className="examhead"><p><b>{score}</b> pikë</p><span className={'clock' + (end - now < 10_000 ? ' last' : '')} role="timer" aria-label="Koha e mbetur">{Math.ceil((end - now) / 1000)}</span></div>
      <div className="bar"><i style={{ width: `${(end - now) / SECONDS / 10}%` }} /></div>
      <p className="claimq"><Rich t={c.q} /></p><p className="claim"><Rich t={c.says} /></p>
      <div className="two"><button onClick={() => say(true)}>Saktë</button><button onClick={() => say(false)}>Gabim</button></div>
      <p className="note last" role="status">{last && (last.ok ? 'Po, ashtu është.' : <>Jo. {last.c.right ? 'Ishte e saktë.' : <>Përgjigjja: <b><Rich t={last.c.answer} /></b></>}</>)}</p></section>
      : over ? <section className="panel end"><p className="score">{score}</p><h2 tabIndex={-1} ref={e => e?.focus()}>{record ? 'Rekord i ri!' : `Rekordi yt: ${best}`}</h2><p>{score + wrong.length ? `U përgjigje ${i} herë, me ${many(wrong.length, 'gabim')}.` : 'Provo përsëri dhe përgjigju shpejt.'}</p>
        <div className="row"><button className="main" onClick={start}>Luaj përsëri</button><a className="button" href="#perserit">Mjetet e tjera</a></div>
        {wrong.length > 0 && <><h3>Gabimet</h3><ul className="facts">{wrong.map(x => <li key={x.key}><b><Rich t={x.q} /></b><span><Rich t={x.answer} /></span></li>)}</ul></>}</section>
        : <><p>Sheh një pyetje dhe një përgjigje. A është e saktë? Çdo e drejtë +1, çdo gabim −1.</p>{best > 0 && <p><b>Rekordi yt: {best}</b></p>}<button className="main big" onClick={start}>Fillo</button></>}
  </div>
}

function Board({ cards, onEnd }: { cards: Card[]; onEnd: (seconds: number, misses: number) => void }) {
  const [tiles] = useState(() => random(newSeed()).shuffle(cards.flatMap(c => [{ c, side: 'front' as const }, { c, side: 'back' as const }]))), [from] = useState(Date.now)
  const [sel, setSel] = useState<number | null>(null), [bad, setBad] = useState<number[]>([]), [found, setFound] = useState<string[]>([]), [misses, setMisses] = useState(0)
  const tap = (i: number) => {
    setBad([])
    if (sel === null || sel === i) return setSel(sel === i ? null : i)
    if (tiles[sel].c.id === tiles[i].c.id) {
      const f = [...found, tiles[i].c.id]
      setFound(f); setSel(null)
      if (f.length === cards.length) onEnd(Math.max(1, Math.round((Date.now() - from) / 1000)), misses)
    } else { setBad([sel, i]); setMisses(misses + 1); setSel(null) }
  }
  return <><p className="note" role="status">{found.length} nga {cards.length} çifte · {many(misses, 'gabim')}</p>
    <div className="board">{tiles.map(({ c, side }, i) => <button key={i} disabled={found.includes(c.id)} aria-pressed={sel === i} className={bad.includes(i) ? 'no' : ''} onClick={() => tap(i)}><Rich t={c[side]} /></button>)}</div></>
}

export function Pairs() {
  const best = useStore().games.pairs, [subject, setSubject] = useState(''), [round, setRound] = useState(0), [cards, setCards] = useState<Card[]>([]), [end, setEnd] = useState<{ seconds: number; misses: number; record: boolean } | null>(null)
  const start = (id: string) => { setSubject(id); setCards(pairsFor(id, random(newSeed()).shuffle)); setEnd(null); setRound(round + 1); window.scrollTo(0, 0) }
  return <div className={'page' + (subject ? ' narrow' : '')}>{subject ? <button className="quiet" onClick={() => setSubject('')}>Lëndë tjetër</button> : <a className="quiet" href="#perserit">Përsërit</a>}<Title>Gjej çiftet</Title>
    {!subject ? <><p>Bashko gjashtë pyetje me përgjigjet e tyre, sa më shpejt. Zgjidh një lëndë.</p>{best > 0 && <p><b>Koha jote më e mirë: {best} sekonda</b></p>}
      <div className="row">{subjects.map(x => <button key={x.id} onClick={() => start(x.id)}>{x.name}</button>)}</div></>
      : end ? <section className="panel end"><p className="score">{end.seconds} s</p><h2 tabIndex={-1} ref={e => e?.focus()}>{end.record ? 'Koha jote më e mirë!' : `Më e mira jote: ${best} s`}</h2><p>{end.misses ? `${many(end.misses, 'gabim')}.` : 'Pa asnjë gabim.'}</p>
        <ul className="facts">{cards.map(c => <li key={c.id}><b><Rich t={c.front} /></b><span><Rich t={c.back} /></span></li>)}</ul>
        <div className="row"><button className="main" onClick={() => start(subject)}>Çifte të reja</button><a className="button" href={'#permbledhje-' + subject}>Më e rëndësishmja</a></div></section>
        : <Board key={round} cards={cards} onEnd={(seconds, misses) => { const old = get().games.pairs, record = !old || seconds < old; update(s => finishOwn({ ...s, games: { ...s.games, pairs: record ? seconds : old } }, 3, today())); setEnd({ seconds, misses, record }) }} />}
  </div>
}

/** Five events of history; tap them from the oldest to the newest. */
export function Timeline() {
  const [list, setList] = useState<Event[]>(() => timeline(newSeed())), [found, setFound] = useState<string[]>([]), [bad, setBad] = useState(''), [misses, setMisses] = useState(0)
  const order = [...list].sort((a, b) => a.year - b.year), done = found.length === list.length
  const tap = (e: Event) => {
    if (order[found.length].id !== e.id) { setBad(e.id); setMisses(misses + 1); return }
    const f = [...found, e.id]
    setFound(f); setBad('')
    if (f.length === list.length) update(s => finishOwn(s, Math.max(1, list.length - misses), today()))
  }
  return <div className="page narrow"><a className="quiet" href="#perserit">Përsërit</a><Title>Vija e kohës</Title>
    <p role="status">{done ? misses ? `E rendite, me ${many(misses, 'gabim')}.` : 'E rendite pa asnjë gabim!' : bad ? 'Jo, një tjetër ndodhi më parë.' : found.length ? 'Po. Cila erdhi pastaj?' : 'Shtyp ngjarjen më të vjetër, pastaj tjetrën, deri te më e reja.'}</p>
    <ol className="line">{order.slice(0, found.length).map(e => <li key={e.id}><b>{e.when}</b> {e.text}</li>)}</ol>
    {done ? <div className="row"><button className="main" autoFocus onClick={() => { setList(timeline(newSeed())); setFound([]); setMisses(0) }}>Ngjarje të reja</button><a className="button" href="#permbledhje-histori">Më e rëndësishmja</a></div>
      : <div className="options">{list.filter(e => !found.includes(e.id)).map(e => <button key={e.id} className={bad === e.id ? 'no' : ''} onClick={() => tap(e)}>{e.text}</button>)}</div>}
  </div>
}
