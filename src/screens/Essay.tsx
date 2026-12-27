import { useEffect, useRef, useState } from 'react'
import { AiError, essayAdvice, type Advice } from '../lib/ai'
import { log } from '../lib/log'
import { markDay, photosLeft, use } from '../lib/progress'
import { get, getDebug, today, update, useDebug, useStore } from '../lib/store'
import { Lines, Rich, Title } from '../ui/bits'
import { Trouble, type Problem } from '../ui/trouble'

/** Our own topics, in the style of the argumentative and personal essays in the programme. */
export const topics = [
  'A na afrojnë apo na largojnë rrjetet sociale?', 'Të ikësh apo të qëndrosh: e ardhmja e të rinjve shqiptarë', 'Libri apo ekrani: ku mësojmë më shumë?',
  'Një vend i Shqipërisë që do t’ia tregoja botës', 'Çfarë do të thotë besa sot?', 'A duhet të kenë nota sjellja dhe përpjekja?',
  'Një gabim që më mësoi diçka', 'Mbrojtja e lumenjve: detyra e kujt është?', 'A e bën AI-ja mësimin më të lehtë apo më të cekët?',
  'Personazhi letrar që do të doja ta takoja', 'Pse duhet ta ruajmë dialektin e gjyshërve?', 'Suksesi: talent apo punë?',
]
const list = ['Hyrja e prezanton temën dhe mendimin tim.', 'Çdo paragraf ka një ide të vetme.', 'Çdo ide ka një shembull ose arsye.', 'Kam përmendur edhe mendimin e kundërt.', 'Mbyllja nuk përsërit fjalë për fjalë hyrjen.', 'I kontrollova ë, ç dhe shenjat e pikësimit.']
const MIN = 40

export function Essay() {
  const s = useStore(), debug = useDebug(), { topic, text } = s.essay, words = text.split(/\s+/).filter(Boolean).length, t = topic % topics.length
  const [ticks, setTicks] = useState<Record<number, boolean>>({}), [busy, setBusy] = useState(false), [problem, setProblem] = useState<Problem | null>(null), [advice, setAdvice] = useState<Advice | null>(null)
  const stop = useRef<AbortController | null>(null)
  useEffect(() => () => stop.current?.abort(), [])
  const set = (e: Partial<typeof s.essay>) => update(x => ({ ...x, essay: { ...x.essay, ...e } }))
  const left = debug.limit ? 0 : photosLeft(s, today())
  const send = async () => {
    if (stop.current) return
    if (!left) return setProblem('limit')
    const c = new AbortController(); stop.current = c; setBusy(true); setProblem(null)
    try {
      const a = await essayAdvice({ topic: topics[t], text, grade: get().grade }, c.signal)
      setAdvice(a); update(x => { const y = use(x, 'photos', today()); return getDebug().practice ? y : markDay(y, today()) })
    } catch (e) {
      const k: Problem = e instanceof AiError ? e.code : 'down'
      if (!(e instanceof AiError)) log('error', 'Essay: ' + String(e))
      if (k !== 'stopped') setProblem(k)
    } finally { stop.current = null; setBusy(false) }
  }
  return <div className="page narrow"><a className="quiet" href="#provimet">Provimet</a><Title>Shkruaj një ese</Title>
    <div className="task"><p>{topics[t]}</p></div>
    <button className="quiet" onClick={() => { set({ topic: (t + 1) % topics.length }); setAdvice(null); setTicks({}); setProblem(null) }}>Temë tjetër</button>
    <label htmlFor="essay">Eseja jote</label>
    <textarea id="essay" rows={14} maxLength={8000} value={text} onChange={e => set({ text: e.target.value })} placeholder="Fillo me një plan të shkurtër: hyrja, dy ose tri ide, mbyllja." />
    <p className="note" role="status">{words} fjalë. Synim i mirë për stërvitje: 250 deri 350. Ruhet vetë në këtë pajisje.</p>
    <section><h2>Lista e kontrollit</h2>{list.map((x, i) => <label className="check" key={i}><input type="checkbox" checked={!!ticks[i]} onChange={e => setTicks({ ...ticks, [i]: e.target.checked })} />{x}</label>)}</section>
    {busy ? <div className="busy" role="status"><i /><span>Po e lexoj esenë…</span><button className="quiet" onClick={() => stop.current?.abort()}>Ndalo</button></div>
      : <button className="main big" disabled={words < MIN} onClick={send}>Kërko këshilla</button>}
    <p className="note">{words < MIN ? `Për këshilla duhen të paktën ${MIN} fjalë.` : `Përdor një nga ${left} shpjegimet që të kanë mbetur sot.`} Ndihmësi jep këshilla, nuk e shkruan në vendin tënd. Teksti i dërgohet ndihmësit, prandaj mos shkruaj emra ose adresa.</p>
    <Trouble problem={problem} set={setProblem} />
    {advice && <section className="panel" aria-live="polite"><h2>Këshillat</h2>{debug.practice && <p className="example">Ky është një shembull i ruajtur, jo mendimi për esenë tënde.</p>}
      <h3>Çfarë funksionon</h3><Lines t={advice.good} />
      <h3>Çfarë të përmirësosh</h3><ol>{advice.better.map((x, i) => <li key={i}><Rich t={x} /></li>)}</ol>
      {advice.language.length > 0 && <><h3>Gjuha</h3><ul>{advice.language.map((x, i) => <li key={i}><Rich t={x} /></li>)}</ul></>}
      <p className="note">Nuk është notë zyrtare. Inteligjenca artificiale mund të gabojë; pyet edhe mësuesin.</p></section>}
  </div>
}
