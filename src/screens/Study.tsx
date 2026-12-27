import { useState } from 'react'
import { byId, lessons, ofSubject } from '../content/lessons'
import { subjectOf, subjects, type Subject } from '../content/subjects'
import type { Question } from '../content/types'
import { allKeys, keyCards, learned, subjectCards } from '../lib/cards'
import { examOf, exams, resolve } from '../lib/exam'
import { log } from '../lib/log'
import { finishOwn, GRADES, isPassed } from '../lib/progress'
import { newSeed } from '../lib/random'
import { daysTo, examLessons, firstDate, mistakesOf, newPlan, pickQuiz, planToday, waiting, type Wish } from '../lib/study'
import { get, today, update, useStore } from '../lib/store'
import { Icon, Lines, many, Rich, Title } from '../ui/bits'
import { examName } from './Exams'
import { LessonRow } from './Lessons'
import { Review, Run } from './Quiz'

type IconName = Parameters<typeof Icon>[0]['n']
const tools: { to: string; icon: IconName; name: string; info: string; group: Subject['group'] }[] = [
  { to: 'kartela-sot', icon: 'cards', name: 'Kartela', info: 'Kthehen në ditën e duhur', group: 'shkolla' },
  { to: 'kuizi-im', icon: 'list', name: 'Bëj kuizin tënd', info: 'Zgjidh lëndët dhe nivelin', group: 'shkolla' },
  { to: 'libri', icon: 'book', name: 'Nga libri im', info: 'Foto, PDF ose tekst: 10 mënyra për ta mësuar', group: 'biznes' },
  { to: 'gabimet', icon: 'repeat', name: 'Gabimet e mia', info: 'Ushtro vetëm ato që gabove', group: 'biznes' },
  { to: 'plani', icon: 'calendar', name: 'Plani deri në provim', info: 'Çfarë të mësosh çdo ditë', group: 'jeta' },
  { to: 'shpejt', icon: 'bolt', name: '60 sekonda', info: 'E saktë apo gabim?', group: 'teknologji' },
  { to: 'ciftet', icon: 'pairs', name: 'Gjej çiftet', info: 'Lojë e shpejtë për çdo lëndë', group: 'teknologji' },
  { to: 'vija-e-kohes', icon: 'clock', name: 'Vija e kohës', info: 'Rendit ngjarjet e historisë', group: 'teknologji' },
  { to: 'sfida', icon: 'person', name: 'Sfido një shok', info: 'Të njëjtat pyetje, kush di më shumë?', group: 'teknologji' },
  { to: 'formula', icon: 'pen', name: 'Formula dhe llogaritje', info: 'Matematikë, fizikë, kimi, ekonomi', group: 'shkolla' },
  { to: 'perqendrim', icon: 'clock', name: 'Koha e përqendrimit', info: 'Mëso 25 minuta, pusho 5', group: 'jeta' },
  { to: 'test-per-klasen', icon: 'note', name: 'Test për klasën', info: 'Për mësues: grupe, çelës, printim', group: 'biznes' },
  { to: 'kartelat-e-mia', icon: 'pen', name: 'Kartelat e mia', info: 'Shkruaji vetë', group: 'jeta' },
]
export const Tools = ({ only }: { only?: number }) => <div className="tiles">{tools.slice(0, only).map(x => <a className="tile" key={x.to} href={'#' + x.to}>
  <i className={'sign ' + x.group} aria-hidden="true"><Icon n={x.icon} /></i><span><b>{x.name}</b><small>{x.info}</small></span></a>)}</div>

/** Rows for what waits today. Shown on the first page and on the review page. */
export function TodayRows() {
  const s = useStore(), t = today(), w = waiting(s, t), p = planToday(s, t), left = p ? p.ids.filter(id => !isPassed(s, id)).length : 0
  const row = (to: string, name: string, info: string, go: string) => <a className="lesson" href={'#' + to}><span><b>{name}</b><small>{info}</small></span><small className="new">{go}</small></a>
  return <>
    {p && daysTo(t, p.date) >= 0 && row('plani', 'Plani i sotëm', left ? `${many(left, 'mësim')} · edhe ${daysTo(t, p.date)} ditë deri në provim` : 'I bëre mësimet e sotme', left ? 'Vazhdo' : 'Shiko')}
    {w.cards > 0 && row('kartela-sot', 'Kartelat për sot', `${many(w.cards, 'kartelë')} për të përsëritur`, 'Përsërit')}
    {w.mistakes > 0 && row('gabimet', 'Gabimet e mia', `${w.mistakes} pyetje për t’u ndrequr`, 'Ushtro')}</>
}

