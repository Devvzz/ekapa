import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { studySet, type Said } from '../lib/ai'
import { BOOKS_MAX, levels, markOf, minutesFor, PAGES_MAX, pageRange, PASTE_MAX, paths, techOf, techs, type Book, type Feedback, type Kind, type Level, type Tech } from '../lib/book'
import { given, isFull, mark } from '../lib/grade'
import { finish, openPhoto, rotate } from '../lib/image'
import { log } from '../lib/log'
import { isPdf, openPdf, type Pdf } from '../lib/pdf'
import { finishOwn, followupsLeft, markDay, photosLeft, SETS_MAX, use } from '../lib/progress'
import { get, getDebug, memory, setDebug, today, update, useDebug, useStore } from '../lib/store'
import * as teach from '../lib/teach'
import { Icon, Lines, many, Rich, Title } from '../ui/bits'
import { JobStatus, messages, NotAlone, useJob, type Job } from '../ui/trouble'
import { Clock } from './Exams'
import { Ask, Bar, Field, Review, Run } from './Quiz'
import { Done, pay } from './Study'
import { Tutor } from './Tutor'

type IconName = Parameters<typeof Icon>[0]['n']
const icons: Record<Tech, IconName> = { shpjego: 'book', harta: 'map', bisede: 'talk', kornell: 'note', truke: 'star', kartela: 'cards', kuiz: 'list', provim: 'clock', kujto: 'pen', mesues: 'person' }
const kinds: [Kind, string, string][] = [['kuptoj', 'Kuptoje', 'biznes'], ['mbaj', 'Mbaje mend', 'jeta'], ['provoj', 'Provoje veten', 'teknologji']]
const change = (id: string, f: (b: Book) => Book) => update(s => ({ ...s, books: s.books.map(b => (b.id === id ? f(b) : b)) }))
const words = (t: string) => t.split(/\s+/).filter(Boolean).length
const pagesText = (n: number) => (n === 1 ? '1 faqe' : `${n} faqe`)
const Example = () => <p className="example">Po sheh përgjigje shembull, jo ndihmësin e vërtetë. <button type="button" className="quiet" onClick={() => setDebug({ practice: false })}>Fik shembullin</button></p>

// ---- choosing the pages ----

function PdfPages({ pdf, room, j, add, close }: { pdf: Pdf; room: number; j: Job; add: (n: number[]) => void; close: () => void }) {
  const [from, setFrom] = useState('1'), [to, setTo] = useState(String(Math.min(pdf.pages, 3))), [views, setViews] = useState<Record<number, string>>({})
  const list = pageRange(Number(from), Number(to), pdf.pages, room), ends = [...new Set([list[0], list.at(-1)!])], cut = Math.min(pdf.pages, Number(to)) - list[0] + 1 > list.length
  // Small pictures of the first and last page, as the number printed in a book is rarely the page of the file.
  useEffect(() => {
    let on = true
    const t = setTimeout(async () => {
      for (const n of ends) if (!views[n]) try { const url = (await pdf.page(n, 360)).toDataURL('image/jpeg', 0.7); if (on) setViews(v => ({ ...v, [n]: url })) } catch { /* the button below will say it */ }
    }, 350)
    return () => { on = false; clearTimeout(t) }
  }, [ends.join()])
  return <section className="panel"><h2>{pdf.name}</h2><p>Ky PDF ka {pagesText(pdf.pages)}. Zgjidh deri në {room} për një herë, p.sh. një mësim.</p>
    <div className="two"><div><label htmlFor="pdf-from">Nga faqja</label><input id="pdf-from" type="number" inputMode="numeric" min={1} max={pdf.pages} value={from} onChange={e => setFrom(e.target.value)} /></div>
      <div><label htmlFor="pdf-to">Deri te faqja</label><input id="pdf-to" type="number" inputMode="numeric" min={1} max={pdf.pages} value={to} onChange={e => setTo(e.target.value)} /></div></div>
    <div className="thumbs">{ends.map(n => <figure key={n}>{views[n] ? <img src={views[n]} alt={`Faqja ${n} e PDF-së`} /> : <span className="blank" />}<figcaption>Faqja {n}</figcaption></figure>)}</div>
    <p className="note" role="status">{cut ? `Merren vetëm ${pagesText(list.length)}: ${list[0]}–${list.at(-1)}.` : 'Numri i shtypur në libër shpesh ndryshon nga numri këtu. Shiko figurat.'}</p>
    <div className="row"><button type="button" className="main" disabled={!!j.busy} onClick={() => add(list)}>Merr {pagesText(list.length)}</button><button type="button" className="quiet" onClick={close}>Mbylle PDF-në</button></div></section>
}

