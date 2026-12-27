import { useEffect, useState } from 'react'
import { checkAnswer } from '../lib/answers'
import { deck, finishCards, learned, nextDay, rate, session, type Card, type Grade } from '../lib/cards'
import { parseOwn } from '../lib/extras'
import { log } from '../lib/log'
import { OWN_MAX } from '../lib/progress'
import { newSeed } from '../lib/random'
import { daysTo } from '../lib/study'
import { get, today, update, useStore } from '../lib/store'
import { many as count, Rich, Title } from '../ui/bits'
import { Bar } from './Quiz'

const inDays = (n: number) => (n < 1 ? 'sot' : n === 1 ? 'nesër' : `pas ${n} ditësh`)

function Session({ cards, onEnd }: { cards: Card[]; onEnd: (known: number, missed: number) => void }) {
  const [queue, setQueue] = useState(cards), [shown, setShown] = useState(false), [missed, setMissed] = useState<string[]>([]), [write, setWrite] = useState(false), [text, setText] = useState('')
  const c = queue[0], done = cards.length - queue.length, s = get(), hit = checkAnswer(text, c.back, { words: true }) === 'right'
  const answer = (g: Grade) => {
    const rest = queue.slice(1), miss = g === 'again' ? [...new Set([...missed, c.id])] : missed
    // Five known cards make a learning day, even if the student stops here.
    update(s => finishCards(rate(s, c.id, g, today()), cards.length - rest.length - miss.filter(id => !rest.some(x => x.id === id)).length, today()))
    // A card that was not known comes back after a few others.
    if (g === 'again') rest.splice(3, 0, c)
    setMissed(miss); setShown(false); setText('')
    if (rest.length) setQueue(rest); else onEnd(cards.length - miss.length, miss.length)
  }
  useEffect(() => {
    const f = (e: KeyboardEvent) => { const g = shown && ({ 1: 'again', 2: 'hard', 3: 'good' } as Record<string, Grade>)[e.key]; if (g) answer(g) }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  })
  return <section className="cards">
    <Bar at={done} of={cards.length} />
    <p className="note">{done + 1 > cards.length ? cards.length : done + 1} nga {cards.length}</p>
    <div className="flash" key={c.id + queue.length}>
      <small>{c.hint ?? c.topic}</small>
      <p className="front"><Rich t={c.front} /></p>
      {shown && <div className="back" role="status">{text.trim() && <p className={'wrote ' + (hit ? 'yes' : '')}>Ti shkrove: <b>{text}</b>{hit && ' ✓'}</p>}<p><Rich t={c.back} /></p>{c.more && <p className="note"><Rich t={c.more} /></p>}</div>}
    </div>
    {shown ? <div className="rate" role="group" aria-label="A e dije?">
      <button onClick={() => answer('again')}><b>S’e dija</b><small>përsëri tani</small></button>
      <button onClick={() => answer('hard')}><b>Me vështirësi</b><small>nesër</small></button>
      <button className="yes" onClick={() => answer('good')}><b>E dija</b><small>{inDays(daysTo(today(), nextDay(s, c.id, today())))}</small></button></div>
      : <form onSubmit={e => { e.preventDefault(); setShown(true) }}>{write && <><label htmlFor="recall">Përgjigjja jote</label><input id="recall" value={text} onChange={e => setText(e.target.value)} autoFocus autoComplete="off" spellCheck={false} maxLength={200} /></>}
        <button className="main big" autoFocus={!write}>Trego përgjigjen</button></form>}
    <label className="check"><input type="checkbox" checked={write} onChange={e => { setWrite(e.target.checked); setText('') }} />Dua ta shkruaj përgjigjen</label>
  </section>
}

export function CardsPage({ name }: { name: string }) {
  const s = useStore(), t = today(), d = deck(name, s, t)
  const [run, setRun] = useState(() => (d ? session(d.cards, get(), t) : [])), [round, setRound] = useState(1), [end, setEnd] = useState<{ known: number; missed: number } | null>(null)
  if (!d) return <div className="page narrow"><Title>Kjo kartelë nuk gjendet</Title><a className="main" href="#perserit">Përsërit</a></div>
  const more = session(d.cards, s, t), start = (cards: Card[]) => { setRun(cards); setEnd(null); setRound(round + 1); window.scrollTo(0, 0) }
  const next = d.cards.map(c => s.cards[c.id]?.[1]).filter(x => x && x > t).sort()[0]
  return <div className="page narrow"><a className="quiet" href={'#' + d.back}>Kthehu</a>
    <Title>{d.title}</Title>
    {name !== 'sot' && d.cards.length > 0 && <p className="note">{learned(s, d.cards)} nga {d.cards.length} kartela të mësuara mirë.</p>}
    {end ? <section className="panel end"><p className="score">{end.known}/{end.known + end.missed}</p><h2 tabIndex={-1} ref={e => e?.focus()}>{end.missed ? 'Këto i dije menjëherë.' : 'I dije të gjitha!'}</h2>
      <p>{end.missed ? 'Kartelat që nuk i dije kthehen më shpejt, të tjerat më vonë.' : 'Secila kthehet pas disa ditësh, që të mos e harrosh.'}</p>
      <div className="row">{more.length > 0 && <button className="main" onClick={() => start(more)}>Edhe {count(more.length, 'kartelë')}</button>}<a className={more.length ? 'button' : 'main'} href="#perserit">Mjetet e tjera</a></div></section>
      : run.length ? <Session key={round} cards={run} onEnd={(known, missed) => { update(x => finishCards(x, known, today())); log('step', `cards ${name}: ${known}/${known + missed}`); setEnd({ known, missed }) }} />
        : <section className="panel"><h2>{d.cards.length ? 'Për sot mbarove' : name === 'te-mia' ? 'Ende nuk ke kartela' : 'Asnjë kartelë nuk pret sot'}</h2>
          <p>{d.cards.length ? `Kartelat kthehen ${next ? 'më ' + next.split('-').reverse().join('.') : 'nesër'}. Pushimi mes përsëritjeve e forcon kujtesën.` : name === 'te-mia' ? 'Shto kartelën e parë dhe ushtroje këtu.' : 'Nis një lëndë dhe kartelat e saj do të kthehen këtu në ditën e duhur.'}</p>
          <div className="row">{d.cards.length > 0 && <button className="main" onClick={() => start(session(d.cards, s, t, true))}>Përsërit gjithsesi</button>}<a className="button" href={name === 'te-mia' ? '#kartelat-e-mia' : '#perserit'}>{name === 'te-mia' ? 'Shto kartela' : 'Zgjidh një lëndë'}</a></div></section>}
  </div>
}