export function Hub() {
  const s = useStore(), w = waiting(s, today()), any = w.cards + w.mistakes > 0 || !!s.plan
  return <div className="page"><Title>Përsërit</Title>
    {any && <section className="narrowly"><h2>Për sot</h2><TodayRows /></section>}
    <section><h2>Mjetet</h2><Tools /></section>
    <section><h2>Më e rëndësishmja</h2><p>{allKeys.length} fakte që duhen ditur, lëndë pas lënde. Lexoji, fshihi përgjigjet ose ushtroji me kartela.</p>
      <div className="tiles">{subjects.map(x => <a className="tile" key={x.id} href={'#permbledhje-' + x.id}><i className={'sign ' + x.group} aria-hidden="true">{x.sign}</i><span><b>{x.name}</b><small>{learned(s, keyCards(x.id))} nga {keyCards(x.id).length} të mësuara</small></span></a>)}</div></section>
    {s.saved.some(byId) && <section className="narrowly"><h2>Mësimet e ruajtura</h2>{s.saved.map(byId).map(l => l && <LessonRow key={l.id} l={l} subject />)}</section>}
    {s.sets.length > 0 && <section className="narrowly"><h2>Kartelat nga libri im</h2>{s.sets.map(x => <a className="lesson" key={x.id} href={'#set-' + x.id}><span><b>{x.title}</b><small>{many(x.cards.length, 'kartelë')} · {x.quiz.length} pyetje · {new Date(x.at).toLocaleDateString('sq')}</small></span></a>)}</section>}
  </div>
}

/** The most important facts of a subject. The answers can be hidden, to test yourself. */
export function Summary({ s }: { s: Subject }) {
  const cards = keyCards(s.id), topics = [...new Set(cards.map(c => c.topic))], own = ofSubject(s.id), st = useStore()
  const [hide, setHide] = useState(false), [open, setOpen] = useState<string[]>([])
  return <div className="page narrow"><a className="quiet" href="#perserit">Përsërit</a>
    <Title>{s.name}: më e rëndësishmja</Title>
    <p className="note">{learned(st, cards)} nga {cards.length} fakte të mësuara mirë me kartela.</p>
    <div className="row"><a className="main" href={'#kartela-k-' + s.id}><Icon n="cards" />Mësoji me kartela</a><a className="button" href={'#kartela-s-' + s.id}>Të {subjectCards(s.id).length} kartelat</a>
      <button aria-pressed={hide} onClick={() => { setHide(!hide); setOpen([]) }}>{hide ? 'Trego përgjigjet' : 'Fshih përgjigjet'}</button></div>
    {topics.map(t => <section key={t}><h2>{t}</h2><ul className="facts">{cards.filter(c => c.topic === t).map(c => <li key={c.id}><b><Rich t={c.front} /></b>
      {hide && !open.includes(c.id) ? <button className="quiet" aria-label={'Trego përgjigjen: ' + c.front} onClick={() => setOpen([...open, c.id])}>Trego</button> : <span><Rich t={c.back} /></span>}</li>)}</ul></section>)}
    <section><h2>Rregulli i çdo mësimi</h2>{topicsOf(own).map(([t, ls]) => <details key={t}><summary>{t} <small>{many(ls.length, 'mësim')}</small></summary>
      {ls.map(l => <div className="ruleof" key={l.id}><h3><a href={'#' + l.id}>{l.title}</a></h3><p><Rich t={l.rule} /></p><p className="note"><b>Kujdes:</b> <Rich t={l.mistake} /></p></div>)}</details>)}</section>
  </div>
}
const topicsOf = (ls: ReturnType<typeof ofSubject>) => [...new Set(ls.map(l => l.topic))].map(t => [t, ls.filter(l => l.topic === t)] as const)