export function Books() {
  const s = useStore(), debug = useDebug(), j = useJob(), [pages, setPages] = useState(memory.pages), [text, setText] = useState(memory.notes), [pdf, setPdf] = useState<Pdf | null>(null), [danger, setDanger] = useState(false)
  const left = debug.limit ? 0 : photosLeft(s, today()), full = s.books.length >= BOOKS_MAX, room = PAGES_MAX - pages.length, n = words(text), next = useRef(Date.now())
  useEffect(() => { memory.pages = pages }, [pages])
  useEffect(() => () => pdf?.close(), [pdf])
  const put = async (c: HTMLCanvasElement, name: string) => { const blob = await finish(c, null); setPages(p => (p.length < PAGES_MAX ? [...p, { id: next.current++, blob, url: URL.createObjectURL(blob), name }] : p)) }
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])]; e.target.value = ''
    if (files.length) void j.run('Po hap skedarin…', async () => {
      const book = files.find(isPdf), photos = files.filter(f => !isPdf(f)).slice(0, room)
      if (book) setPdf(await openPdf(book))
      // One bad photo must not lose the others.
      let bad: unknown
      for (const f of photos) try { await put(await openPhoto(f), f.name) } catch (x) { bad = x }
      if (bad) throw bad
    })
  }
  const take = (list: number[]) => j.run('Po marr faqet…', async sig => {
    for (const [i, k] of list.entries()) { if (sig.aborted) return; j.setBusy(`Po marr faqen ${i + 1} nga ${list.length}…`); await put(await pdf!.page(k), `${pdf!.name}, ${k}`) }
    setPdf(null)
  })
  const drop = (id: number) => setPages(p => p.filter(x => { if (x.id === id) URL.revokeObjectURL(x.url); return x.id !== id }))
  const turn = (id: number) => j.run('Po e rrotulloj…', async () => {
    const x = pages.find(p => p.id === id)!, blob = await finish(rotate(await openPhoto(new File([x.blob], 'a.jpg', { type: x.blob.type }))), null)
    URL.revokeObjectURL(x.url); setPages(p => p.map(y => (y.id === id ? { ...y, blob, url: URL.createObjectURL(blob) } : y)))
  })
  const read = () => j.run(pages.length > 1 ? `Po lexoj ${pagesText(pages.length)}… Mund të duhen disa minuta.` : 'Po lexoj dhe po përgatis…', async sig => {
    if (!left) return j.setProblem('limit')
    const example = getDebug().practice, images = pages.map(p => p.blob)
    const r = await teach.readPages({ images, text: text.trim(), grade: get().grade }, sig, done => { if (images.length > 1) j.setBusy(`U lexuan ${done} nga ${images.length} faqe…`) })
    if ('status' in r) return r.status === 'danger' ? setDanger(true) : j.setProblem(r.status === 'none' ? 'nothing' : r.status)
    const book: Book = { id: Date.now().toString(36), at: Date.now(), ...r, pages: images.length, made: {}, done: [], best: {}, ...(example && { example: true }) }
    update(x => ({ ...use(x, 'photos', today()), books: [book, ...x.books].slice(0, BOOKS_MAX) }))
    pages.forEach(p => URL.revokeObjectURL(p.url)); setPages([]); memory.pages = []; setText(''); memory.notes = ''
    location.hash = 'libri-' + book.id
  })
  if (danger) return <div className="page narrow"><NotAlone back={() => setDanger(false)} /></div>
  return <div className="page narrow"><a className="quiet" href="#perserit">Përsërit</a><Title>Nga libri im</Title>
    <p>Dërgo faqet që po mëson. Ndihmësi i lexon, pastaj ti zgjedh: shpjegim, kartela, kuiz, provim ose një teknikë tjetër.</p>
    {debug.practice && <Example />}
    <JobStatus j={j} />
    <fieldset disabled={!!j.busy}>
      {!pdf && room > 0 && <div className="row">
        <label className="main file"><Icon n="camera" />Bëj foto<input id="book-camera" type="file" accept="image/*" capture="environment" onChange={pick} /></label>
        <label className="button file"><Icon n="book" />Zgjidh foto ose PDF<input id="book-files" type="file" accept="image/*,application/pdf,.pdf" multiple onChange={pick} /></label></div>}
      {pdf && <PdfPages key={pdf.name} pdf={pdf} room={room} j={j} add={take} close={() => setPdf(null)} />}
      {pages.length > 0 && <section><h2>{pagesText(pages.length)} nga {PAGES_MAX}</h2><div className="thumbs">{pages.map((p, i) => <figure key={p.id}><img src={p.url} alt={`Faqja ${i + 1}: ${p.name}`} />
        <figcaption>{i + 1}<span><button type="button" className="quiet" aria-label={`Rrotullo faqen ${i + 1}`} onClick={() => turn(p.id)}>Rrotullo</button><button type="button" className="quiet" aria-label={`Hiq faqen ${i + 1}`} onClick={() => drop(p.id)}>Hiq</button></span></figcaption></figure>)}</div></section>}
      {!pages.length && !pdf && <><label htmlFor="notes">Ose ngjit tekstin</label><textarea id="notes" rows={6} maxLength={PASTE_MAX} value={text} onChange={e => { setText(e.target.value); memory.notes = e.target.value }} placeholder="Një pjesë nga libri, shënimet e orës, një përmbledhje" /></>}
      {!pdf && <button className="main big" disabled={full || (!pages.length && n < 15)} onClick={read}>{pages.length ? `Lexo ${pagesText(pages.length)}` : 'Lexoje tekstin'}</button>}
    </fieldset>
    {full && <p className="careful">Ke {BOOKS_MAX} materiale. Fshi një nga ato që nuk të duhen më, pastaj shto një të ri.</p>}
    <p className="note">{!pages.length && n < 15 && !pdf ? 'Duhen të paktën 15 fjalë, një foto ose një PDF. ' : ''}{left ? `Përdor një nga ${left} shpjegimet që të kanë mbetur sot.` : messages.limit} Mos dërgo emra ose fytyra. Faqet i dërgohen ndihmësit. Në këtë pajisje ruhen vetëm shënimet që nxjerr ai, jo fotot.</p>
    {s.books.length > 0 && <section><h2>Materialet e mia</h2>{s.books.map(b => <a className="lesson" key={b.id} href={'#libri-' + b.id}><span><b>{b.title}</b><small>{b.pages ? pagesText(b.pages) : 'tekst'} · {b.done.length} nga {techs.length} teknika · {new Date(b.at).toLocaleDateString('sq')}</small></span><small className="new">Hape</small></a>)}</section>}
  </div>
}