export function OwnCards() {
  const s = useStore(), [front, setFront] = useState(''), [back, setBack] = useState(''), [edit, setEdit] = useState(''), [many, setMany] = useState(false), [text, setText] = useState(''), free = OWN_MAX - s.own.length
  const id = () => 'm:' + Date.now().toString(36) + newSeed().toString(36), list = parseOwn(text), clear = () => { setFront(''); setBack(''); setEdit('') }
  const add = (l: [string, string][]) => update(x => ({ ...x, own: [...l.map(([front, back]) => ({ id: id(), front, back })), ...x.own].slice(0, OWN_MAX) }))
  return <div className="page narrow"><a className="quiet" href="#perserit">Përsërit</a><Title>Kartelat e mia</Title>
    <p>Shkruaj një pyetje ose fjalë, dhe përgjigjen e saj. Ruhen vetëm në këtë pajisje.</p>
    {many ? <form className="ask" onSubmit={e => { e.preventDefault(); if (!list.length) return; add(list.slice(0, free)); setText(''); setMany(false) }}>
      <label htmlFor="many">Një kartelë në çdo rresht</label><textarea id="many" rows={7} value={text} onChange={e => setText(e.target.value)} placeholder={'dog = qen\ncat = mace\n1912 = pavarësia'} />
      <p className="note" role="status">{list.length ? `U lexuan ${count(list.length, 'kartelë')}.${list.length > free ? ` Ka vend vetëm për ${free}.` : ''}` : 'Vendos = ose - mes dy anëve, me hapësirë para dhe pas.'}</p>
      <div className="row"><button className="main" disabled={!list.length || free < 1}>Shtoji</button><button type="button" onClick={() => setMany(false)}>Një nga një</button></div></form>
    : <form className="ask" onSubmit={e => {
      e.preventDefault()
      const f = front.trim(), b = back.trim()
      if (!f || !b || (free < 1 && !edit)) return
      if (edit) update(x => ({ ...x, own: x.own.map(o => (o.id === edit ? { ...o, front: f, back: b } : o)) })); else add([[f, b]])
      clear(); document.getElementById('front')?.focus()
    }}>
      <label htmlFor="front">Ana e parë</label><input id="front" value={front} maxLength={200} onChange={e => setFront(e.target.value)} placeholder="p.sh. Kryeqyteti i Kosovës" autoComplete="off" />
      <label htmlFor="back" className="gap">Ana e pasme</label><textarea id="back" rows={2} value={back} maxLength={400} onChange={e => setBack(e.target.value)} placeholder="p.sh. Prishtina" />
      <div className="row"><button className="main" disabled={!front.trim() || !back.trim() || (free < 1 && !edit)}>{edit ? 'Ruaj ndryshimin' : 'Shto kartelën'}</button>{edit ? <button type="button" onClick={clear}>Mos ndrysho</button> : <button type="button" onClick={() => setMany(true)}>Shto shumë njëherësh</button>}</div>
      {free < 1 && <p className="note" role="status">Arrite {OWN_MAX} kartela. Fshi disa për të shtuar të reja.</p>}
    </form>}
    {s.own.length > 0 && <section><h2>{count(s.own.length, 'kartelë')}</h2><a className="main" href="#kartela-te-mia">Ushtroji</a>
      <ul className="facts">{s.own.map(c => <li key={c.id}><b>{c.front}</b><span>{c.back}</span><span className="acts"><button className="quiet" aria-label={`Ndrysho kartelën ${c.front}`} onClick={() => { setMany(false); setEdit(c.id); setFront(c.front); setBack(c.back); window.scrollTo(0, 0) }}>Ndrysho</button><button className="quiet" aria-label={`Fshi kartelën ${c.front}`} onClick={() => { if (edit === c.id) clear(); update(x => { const { [c.id]: _, ...cards } = x.cards; return { ...x, cards, own: x.own.filter(o => o.id !== c.id) } }) }}>Fshi</button></span></li>)}</ul></section>}
  </div>
}