export function Done({ items, wrong, again, children }: { items: { q: Question; lesson?: (typeof lessons)[number] }[]; wrong: number[]; again?: () => void; children?: React.ReactNode }) {
  const right = items.length - wrong.length
  return <section className="panel end"><p className="score">{right}/{items.length}</p><h2 tabIndex={-1} ref={e => e?.focus()}>{wrong.length ? right * 2 >= items.length ? 'Mirë! Gabimet janë këtu poshtë.' : 'Tani e di çfarë të përsërisësh.' : 'Të gjitha saktë!'}</h2>
    <p><b>+{right * 2} pikë</b></p>
    <div className="row">{again && <button className="main" onClick={again}>Kuiz i ri</button>}{children}</div>
    {wrong.length > 0 && <Review list={wrong.map(k => items[k])} />}</section>
}
export const pay = (right: number) => update(s => finishOwn(s, right, today()))

export function QuizMaker({ weak }: { weak?: boolean }) {
  const s = useStore(), [w, setW] = useState<Wish>({ subjects: [], topic: '', level: weak ? 'both' : 'easy', count: 10, grade: weak ? null : get().grade, from: weak ? 'weak' : 'all' }), [keys, setKeys] = useState<string[]>([]), [wrong, setWrong] = useState<number[] | null>(null)
  const set = (p: Partial<Wish>) => setW({ ...w, ...p }), one = w.subjects.length === 1 ? w.subjects[0] : '', ready = pickQuiz(w, s, 1).length
  const items = keys.map(k => resolve(k)!)
  const pick = <T,>(label: string, value: T, list: [T, string][], on: (v: T) => void) => <section><h2>{label}</h2><div className="row" role="radiogroup" aria-label={label}>{list.map(([v, name]) => <button key={name} role="radio" aria-checked={value === v} className="pill" onClick={() => on(v)}>{name}</button>)}</div></section>
  if (wrong) return <div className="page narrow"><Title>Kuizi yt</Title><Done items={items} wrong={wrong} again={() => { setWrong(null); setKeys([]) }}><a className="button" href="#gabimet">Gabimet e mia</a></Done></div>
  if (keys.length) return <div className="page narrow"><button className="quiet" onClick={() => setKeys([])}>Ndërpreje</button><Title>Kuizi yt</Title><Run questions={items.map(x => x.q)} keys={keys} onEnd={x => { pay(items.length - x.length); log('step', `own quiz: ${items.length - x.length}/${items.length}`); setWrong(x) }} /></div>
  return <div className="page narrow"><a className="quiet" href="#perserit">Përsërit</a><Title>Bëj kuizin tënd</Title>
    <section><h2>Lëndët</h2><div className="row" role="group" aria-label="Lëndët"><button className="pill" aria-pressed={!w.subjects.length} onClick={() => set({ subjects: [], topic: '' })}>Të gjitha</button>
      {subjects.map(x => <button className="pill" key={x.id} aria-pressed={w.subjects.includes(x.id)} onClick={() => set({ topic: '', subjects: w.subjects.includes(x.id) ? w.subjects.filter(y => y !== x.id) : [...w.subjects, x.id] })}>{x.name}</button>)}</div></section>
    {one && pick('Tema', w.topic, [['', 'Të gjitha temat'], ...topicsOf(ofSubject(one)).map(([t]): [string, string] => [t, t])], topic => set({ topic }))}
    {pick<Wish['level']>('Niveli', w.level, [['easy', 'Bazë'], ['hard', 'I lartë'], ['both', 'Të përziera']], level => set({ level }))}
    {pick('Deri në klasën', w.grade, [[null, 'Të gjitha klasat'], ...GRADES.map((g): [number, string] => [g, `Klasa ${g}`])], grade => set({ grade }))}
    {pick('Sa pyetje', w.count, [[5, '5'], [10, '10'], [20, '20'], [30, '30']], count => set({ count }))}
    {pick<Wish['from']>('Nga cilat mësime', w.from, [['all', 'Nga të gjitha'], ['seen', 'Që kam provuar'], ['weak', 'Pikat e mia të dobëta']], from => set({ from }))}
    <button className="main big" disabled={!ready} onClick={() => { setKeys(pickQuiz(w, get(), newSeed())); window.scrollTo(0, 0) }}>{ready ? `Fillo kuizin (${ready} pyetje)` : 'Fillo kuizin'}</button>
    {!ready && <p className="note" role="status">{w.from === 'weak' ? 'Ende nuk ka pika të dobëta. Bëj disa kuize dhe kthehu.' : 'Me këto zgjedhje nuk ka pyetje. Hiq një kufizim.'}</p>}
  </div>
}