// ---- one material ----

/** "libri-abc" is a material, "libri-abc-kuiz" one technique on it, so the phone's Back button works. */
export function BookPage({ at }: { at: string }) {
  const s = useStore(), [id, tech] = at.split('-'), b = s.books.find(x => x.id === id), t = techOf(tech ?? '')
  if (!b) return <div className="page narrow"><Title>Ky material nuk gjendet</Title><a className="main" href="#libri">Nga libri im</a></div>
  return t ? <TechPage b={b} t={t.id} /> : <Overview b={b} />
}

function Overview({ b }: { b: Book }) {
  const [sure, setSure] = useState(false), path = paths.find(p => p.id === b.path)
  const state = (t: Tech) => (t === 'kuiz' && b.best.kuiz ? `${b.best.kuiz[0]} nga ${b.best.kuiz[1]}` : t === 'provim' && b.best.provim ? `Nota ${markOf(...b.best.provim)}` : b.done.includes(t) ? 'E bëre' : '')
  return <div className="page narrow"><a className="quiet" href="#libri">Nga libri im</a><Title>{b.title}</Title>
    {b.example && <p className="example">Ky është një shembull i ruajtur, jo material nga libri yt.</p>}
    {b.about && <p>{b.about}</p>}
    {b.topics.length > 0 && <p className="note">{b.topics.join(' · ')}</p>}
    <section><h2>Çfarë do sot?</h2><div className="row" role="radiogroup" aria-label="Çfarë do sot?">{paths.map(p => <button key={p.id} role="radio" aria-checked={b.path === p.id} className="pill" onClick={() => change(b.id, x => ({ ...x, path: p.id }))}>{p.name}</button>)}</div>
      {path ? <ol className="path">{path.steps.map(x => { const t = techOf(x)!; return <li key={x} className={b.done.includes(x) ? 'done' : ''}><a className="lesson" href={`#libri-${b.id}-${x}`}><span><b>{t.name}</b><small>{t.info}</small></span><small className="new">{b.done.includes(x) ? <><Icon n="check" />E bëre</> : 'Hape'}</small></a></li> })}</ol>
        : <p className="note">Zgjidh një qëllim dhe të themi me cilën teknikë të fillosh. Ose zgjidhe vetë këtu poshtë.</p>}</section>
    {kinds.map(([k, name, group]) => <section key={k}><h2>{name}</h2><div className="tiles">{techs.filter(t => t.kind === k).map(t => <a className="tile" key={t.id} href={`#libri-${b.id}-${t.id}`}>
      <i className={'sign ' + group} aria-hidden="true"><Icon n={icons[t.id]} /></i><span><b>{t.name}</b><small>{state(t.id) || t.info}</small></span></a>)}</div></section>)}
    <Tutor about={about(b)} label="Pyet ndihmësin për këto faqe" />
    {b.exercises.length > 0 && <section><h2>Ushtrimet e faqeve</h2>{b.exercises.map((x, i) => <div className="exercise" key={i}><Lines t={x} /><a className="button" href="#foto" aria-label={`Zgjidhe me hapa: ${x.slice(0, 80)}`} onClick={() => update(s => ({ ...s, draft: x }))}>Zgjidhe me hapa</a></div>)}</section>}
    <details><summary>Çfarë lexoi ndihmësi <small>{many(words(b.text), 'fjalë')}</small></summary><p className="note">Krahasoje me librin. Nëse diçka është lexuar gabim, dërgo një foto më të qartë.</p><Lines t={b.text} /></details>
    {sure ? <div className="careful" role="alertdialog" aria-label="Fshirja"><p>Ta fshijmë këtë material me gjithçka që u bë prej tij? Kartelat mbeten te “Përsërit”.</p><div className="row"><button className="main" onClick={() => { update(s => ({ ...s, books: s.books.filter(x => x.id !== b.id) })); location.hash = 'libri' }}>Po, fshije</button><button onClick={() => setSure(false)}>Jo, mbaje</button></div></div>
      : <button className="quiet" onClick={() => setSure(true)}>Fshije materialin</button>}
  </div>
}
const about = (b: Book) => `Lesson from the student's own book: ${b.title}\n${b.text}`.slice(0, 12_000)

