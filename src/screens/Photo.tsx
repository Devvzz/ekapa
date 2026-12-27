import { useEffect, useRef, useState } from 'react'
import { readPhoto, readText, similar, simpler, solve, type Extra, type Solution } from '../lib/ai'
import { finish, openPhoto, rotate, type Crop } from '../lib/image'
import { addHistory, followupsLeft, markDay, photosLeft, use, VERSION, type Mode, type Saved } from '../lib/progress'
import { hasServer, sendReport } from '../lib/server'
import { get, getDebug, setDebug, today, update, useDebug, useStore } from '../lib/store'
import { Icon, Lines, Rich, Title } from '../ui/bits'
import { codeOf, messages, NotAlone, Trouble, type Problem } from '../ui/trouble'
import { TypeAnswer } from './Quiz'
import { Tutor } from './Tutor'

const modes: { id: Mode; name: string; info: string }[] = [
  { id: 'explain', name: 'Shpjegoje', info: 'Hap pas hapi' },
  { id: 'hint', name: 'Vetëm një ndihmë', info: 'Pastaj provo vetë' },
  { id: 'check', name: 'Kontrollo punën time', info: 'Gjej ku gabova' },
]

export function CropBox({ src, crop, set }: { src: HTMLCanvasElement; crop: Crop | null; set: (c: Crop | null) => void }) {
  const box = useRef<HTMLDivElement>(null), from = useRef<{ x: number; y: number } | null>(null), [url, setUrl] = useState('')
  useEffect(() => { setUrl(src.toDataURL('image/jpeg', 0.8)) }, [src])
  const at = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect(), f = (v: number) => Math.min(1, Math.max(0, v))
    return { x: f((e.clientX - r.left) / r.width), y: f((e.clientY - r.top) / r.height) }
  }
  return <div className="crop" ref={box}
    onPointerDown={e => { from.current = at(e); e.currentTarget.setPointerCapture(e.pointerId) }}
    onPointerMove={e => {
      const a = from.current; if (!a) return
      const b = at(e), c = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }
      if (c.w > 0.05 && c.h > 0.03) set(c)
    }}
    onPointerUp={() => { from.current = null }} onPointerCancel={() => { from.current = null }}>
    {url && <img src={url} alt="Fotoja jote e ushtrimit" draggable={false} />}
    {crop && <i style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`, height: `${crop.h * 100}%` }} />}
  </div>
}

function Extras({ exercise, busy, run }: { exercise: string; busy: boolean; run: Follow }) {
  const [list, setList] = useState<Extra[] | null>(null), [done, setDone] = useState<Record<number, boolean>>({})
  if (!list) return <button disabled={busy} onClick={() => run(async s => setList(await similar({ exercise, grade: get().grade }, s)))}>Ushtrime të ngjashme</button>
  return <section><h2>Provoje vetë</h2>{list.map((x, i) => <div className="panel" key={i}>
    <h3><Rich t={x.q} /></h3>
    {i in done ? <div className={'verdict ' + (done[i] ? 'good' : 'bad')} role="status"><h3><Icon n={done[i] ? 'check' : 'cross'} />{done[i] ? 'Saktë!' : 'Jo tamam'}</h3><p>Përgjigjja: <b><Rich t={x.answer} /></b></p><Lines t={x.why} /></div>
      : <TypeAnswer id={'extra-' + i} answer={x.answer} onDone={d => setDone({ ...done, [i]: d.right })} />}
  </div>)}</section>
}

type Follow = (f: (s: AbortSignal) => Promise<void>) => Promise<void>

const aboutSolution = (i: Saved) => `Exercise: ${i.exercise}\n${i.steps.map((s, n) => `Step ${n + 1}, ${s.title}: ${s.text}`).join('\n')}\nAnswer: ${i.answer}`

export function SolutionView({ item, sol, follow, busy, again }: { item: Saved; sol: Solution | null; follow: Follow; busy: boolean; again?: () => void }) {
  const [shown, setShown] = useState(item.mode === 'hint' ? 0 : sol ? 1 : item.steps.length)
  const [easy, setEasy] = useState<Record<number, string>>({}), [told, setTold] = useState(''), [open, setOpen] = useState(false), more = item.more
  const all = shown >= item.steps.length
  const word = { right: 'Zgjidhja jote është e saktë!', wrong: 'Ka një gabim. Hajde ta gjejmë bashkë.', unfinished: 'Je në rrugë të mbarë, por nuk ka mbaruar ende.' }
  return <div>
    {item.example && <p className="example">Ky është një shembull i ruajtur, jo përgjigjja për ushtrimin tënd.</p>}
    <div className="task"><Lines t={item.exercise} /></div>
    {sol?.verdict && <h2>{word[sol.verdict]}</h2>}
    {item.hint && <section className="rule"><h2>Një ndihmë e vogël</h2><Lines t={item.hint} /></section>}
    {more?.idea && shown > 0 && <section className="rule"><h2>Ideja</h2><Lines t={more.idea} /></section>}
    <ol className="steps" aria-live="polite">{item.steps.slice(0, shown).map((s, i) => <li key={i}>
      <h3><Rich t={s.title} /></h3><Lines t={s.text} />
      {easy[i] ? <div className="easy"><b>Më thjesht</b><Lines t={easy[i]} /></div>
        : <button className="quiet" disabled={busy} onClick={() => follow(async sig => { const t = await simpler({ exercise: item.exercise, step: s, grade: get().grade }, sig); setEasy(o => ({ ...o, [i]: t })) })}>Nuk e kuptoj këtë hap</button>}
    </li>)}</ol>
    {!all && <div className="row"><button className="main" onClick={() => setShown(shown + 1)}>{shown ? 'Hapi tjetër' : 'Trego hapin e parë'}</button><button className="quiet" onClick={() => setShown(item.steps.length)}>Trego të gjitha</button></div>}
    {all && <>
      <div className="answer"><Lines t={item.answer} /></div>
      {sol?.checked === 'yes' && <p className="note"><Icon n="check" />Llogaritja u kontrollua edhe me makinën llogaritëse.</p>}
      {sol?.checked === 'no' && <p className="careful" role="alert">Kujdes: makina llogaritëse nxori rezultat tjetër. Kontrolloje me mësuesin para se ta përdorësh.</p>}
      {more?.proof && <><h3>Kontrolloje vetë</h3><Lines t={more.proof} /></>}
      {more?.trap && <><h3>Kujdes nga ky gabim</h3><Lines t={more.trap} /></>}
      {more?.ask && <section className="rule"><h2>A e kuptove?</h2><Lines t={more.ask.q} />{open ? <div className="easy" role="status"><Lines t={more.ask.a} /></div> : <button onClick={() => setOpen(true)}>Mendoje, pastaj shiko përgjigjen</button>}</section>}
      <p className="note">Inteligjenca artificiale mund të gabojë. Nëse diçka nuk të duket e saktë, pyet mësuesin.</p>
      <div className="row"><Extras exercise={item.exercise} busy={busy} run={follow} />{again && <button disabled={busy} onClick={again}>Zgjidhe edhe një herë, me më shumë kujdes</button>}
        {told ? <p className="note" role="status">{told}</p> : <button className="quiet" onClick={() => { setTold('Faleminderit! Raporti u ruajt në këtë pajisje.'); if (hasServer && !item.example) void sendReport({ exercise: item.exercise, answer: item.steps.map(x => `${x.title}: ${x.text}`).join('\n') + '\n' + item.answer, version: VERSION }).then(ok => { if (ok) setTold('Faleminderit! Ushtrimi dhe përgjigjja na u dërguan, pa emrin tënd.') }); update(s => ({ ...s, reports: [{ at: Date.now(), exercise: item.exercise, answer: item.answer, note: '' }, ...s.reports].slice(0, 20) })) }}>Kjo është gabim</button>}</div>
      {!item.example && <Tutor about={aboutSolution(item)} label="Pyet diçka për këtë zgjidhje" />}
    </>}
  </div>
}

type Stage = 'start' | 'photo' | 'confirm' | 'solution' | 'danger'

export function PhotoHelper() {
  const s = useStore(), debug = useDebug()
  const [stage, setStage] = useState<Stage>('start'), [mode, setMode] = useState<Mode>('explain')
  const [src, setSrc] = useState<HTMLCanvasElement | null>(null), [crop, setCrop] = useState<Crop | null>(null), [blob, setBlob] = useState<Blob | null>(null)
  const [options, setOptions] = useState<string[]>([]), [exercise, setExercise] = useState(''), [work, setWork] = useState(''), [unsure, setUnsure] = useState<string[]>([]), [seen, setSeen] = useState('')
  const [busy, setBusy] = useState(''), [problem, setProblem] = useState<Problem | null>(null)
  const [item, setItem] = useState<Saved | null>(null), [sol, setSol] = useState<Solution | null>(null)
  const stop = useRef<AbortController | null>(null), top = useRef<HTMLDivElement>(null)
  const left = debug.limit ? 0 : photosLeft(s, today())

  useEffect(() => { if (stage !== 'start') top.current?.scrollIntoView({ block: 'start' }) }, [stage])
  useEffect(() => () => stop.current?.abort(), [])
  // An exercise sent here from another page (see Book) begins a new one.
  useEffect(() => { if (s.draft && stage !== 'start') reset() }, [s.draft])

  // One job at a time: a double tap can never send the same exercise twice.
  const job = async (label: string, f: (sig: AbortSignal) => Promise<void>) => {
    if (stop.current) return
    const c = new AbortController(); stop.current = c
    setBusy(label); setProblem(null)
    try { await f(c.signal) } catch (e) { const k = codeOf(e); if (k !== 'stopped') setProblem(k) } finally { stop.current = null; setBusy('') }
  }
  const follow: Follow = f => job('Po mendoj…', async sig => {
    if (!followupsLeft(get(), today())) return setProblem('follow')
    await f(sig); update(x => use(x, 'followups', today()))
  })
  useEffect(() => { if (!blob) return setSeen(''); const u = URL.createObjectURL(blob); setSeen(u); return () => URL.revokeObjectURL(u) }, [blob])
  const reset = () => { stop.current?.abort(); setStage('start'); setSrc(null); setCrop(null); setBlob(null); setItem(null); setSol(null); setProblem(null); setExercise(''); setWork(''); setOptions([]) }

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (f) void job('Po hap foton…', async () => { setSrc(await openPhoto(f)); setCrop(null); setStage('photo') })
  }
  const read = (photo: boolean) => job(photo ? 'Po lexoj foton…' : 'Po lexoj pyetjen…', async sig => {
    if (!left) return setProblem('limit')
    const b = photo && src ? await finish(src, crop) : null
    const r = b ? await readPhoto(b, mode, sig) : await readText(s.draft.trim(), mode, sig)
    if (r.status === 'danger') return setStage('danger')
    if (r.status !== 'ok') return setProblem(r.status)
    setBlob(b); setOptions(r.exercises); setExercise(r.exercises[0]); setWork(r.work); setUnsure(r.unsure); setStage('confirm')
  })
  const explain = (doubt = false) => job(doubt ? 'Po e zgjidh sërish nga fillimi…' : mode === 'check' ? 'Po kontrolloj punën tënde…' : 'Po e zgjidh dhe po e kontrolloj…', async sig => {
    if (doubt ? !followupsLeft(get(), today()) : !left) return setProblem(doubt ? 'follow' : 'limit')
    const example = getDebug().practice
    const r = await solve({ exercise: exercise.trim(), work: mode === 'check' ? work.trim() : '', mode, grade: get().grade, image: blob, doubt }, sig)
    const it: Saved = { id: Date.now().toString(36), at: Date.now(), mode, exercise: exercise.trim(), hint: mode === 'explain' ? '' : r.hint, steps: r.steps, answer: r.answer, more: r.more, ...(example ? { example: true } : {}) }
    update(x => { const y = use(x, doubt ? 'followups' : 'photos', today()); return example ? { ...y, draft: '' } : { ...markDay(addHistory(y, it), today()), draft: '' } })
    setItem(it); setSol(r); setSrc(null); setStage('solution')
  })

  const modePicker = <div className="modes" role="radiogroup" aria-label="Si të ndihmoj?">{modes.map(m => <button type="button" role="radio" aria-checked={mode === m.id} key={m.id} onClick={() => setMode(m.id)}><b>{m.name}</b><small>{m.info}</small></button>)}</div>

  return <div className="page narrow" ref={top}>
    <Title>Ndihma me foto</Title>
    {debug.practice && <p className="example">Po sheh përgjigje shembull, jo ndihmësin e vërtetë. <button className="quiet" onClick={() => { setDebug({ practice: false }); reset() }}>Fik shembullin</button></p>}
    {busy && <div className="busy" role="status"><i /><span>{busy}</span><button className="quiet" onClick={() => stop.current?.abort()}>Ndalo</button></div>}
    <Trouble problem={problem} set={setProblem} />

    {stage === 'start' && <fieldset disabled={!!busy}>
      <p>Fotografo një ushtrim ose shkruaje. Ta shpjegojmë me hapa të vegjël, që herën tjetër ta zgjidhësh vetë.</p>
      <div className="row">
        <label className="main file"><Icon n="camera" />Bëj foto<input id="camera" type="file" accept="image/*" capture="environment" onChange={pick} /></label>
        <label className="button file">Zgjidh nga galeria<input id="gallery" type="file" accept="image/*" onChange={pick} /></label>
      </div>
      <form className="ask" onSubmit={e => { e.preventDefault(); if (s.draft.trim()) void read(false) }}>
        <label htmlFor="ask">Ose shkruaje ushtrimin</label>
        <textarea id="ask" rows={3} maxLength={2000} value={s.draft} onChange={e => update(x => ({ ...x, draft: e.target.value }))} placeholder="p.sh. Zgjidh 3x + 5 = 20" />
        {s.draft.trim() && <>{modePicker}<button className="main">Vazhdo</button></>}
      </form>
      <p>Ke një faqe të tërë libri ose një PDF? <a href="#libri">Mësoje me shpjegim, kuiz ose provim</a>.</p>
      <p className="note">{left === 0 ? messages.limit : left === 1 ? 'Sot të ka mbetur 1 shpjegim.' : `Sot të kanë mbetur ${left} shpjegime.`} Mos fotografo fytyra ose emra. Fotoja i dërgohet ndihmësit dhe nuk ruhet në aplikacion.</p>
      {s.history.length > 0 && <section><h2>Shpjegimet e mëparshme</h2>{s.history.slice(0, 5).map(h => <button className="lesson" key={h.id} onClick={() => { setItem(h); setSol(null); setBlob(null); setStage('solution') }}><span><b>{h.exercise.replace(/[{}*]/g, '').slice(0, 90)}</b><small>{new Date(h.at).toLocaleDateString('sq')}</small></span></button>)}</section>}
    </fieldset>}

    {stage === 'photo' && src && <fieldset disabled={!!busy}>
      <p>Lëviz gishtin mbi foto për të zgjedhur vetëm një ushtrim.</p>
      <CropBox src={src} crop={crop} set={setCrop} />
      <div className="row"><button onClick={() => { setSrc(rotate(src)); setCrop(null) }}>Rrotulloje</button><button disabled={!crop} onClick={() => setCrop(null)}>Gjithë fotoja</button><button className="quiet" onClick={reset}>Foto tjetër</button></div>
      {modePicker}<button className="main big" onClick={() => read(true)}>Lexoje foton</button>
    </fieldset>}

    {stage === 'confirm' && <fieldset disabled={!!busy}>
      <h2>A e lexova saktë?</h2>
      {seen && <details className="seen" open><summary>Fotoja jote</summary><img src={seen} alt="Fotoja që dërgove" /></details>}
      {unsure.length > 0 && <div className="careful" role="status"><b>Këto nuk i pashë qartë:</b><ul>{unsure.map((u, i) => <li key={i}>{u}</li>)}</ul></div>}
      {options.length > 1 && <><p>Gjeta {options.length} ushtrime. Zgjidh njërin.</p><div className="options" role="radiogroup" aria-label="Ushtrimet">{options.map((o, i) => <button type="button" role="radio" aria-checked={o === exercise} key={i} onClick={() => setExercise(o)}><Rich t={o} /></button>)}</div></>}
      <label htmlFor="exercise">Ndryshoje nëse ka ndonjë gabim</label>
      <textarea id="exercise" rows={4} maxLength={3000} value={exercise} onChange={e => setExercise(e.target.value)} />
      {mode === 'check' && <><label htmlFor="work">Zgjidhja jote</label><textarea id="work" rows={4} maxLength={3000} value={work} onChange={e => setWork(e.target.value)} placeholder="Shkruaj hapat që bëre" /></>}
      <div className="row"><button className="main" disabled={!exercise.trim() || (mode === 'check' && !work.trim())} onClick={() => explain()}>Po, vazhdo</button><button className="quiet" onClick={reset}>Nga fillimi</button></div>
    </fieldset>}

    {stage === 'solution' && item && <><SolutionView key={item.id} item={item} sol={sol} follow={follow} busy={!!busy} again={sol && !item.example ? () => void explain(true) : undefined} /><button className="big" onClick={reset}>Ushtrim i ri</button></>}

    {stage === 'danger' && <NotAlone back={reset} />}
  </div>
}