export function Mistakes() {
  const s = useStore(), all = mistakesOf(s), [run, setRun] = useState<typeof all>([]), [wrong, setWrong] = useState<number[] | null>(null)
  const start = () => { setRun(mistakesOf(get()).slice(-10).reverse()); setWrong(null); window.scrollTo(0, 0) }
  return <div className="page narrow"><a className="quiet" href="#perserit">Përsërit</a><Title>Gabimet e mia</Title>
    {wrong ? <><Done items={run} wrong={wrong}>{all.length > 0 && <button className="main" onClick={start}>Edhe {Math.min(10, all.length)} pyetje</button>}<a className={all.length ? 'button' : 'main'} href="#perserit">Mjetet e tjera</a></Done></>
      : run.length ? <Run questions={run.map(x => x.q)} keys={run.map(x => x.key)} onEnd={x => { pay(run.length - x.length); setWrong(x) }} />
        : all.length ? <><p>Pyetjet që gabove në kuize dhe provime mblidhen këtu. Kur i përgjigjesh saktë, pyetja del nga lista.</p>
          <button className="main big" onClick={start}>Ushtro {Math.min(10, all.length)} pyetje</button>
          <section><h2>{all.length} në listë</h2><ul className="facts">{all.slice(0, 40).map(x => <li key={x.key}><b><Rich t={x.q.q} /></b><span>{x.lesson ? <a href={'#' + x.lesson.id}>{x.lesson.title}</a> : 'Ushtrime pa fund'}</span></li>)}</ul></section></>
          : <section className="panel"><h2>Asnjë gabim në listë</h2><p>Kur gabon në një kuiz ose provim, pyetja vjen këtu që ta provosh përsëri.</p><a className="main" href="#kuizi-im">Bëj një kuiz</a></section>}
  </div>
}

export function SetPage({ id }: { id: string }) {
  const s = useStore(), x = s.sets.find(y => y.id === id), [on, setOn] = useState(false), [wrong, setWrong] = useState<number[] | null>(null), [sure, setSure] = useState(false)
  if (!x) return <div className="page narrow"><Title>Ky material nuk gjendet</Title><a className="main" href="#perserit">Përsërit</a></div>
  const items = x.quiz.map(q => ({ q: { type: 'choice' as const, ...q } }))
  return <div className="page narrow">{on ? <button className="quiet" onClick={() => { setOn(false); setWrong(null) }}>Kthehu te materiali</button> : <a className="quiet" href="#perserit">Përsërit</a>}<Title>{x.title}</Title>
    {x.example && <p className="example">Ky është një shembull i ruajtur, jo material nga libri yt.</p>}
    {wrong ? <Done items={items} wrong={wrong}><button className="main" onClick={() => setWrong(null)}>Provo përsëri</button><a className="button" href={'#kartela-g-' + id}>Kartelat</a></Done>
      : on ? <Run questions={items.map(i => i.q)} onEnd={w => { pay(items.length - w.length); setWrong(w) }} />
        : <><section className="rule"><h2>Më e rëndësishmja</h2><ul>{x.points.map((p, i) => <li key={i}><Rich t={p} /></li>)}</ul></section>
          <div className="row"><a className="main" href={'#kartela-g-' + id}><Icon n="cards" />{x.cards.length} kartela</a><button onClick={() => setOn(true)}>Kuiz me {x.quiz.length} pyetje</button></div>
          <ul className="facts">{x.cards.map(([a, b], i) => <li key={i}><b><Rich t={a} /></b><span><Rich t={b} /></span></li>)}</ul>
          <p className="note">E bëri inteligjenca artificiale nga faqet e tua dhe mund të gabojë. Krahasoje me librin.</p>
          {sure ? <div className="careful" role="alertdialog" aria-label="Fshirja"><Lines t="Ta fshijmë këtë material me kartelat e tij?" /><div className="row"><button className="main" onClick={() => { update(y => ({ ...y, sets: y.sets.filter(z => z.id !== id), cards: Object.fromEntries(Object.entries(y.cards).filter(([k]) => !k.startsWith(`s:${id}:`))) })); location.hash = 'perserit' }}>Po, fshije</button><button onClick={() => setSure(false)}>Jo, mbaje</button></div></div>
            : <button className="quiet" onClick={() => setSure(true)}>Fshije materialin</button>}</>}
  </div>
}