function TechPage({ b, t }: { b: Book; t: Tech }) {
  const tech = techOf(t)!, debug = useDebug(), j = useJob(), Body = bodies[t]
  /** One request to the AI, counted with the other follow-up questions of the day. */
  const make = (label: string, f: (sig: AbortSignal, from: { text: string; grade: number | null }) => Promise<void>) => j.run(label, async sig => {
    if (getDebug().limit || !followupsLeft(get(), today())) return j.setProblem('follow')
    // Example answers would be about another topic.
    if (getDebug().practice && !b.example) setDebug({ practice: false })
    await f(sig, { text: b.text, grade: get().grade })
    update(x => use(x, 'followups', today()))
  })
  const did = (more: Partial<Book['best']> = {}) => change(b.id, x => ({ ...x, done: x.done.includes(t) ? x.done : [...x.done, t], best: { ...x.best, ...more } }))
  const path = paths.find(p => p.id === b.path), after = path?.steps.slice(path.steps.indexOf(t) + 1).find(x => !b.done.includes(x)), next = path?.steps.includes(t) ? after : undefined
  return <div className="page narrow"><a className="quiet" href={'#libri-' + b.id}>{b.title}</a><Title>{tech.name}</Title>
    <p className="note">{tech.why}</p>
    {debug.practice && <Example />}
    <JobStatus j={j} />
    <Body b={b} j={j} make={make} did={did} />
    {b.done.includes(t) && <p className="next">{next ? <a className="button" href={`#libri-${b.id}-${next}`}>Tani: {techOf(next)!.name}</a> : <a className="button" href={'#libri-' + b.id}>Teknikat e tjera</a>}</p>}
  </div>
}
interface Props { b: Book; j: Job; make: (label: string, f: (sig: AbortSignal, from: { text: string; grade: number | null }) => Promise<void>) => Promise<void>; did: (more?: Partial<Book['best']>) => void }
const Pick = <T,>({ label, value, list, set }: { label: string; value: T; list: [T, string][]; set: (v: T) => void }) => <section><h2>{label}</h2><div className="row" role="radiogroup" aria-label={label}>{list.map(([v, name]) => <button key={name} role="radio" aria-checked={value === v} className="pill" onClick={() => set(v)}>{name}</button>)}</div></section>
const Careful = () => <p className="note">E bëri inteligjenca artificiale nga faqet e tua dhe mund të gabojë. Krahasoje me librin.</p>
/** The choices for a new one stay folded away while there is something to look at. */
const Again = ({ has, children }: { has: boolean; children: ReactNode }) => (has ? <details className="again"><summary>Bëj një të ri</summary>{children}</details> : <>{children}</>)
const Go = ({ j, children, go }: { j: Job; children: ReactNode; go: () => void }) => <button className="main big" disabled={!!j.busy} onClick={go}>{children}</button>

function Explaining({ b, j, make, did }: Props) {
  const x = b.made.shpjego, name = `libri:${b.id}:shpjego`, [level, setLevel] = useState<Level>(x?.level ?? 'klase'), [i, setI] = useState(() => memory.paused.get(name)?.i ?? 0), [right, setRight] = useState(0), [all, setAll] = useState(false)
  const go = (n: number) => {
    setI(n); memory.paused.set(name, { i: n, wrong: [] }); window.scrollTo(0, 0)
    if (n >= x!.parts.length) { memory.paused.delete(name); update(s => markDay(finishOwn(s, right, today()), today())); did() }
  }
  const part = x?.parts[i], button = x && i + 1 < x.parts.length ? 'Pjesa tjetër' : 'Mbarova'
  return <>
    {x && part && !all && <section className="panel quiz"><Bar at={i} of={x.parts.length} /><p className="note">Pjesa {i + 1} nga {x.parts.length}</p>
      <h2><Rich t={part.title} /></h2><div className="lead"><Lines t={part.text} /></div>
      {part.ask ? <div className="askpart"><Ask key={i} id="part-answer" q={part.ask} next={button} onDone={ok => { if (ok) setRight(right + 1) }} onNext={() => go(i + 1)} /></div> : <button className="main" onClick={() => go(i + 1)}>{button}</button>}</section>}
    {x && !part && <section className="panel end"><h2 tabIndex={-1} ref={e => e?.focus()}>E kalove të gjithë temën</h2><p>Provo ta thuash me fjalët e tua, pa e parë.</p><div className="row"><button onClick={() => { setRight(0); go(0) }}>Nga fillimi</button></div></section>}
    {x && <><button className="quiet" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Kthehu pjesë pas pjese' : 'Lexoje të gjithën njëherësh'}</button>
      {all && x.parts.map((p, k) => <section key={k}><h2><Rich t={p.title} /></h2><Lines t={p.text} /></section>)}<Careful /></>}
    <Again has={!!x}><Pick label="Si ta shpjegoj?" value={level} list={levels} set={setLevel} />
      <Go j={j} go={() => make('Po përgatis shpjegimin…', async (sig, from) => { const made = await teach.explain({ ...from, level }, sig); memory.paused.delete(name); change(b.id, y => ({ ...y, made: { ...y.made, shpjego: made } })); setI(0); setRight(0); setAll(false); window.scrollTo(0, 0) })}>{x ? 'Shpjegoje përsëri' : 'Shpjegoma'}</Go></Again>
  </>
}

function Mapping({ b, j, make, did }: Props) {
  const x = b.made.harta, [shut, setShut] = useState<number[]>([])
  return <>{x && <><section className="map"><h2><Rich t={x.center} /></h2><ul>{x.branches.map((r, i) => <li key={i} className={'k' + (i % 3)}>
    <button aria-expanded={!shut.includes(i)} onClick={() => setShut(shut.includes(i) ? shut.filter(k => k !== i) : [...shut, i])}><Rich t={r.name} /></button>{!shut.includes(i) && <ul>{r.items.map((t, k) => <li key={k}><Rich t={t} /></li>)}</ul>}</li>)}</ul></section>
    <div className="row"><button onClick={() => setShut(shut.length ? [] : x.branches.map((_, i) => i))}>{shut.length ? 'Hapi të gjitha' : 'Mbylli dhe kujtoji vetë'}</button></div><Careful /></>}
    <Again has={!!x}><Go j={j} go={() => make('Po vizatoj hartën…', async (sig, from) => { const made = await teach.mindmap(from, sig); change(b.id, y => ({ ...y, made: { ...y.made, harta: made } })); setShut([]); did() })}>Bëje hartën</Go></Again></>
}

function Cornell({ b, j, make, did }: Props) {
  const x = b.made.kornell, [open, setOpen] = useState<number[]>([]), [hide, setHide] = useState(false)
  return <>{x && <><div className="row"><button aria-pressed={hide} onClick={() => { setHide(!hide); setOpen([]) }}>{hide ? 'Trego shënimet' : 'Fshih shënimet'}</button></div>
    <ul className="facts cornell">{x.rows.map((r, i) => <li key={i}><b><Rich t={r.cue} /></b>{hide && !open.includes(i) ? <button className="quiet" aria-label={'Trego: ' + r.cue} onClick={() => setOpen([...open, i])}>Trego</button> : <span><Rich t={r.note} /></span>}</li>)}</ul>
    <section className="rule"><h2>Përmbledhje</h2><Lines t={x.summary} /></section><Careful /></>}
    <Again has={!!x}><Go j={j} go={() => make('Po shkruaj shënimet…', async (sig, from) => { const made = await teach.cornell(from, sig); change(b.id, y => ({ ...y, made: { ...y.made, kornell: made } })); setHide(false); did() })}>Bëji shënimet</Go></Again></>
}