export function Plan() {
  const s = useStore(), t = today(), [edit, setEdit] = useState(!s.plan), [exam, setExam] = useState(s.plan?.exam ?? ((s.grade ?? 9) >= 10 ? 'matura-matematike' : 'pkab-matematike')), [date, setDate] = useState(s.plan?.date ?? '')
  const p = planToday(s, t), e = p && examOf(p.exam)
  const w = waiting(s, t)
  if (edit || !p || !e) return <div className="page narrow"><a className="quiet" href="#perserit">Përsërit</a><Title>Plani deri në provim</Title><p>Zgjidh provimin dhe datën. Çdo ditë të themi cilat mësime të bësh, që të mbarosh në kohë.</p>
    <form className="ask" onSubmit={x => { x.preventDefault(); if (date > t) { update(y => ({ ...y, plan: newPlan(y, exam, date, t) })); setEdit(false); window.scrollTo(0, 0) } }}>
      <label htmlFor="which">Provimi</label><select id="which" value={exam} onChange={x => setExam(x.target.value)}>{exams.map(x => <option key={x.id} value={x.id}>{examName(x)}</option>)}</select>
      <label htmlFor="when" className="gap">Data e provimit</label><input id="when" type="date" min={firstDate(t)} value={date} onChange={x => setDate(x.target.value)} />
      <p className="note">Datat zyrtare i gjen te shkolla ose te qsha.gov.al.</p>
      <div className="row"><button className="main" disabled={!(date > t)}>Bëj planin</button>{s.plan && <button type="button" onClick={() => setEdit(false)}>Mos ndrysho</button>}</div></form></div>
  const all = examLessons(e), done = all.filter(l => isPassed(s, l.id)).length, days = daysTo(t, p.date), rows = p.ids.map(byId).filter(l => !!l)
  return <div className="page narrow"><a className="quiet" href="#perserit">Përsërit</a><Title>{examName(e)}</Title>
    {days < 0 ? <section className="panel"><h2>Data e provimit kaloi</h2><p>Si shkoi? Mund të bësh një plan të ri.</p></section> : <>
      <div className="figures"><p><b>{days}</b>ditë deri në provim</p><p><b>{done}</b>nga {all.length} mësime</p><p><b>{rows.filter(l => !isPassed(s, l.id)).length}</b>për sot</p></div>
      <div className="bar"><i style={{ width: `${100 * done / all.length}%` }} /></div>
      <section><h2>Sot</h2>{rows.map(l => <LessonRow key={l.id} l={l} subject />)}{rows.length > 0 && rows.every(l => isPassed(s, l.id)) && done < all.length && <p><b>I bëre mësimet e sotme.</b> <button className="quiet" onClick={() => update(x => ({ ...x, plan: { ...p, ids: [...p.ids, all.find(l => !isPassed(x, l.id))!.id] } }))}>Shto edhe një</button></p>}
        {!rows.length && <p>I kalove të gjitha mësimet e këtij provimi.</p>}
        {w.cards > 0 && <a className="lesson" href="#kartela-sot"><span><b>Kartelat për sot</b><small>{many(w.cards, 'kartelë')}</small></span><small className="new">Përsërit</small></a>}
        {w.mistakes > 0 && <a className="lesson" href="#gabimet"><span><b>Gabimet e mia</b><small>{w.mistakes} pyetje</small></span><small className="new">Ushtro</small></a>}
        <a className="lesson" href={'#provim-' + e.id}><span><b>Provim prove</b><small>{days <= 5 ? 'Ditët e fundit: një çdo ditë' : 'Një në javë mjafton'}</small></span><small className="new">Provo</small></a>
        <a className="lesson" href={'#permbledhje-' + e.subject}><span><b>Më e rëndësishmja: {subjectOf(e.subject)?.name}</b><small>{keyCards(e.subject).length} fakte</small></span><small className="new">Lexo</small></a></section></>}
    <div className="row"><button onClick={() => setEdit(true)}>Ndrysho planin</button><button className="quiet" onClick={() => { update(x => ({ ...x, plan: null })); setEdit(true) }}>Hiqe planin</button></div>
  </div>
}