function Tricks({ b, j, make, did }: Props) {
  const x = b.made.truke
  return <>{x && <><ul className="tricks">{x.map((r, i) => <li key={i}><p className="trick"><Rich t={r.trick} /></p><p><b><Rich t={r.what} /></b></p>{r.how && <p className="note"><Rich t={r.how} /></p>}</li>)}</ul><Careful /></>}
    <Again has={!!x}><Go j={j} go={() => make('Po shpik truke…', async (sig, from) => { const made = await teach.tricks(from, sig); change(b.id, y => ({ ...y, made: { ...y.made, truke: made } })); did() })}>Më jep truke</Go></Again></>
}

function Cards({ b, j, make, did }: Props) {
  const s = useStore(), set = s.sets.find(x => x.id === b.set), full = s.sets.length >= SETS_MAX
  return <>{set && <section className="panel"><h2>{many(set.cards.length, 'kartelë')} gati</h2><p>Përsëriti sot. Ato që i di kthehen pas disa ditësh te “Kartelat për sot”.</p><div className="row"><a className="main" href={'#kartela-g-' + set.id}><Icon n="cards" />Ushtroji</a><a className="button" href={'#set-' + set.id}>Shiko listën</a></div></section>}
    {full && !set ? <p className="careful">{messages.full}</p> : <Again has={!!set}><Go j={j} go={() => make('Po bëj kartelat…', async (sig, from) => {
      if (get().sets.length >= SETS_MAX) return j.setProblem('full')
      const r = await studySet(from, sig)
      if ('status' in r) return j.setProblem(r.status === 'unclear' ? 'unclear' : 'nothing')
      const id = Date.now().toString(36)
      update(y => ({ ...y, sets: [{ id, at: Date.now(), ...r, ...(b.example && { example: true }) }, ...y.sets] })); change(b.id, y => ({ ...y, set: id })); did()
    })}>Bëji kartelat</Go></Again>}</>
}

const hardness: [boolean, string][] = [[false, 'Bazë'], [true, 'I vështirë']]
function Quizzing({ b, j, make, did }: Props) {
  const x = b.made.kuiz, name = `libri:${b.id}:kuiz`, [count, setCount] = useState(10), [hard, setHard] = useState(false), [on, setOn] = useState(false), [wrong, setWrong] = useState<number[] | null>(null)
  const items = (x ?? []).map(q => ({ q }))
  if (x && wrong) return <Done items={items} wrong={wrong}><button className="main" onClick={() => setWrong(null)}>Vazhdo</button></Done>
  if (x && on) return <Run questions={x} name={name} onEnd={w => { const right = x.length - w.length, old = b.best.kuiz; pay(right); did(!old || right / x.length >= old[0] / old[1] ? { kuiz: [right, x.length] } : {}); log('step', `book quiz: ${right}/${x.length}`); setWrong(w); setOn(false) }} />
  return <>{x && <section className="panel"><h2>Kuiz me {x.length} pyetje</h2>{b.best.kuiz && <p>Rezultati më i mirë: <b>{b.best.kuiz[0]} nga {b.best.kuiz[1]}</b></p>}<button className="main" onClick={() => setOn(true)}>{memory.paused.has(name) ? 'Vazhdo kuizin' : 'Fillo kuizin'}</button></section>}
    <Again has={!!x}><Pick label="Sa pyetje" value={count} list={[[5, '5'], [10, '10'], [15, '15']]} set={setCount} /><Pick label="Niveli" value={hard} list={hardness} set={setHard} />
      <Go j={j} go={() => make('Po shkruaj pyetjet…', async (sig, from) => { const made = await teach.test({ ...from, count, hard, exam: false, not: (x ?? []).map(q => q.q) }, sig); memory.paused.delete(name); change(b.id, y => ({ ...y, made: { ...y.made, kuiz: made } })) })}>Bëje kuizin</Go></Again></>
}

function Exam({ b, j, make, did }: Props) {
  const x = b.made.provim, saved = memory.tests.get(b.id), [run, setRun] = useState(saved && x && saved.answers.length === x.questions.length ? saved : null), [count, setCount] = useState(12), [hard, setHard] = useState(false), [end, setEnd] = useState<{ answers: string[]; late: boolean } | null>(null), [sure, setSure] = useState(false)
  const latest = useRef(run); latest.current = run
  if (x && end) {
    const items = x.questions.map((q, i) => ({ q, a: end.answers[i] })), wrong = items.filter(y => mark(y.q, y.a) !== 'right'), right = items.length - wrong.length
    return <section className="panel end">{end.late && <p>Koha mbaroi, prandaj provimi u dorëzua vetë.</p>}<p className="score">{markOf(right, items.length)}</p><h2 tabIndex={-1} ref={e => e?.focus()}>Nota {markOf(right, items.length)}: {right} nga {items.length} të sakta</h2>
      <p><b>+{right * 2} pikë</b>. Nota është e përafërt; çdo mësues i ndan pikët ndryshe.</p><div className="row"><button className="main" onClick={() => setEnd(null)}>Vazhdo</button><a className="button" href={`#libri-${b.id}-shpjego`}>Kthehu te shpjegimi</a></div>
      {wrong.length > 0 && <><h3>Gabimet, me shpjegim</h3><Review list={wrong.map(y => ({ q: y.q, mine: isFull(y.q, y.a) ? given(y.q, y.a) : 'pa përgjigje' }))} /></>}</section>
  }
  if (x && run) {
    const open = x.questions.filter((q, i) => !isFull(q, run.answers[i])).length
    const set = (i: number, v: string) => { const r = { ...run, answers: run.answers.map((a, k) => (k === i ? v : a)) }; memory.tests.set(b.id, r); setRun(r); setSure(false) }
    const hand = (late = false) => {
      const r = latest.current
      if (!r) return
      const right = x.questions.filter((q, i) => mark(q, r.answers[i]) === 'right').length, old = b.best.provim
      memory.tests.delete(b.id); setRun(null); setSure(false); setEnd({ answers: r.answers, late }); pay(right); did(!old || right / x.questions.length >= old[0] / old[1] ? { provim: [right, x.questions.length] } : {}); log('step', `book test: ${right}/${x.questions.length}`); window.scrollTo(0, 0)
    }
    return <section className="paper"><div className="examhead stick"><p className="note">{x.questions.length - open} nga {x.questions.length} me përgjigje</p><Clock end={run.end} onEnd={() => hand(true)} /></div>
      <ol>{x.questions.map((q, i) => <li key={i}><h2><Rich t={q.q} /></h2><Field id={`test-${i}`} q={q} v={run.answers[i]} set={v => set(i, v)} /></li>)}</ol>
      {sure ? <div className="careful" role="alertdialog" aria-label="Dorëzimi"><p>{open ? `Ke ende ${open} pyetje pa përgjigje. Ta dorëzojmë?` : 'Iu përgjigje të gjitha pyetjeve. Ta dorëzojmë?'}</p><div className="row"><button className="main" onClick={() => hand()}>Po, dorëzoje</button><button onClick={() => setSure(false)}>Jo ende</button></div></div> : <button className="main big" onClick={() => setSure(true)}>Dorëzo</button>}</section>
  }
  return <>{x && <section className="panel"><h2>Provim me {x.questions.length} pyetje</h2><p>Ke {x.minutes} minuta. {b.best.provim && <>Rezultati më i mirë: <b>nota {markOf(...b.best.provim)}</b>.</>}</p><button className="main" onClick={() => { const r = { end: Date.now() + x.minutes * 60_000, answers: x.questions.map(() => '') }; memory.tests.set(b.id, r); setRun(r); window.scrollTo(0, 0) }}>Fillo provimin</button></section>}
    <Again has={!!x}><Pick label="Sa pyetje" value={count} list={[8, 12, 20].map((n): [number, string] => [n, `${n} pyetje, ${minutesFor(n)} min`])} set={setCount} /><Pick label="Niveli" value={hard} list={hardness} set={setHard} />
      <Go j={j} go={() => make('Po shkruaj provimin…', async (sig, from) => { const made = await teach.makeTest({ ...from, count, hard, exam: true, not: (x?.questions ?? []).map(q => q.q) }, sig); memory.tests.delete(b.id); change(b.id, y => ({ ...y, made: { ...y.made, provim: made } })) })}>Bëje provimin</Go></Again></>
}

function Writing({ b, j, make, did, how }: Props & { how: 'kujto' | 'mesues' }) {
  const key = b.id + how, [mine, setMine] = useState(memory.texts.get(key) ?? ''), [r, setR] = useState<Feedback | null>(null), [danger, setDanger] = useState(false), n = words(mine)
  const write = (t: string) => { setMine(t); memory.texts.set(key, t) }
  if (danger) return <NotAlone back={() => setDanger(false)} />
  if (r) return <section aria-live="polite">
    <p className="score">{r.covered.length}/{r.covered.length + r.missing.length}</p><h2 tabIndex={-1} ref={e => e?.focus()}>{r.missing.length || r.wrong.length ? 'Kaq ide i ke të sakta' : 'I ke të gjitha idetë!'}</h2>
    {r.wrong.length > 0 && <div className="verdict bad"><h3><Icon n="cross" />Për t’u ndrequr</h3><ul>{r.wrong.map((w, i) => <li key={i}><p>Ti shkrove: <Rich t={w.said} /></p><p><b><Rich t={w.right} /></b></p></li>)}</ul></div>}
    {r.missing.length > 0 && <section className="rule"><h2>Të mungon</h2><ul>{r.missing.map((x, i) => <li key={i}><Rich t={x} /></li>)}</ul></section>}
    {r.covered.length > 0 && <div className="verdict good"><h3><Icon n="check" />E ke saktë</h3><ul>{r.covered.map((x, i) => <li key={i}><Rich t={x} /></li>)}</ul></div>}
    {r.tip && <p className="gap">{r.tip}</p>}
    <div className="row"><button className="main" onClick={() => { if (how === 'kujto') write(''); setR(null) }}>{how === 'kujto' ? 'Provo përsëri nga e para' : 'Përmirësoje tekstin'}</button></div><Careful /></section>
  return <form className="ask" onSubmit={e => { e.preventDefault(); if (n >= 8) void make('Po lexoj çfarë shkrove…', async (sig, from) => {
    const f = await teach.feedback({ ...from, mine: mine.trim(), how }, sig)
    if ('status' in f) return setDanger(true)
    setR(f); update(s => markDay(finishOwn(s, f.covered.length, today()), today())); did()
  }) }}>
    <label htmlFor="mine">{how === 'kujto' ? 'Mbylle librin. Shkruaj gjithçka që mban mend.' : 'Shpjegoja temën një fëmije dhjetëvjeçar.'}</label>
    <textarea id="mine" rows={9} maxLength={6000} value={mine} disabled={!!j.busy} onChange={e => write(e.target.value)} placeholder={how === 'kujto' ? 'Fjalë, fakte, formula, në çfarëdo radhe' : 'Mendoje se je në tabelë…'} />
    <button className="main" disabled={n < 8 || !!j.busy}>Kontrolloje</button>{n < 8 && <p className="note">Shkruaj të paktën 8 fjalë.</p>}
  </form>
}

function Talking({ b, j, make, did }: Props) {
  const [talk, setTalk] = useState<Said[]>(() => memory.talks.get(b.id) ?? []), [text, setText] = useState(''), [asked, setAsked] = useState(''), [end, setEnd] = useState(false), [danger, setDanger] = useState(false)
  const send = (answer: string) => make('Po mendoj…', async (sig, from) => {
    setAsked(answer)
    try {
      const r = await teach.talk({ ...from, talk, answer }, sig)
      if ('status' in r) return setDanger(true)
      const all = [...talk, { me: answer, ai: r.text }]
      setTalk(all); memory.talks.set(b.id, all); setText(''); setEnd(r.done)
      if (r.done || all.length > 5) { did(); update(s => markDay(s, today())) }
    } finally { setAsked('') }
  })
  if (danger) return <NotAlone back={() => setDanger(false)} />
  if (!talk.length) return <Go j={j} go={() => void send('')}>Fillo bisedën</Go>
  return <section className="tutor"><div aria-live="polite">{talk.map((t, i) => <div className="said" key={i}>{t.me && <p className="me">{t.me}</p>}<div className="ai"><Lines t={t.ai} /></div></div>)}{asked && <p className="me">{asked}</p>}</div>
    {end ? <button className="main" onClick={() => { memory.talks.delete(b.id); setTalk([]); setEnd(false) }}>Bisedë e re</button>
      : !asked && <form onSubmit={e => { e.preventDefault(); if (text.trim()) void send(text.trim()) }}><label htmlFor="reply">Përgjigjja jote</label><textarea id="reply" rows={2} maxLength={800} value={text} onChange={e => setText(e.target.value)} />
        <div className="row"><button className="main" disabled={!text.trim() || !!j.busy}>Përgjigju</button><button type="button" disabled={!!j.busy} onClick={() => void send('Nuk e di')}>Nuk e di, më ndihmo</button></div></form>}</section>
}

const bodies: Record<Tech, (p: Props) => ReactNode> = {
  shpjego: Explaining, harta: Mapping, kornell: Cornell, truke: Tricks, kartela: Cards, kuiz: Quizzing, provim: Exam, bisede: Talking,
  kujto: p => <Writing key="kujto" {...p} how="kujto" />, mesues: p => <Writing key="mesues" {...p} how="mesues" />,
}
