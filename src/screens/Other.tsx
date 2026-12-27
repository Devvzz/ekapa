import { useState, useSyncExternalStore } from 'react'
import { lessons, ofSubject } from '../content/lessons'
import { subjects } from '../content/subjects'
import { examOf } from '../lib/exam'
import { liveAi, stats } from '../lib/ai'
import { badges, fromCode, toCode } from '../lib/extras'
import { logSnapshot, onLog } from '../lib/log'
import { addDays, currentStreak, GOALS, GRADES, isPassed, limits, photosLeft, stars, VERSION } from '../lib/progress'
import { get, getDebug, replace, resetDebug, setDebug, storageWorks, today, update, useDebug, useStore, wipe, type Debug } from '../lib/store'
import { verifyLessons } from '../lib/verify'
import { Icon, Title } from '../ui/bits'
import { examName, Parts } from './Exams'
import { LessonRow, Tile } from './Lessons'
import { isStatic } from '../lib/server'
import { OnlineSettings } from './Online'
import { daysText as days } from './Quiz'
import { TodayRows, Tools } from './Study'

function Week() {
  const s = useStore(), t = today(), names = ['Di', 'Hë', 'Ma', 'Më', 'En', 'Pr', 'Sh']
  return <div className="week">{[6, 5, 4, 3, 2, 1, 0].map(k => {
    const d = addDays(t, -k), on = s.days.includes(d), [y, m, x] = d.split('-').map(Number)
    return <span key={d} className={(on ? 'on ' : '') + (k ? '' : 'now')}><i aria-label={on ? 'mësove' : 'pa mësim'} role="img">{on && <Icon n="check" />}</i>{names[new Date(y, m - 1, x).getDay()]}</span>
  })}</div>
}

/** An exercise book seen through a phone camera: the app's one picture. */
const Book = () => <svg className="book" viewBox="0 0 440 340" role="img" aria-label="Telefon që fotografon një fletore me ekuacionin 2x + 3 = 11">
  <defs><pattern id="sq" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" fill="none" stroke="#a9d6f7" strokeWidth="1" /></pattern><clipPath id="scr"><rect x="222" y="74" width="150" height="212" rx="10" /></clipPath></defs>
  <g transform="rotate(-7 180 170)">
    <path d="M36 48h270v262H36z" fill="#8f1c10" opacity=".45" /><path d="M24 34h270v262H24z" fill="#fff" /><path d="M24 34h270v262H24z" fill="url(#sq)" />
    <path d="M66 34v262" stroke="#ff9d8f" strokeWidth="2" /><path d="M24 34h14v262H24z" fill="#dcecf8" />
    <g fill="none" stroke="#2b1030" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M88 92c4-13 24-12 22 2-2 10-14 17-23 26h26M124 98l18 22M142 98l-18 22M160 108h20M170 98v20M196 88c14-7 24 6 9 14 17 2 12 22-10 17M232 104h20M232 114h20" />
      <path d="M88 160c4-13 24-12 22 2-2 10-14 17-23 26h26M124 166l18 22M142 166l-18 22M164 172h20M164 182h20" />
    </g>
    <path d="M88 212q30 8 60 0" fill="none" stroke="#e8432e" strokeWidth="4" strokeLinecap="round" />
  </g>
  <g transform="rotate(6 297 180)">
    <rect x="222" y="60" width="172" height="262" rx="24" fill="#8f1c10" opacity=".5" /><rect x="211" y="44" width="172" height="262" rx="24" fill="#2b1030" /><path d="M235 46h124" stroke="#6d4a72" strokeWidth="3" strokeLinecap="round" />
    <g clipPath="url(#scr)"><path d="M222 74h150v212H222z" fill="#fff" /><path d="M222 74h150v212H222z" fill="url(#sq)" />
      <g fill="none" stroke="#2b1030" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"><path d="M244 128l20 26M264 128l-20 26M282 137h20M282 149h20M340 122l-22 22h30M340 132v26" /></g>
      <path d="M222 214h150v72H222z" fill="#2b1030" /></g>
    <path d="M236 110v-14h14M358 110v-14h-14M236 176v14h14M358 176v14h-14" fill="none" stroke="#e8432e" strokeWidth="5" strokeLinecap="round" />
    <circle cx="297" cy="250" r="21" fill="#fff" /><circle cx="297" cy="250" r="15" fill="#e8432e" />
  </g>
</svg>

function Goal() {
  const s = useStore(), now = s.today.day === today() ? s.today.points : 0
  return <div className="goal"><p>{now >= s.goal ? <b>E arrite qëllimin e sotëm!</b> : <>Sot: <b>{now}</b> nga {s.goal} pikë</>}</p><div className="bar" role="progressbar" aria-label="Qëllimi i ditës" aria-valuemin={0} aria-valuemax={s.goal} aria-valuenow={Math.min(now, s.goal)}><i style={{ width: `${Math.min(100, 100 * now / s.goal)}%` }} /></div></div>
}

/** A copy of everything as text, for another device or a new phone. */
function Copy() {
  const [code, setCode] = useState(''), [paste, setPaste] = useState(''), [say, setSay] = useState(''), found = paste.trim() ? fromCode(paste) : null
  const passed = found ? Object.values(found.lessons).filter(l => l.best / l.total >= 0.6).length : 0
  return <section><h2>Kopje e përparimit</h2><p>Kopjoje kodin dhe ruaje diku. Me të e vazhdon punën në një pajisje tjetër. Kodi përmban edhe shënimet, kartelat dhe esenë tënde, prandaj mos ia jep kujtdo. Materialet nga libri mbeten vetëm në këtë pajisje.</p>
    {code ? <><label htmlFor="copy">Kodi yt</label><textarea id="copy" readOnly rows={4} value={code} onFocus={e => e.target.select()} />
      <div className="row"><button className="main" onClick={async () => { try { await navigator.clipboard.writeText(code); setSay('U kopjua.') } catch { const t = document.getElementById('copy') as HTMLTextAreaElement; t.focus(); t.select(); setSay('Shfletuesi nuk e lejon kopjimin. Kodi u zgjodh: kopjoje vetë.') } }}>Kopjo kodin</button><button onClick={() => { setCode(''); setSay('') }}>Mbylle</button></div></>
      : <button onClick={() => { setCode(toCode(get())); setSay('') }}>Bëj një kopje</button>}
    <label htmlFor="paste" className="gap">Ke një kod? Ngjite këtu</label><textarea id="paste" rows={3} value={paste} onChange={e => { setPaste(e.target.value); setSay('') }} autoComplete="off" spellCheck={false} />
    {paste.trim() && !found && <p className="careful" role="alert">Ky kod nuk është i plotë. Kopjoje përsëri nga fillimi deri në fund.</p>}
    {found && <div className="careful" role="alertdialog" aria-label="Vendosja e kopjes"><p>Kopja ka {found.points} pikë dhe {passed === 1 ? '1 mësim të kaluar' : `${passed} mësime të kaluara`}. Ajo zëvendëson përparimin që ke në këtë pajisje.</p><div className="row"><button className="main" onClick={() => { replace({ ...found, books: get().books }); setPaste(''); setCode(''); setSay('Kopja u vendos.') }}>Po, vendose</button><button onClick={() => setPaste('')}>Jo</button></div></div>}
    <p role="status">{say}</p></section>
}

function Grade() {
  const g = useStore().grade
  return <div className="row" role="radiogroup" aria-label="Klasa">{GRADES.map(k => <button key={k} role="radio" aria-checked={g === k} className="pill" onClick={() => update(s => ({ ...s, grade: k }))}>Klasa {k}</button>)}</div>
}

/** What to do next: finish what was started, then something for the student's own grade. */
function nextLesson(s: ReturnType<typeof useStore>) {
  const open = (l: (typeof lessons)[number]) => !isPassed(s, l.id)
  return lessons.find(l => s.lessons[l.id] && open(l)) ?? (s.grade ? lessons.find(l => l.grade === s.grade && open(l)) : undefined) ?? lessons.find(open)
}

export function Home() {
  const s = useStore(), t = today(), streak = currentStreak(s, t), todo = nextLesson(s), run = s.running && examOf(s.running.id)
  const passed = lessons.filter(l => isPassed(s, l.id)).length, matura = (s.grade ?? 0) >= 10
  return <>
    <div className="hero"><div><Title>Mëso çdo lëndë, shqip.</Title><p>{lessons.length} mësime sipas programeve shqiptare, {isStatic ? 'provime prove, kuize dhe kartela.' : 'provime prove dhe shpjegime nga një foto.'}</p>
      <div className="row"><a className="main" href="#mesimet">Zgjidh një lëndë</a>{isStatic ? <a className="button" href="#kuizi-i-dites">Kuizi i ditës</a> : <a className="button" href="#foto"><Icon n="camera" />Fotografo ushtrimin</a>}</div></div><Book /></div>
    <div className="page home">
      {isStatic && <p className="careful wide">Ky është një version prove. Mësimet i ka shkruar inteligjenca artificiale dhe ende nuk i ka kontrolluar një mësues. Ndihmësi me foto nuk punon ende këtu.</p>}
      {!storageWorks && <p className="careful wide" role="alert">Kjo pajisje nuk po e ruan përparimin. Ndoshta je në dritare private.</p>}
      {s.grade === null && <section className="wide"><h2>Në cilën klasë je?</h2><p>Kështu mësimet dhe shpjegimet i përshtaten nivelit tënd.</p><Grade /></section>}
      <section><h2>{passed ? 'Vazhdo këtu' : 'Fillo këtu'}</h2>
        {run && <a className="lesson" href={'#provim-' + run.id}><span><b>Provimi i hapur: {examName(run)}</b><small>Ora vazhdon</small></span><small className="new">Vazhdo</small></a>}
        {todo ? <LessonRow l={todo} subject /> : <p>I kalove të {lessons.length} mësimet. Përsërit ato me më pak yje!</p>}
        <TodayRows />
        <a className="lesson" href="#libri"><span><b>Mëso nga libri yt</b><small>Dërgo një foto ose PDF: shpjegim, kuiz, provim</small></span><small className="new">{s.books.length ? 'Hape' : 'Provo'}</small></a>
        <a className="lesson" href="#kuizi-i-dites"><span><b>Kuizi i ditës</b><small>Pesë pyetje nga pesë lëndë</small></span><small className="new">{s.daily.day === t ? `${s.daily.right} nga ${s.daily.total}` : 'Luaje'}</small></a>
        <a className="lesson" href="#provimet"><span><b>{matura ? 'Provime prove për Maturën' : 'Provime prove, klasa 9 dhe Matura'}</b><small>Me peshat e programit zyrtar</small></span><small className="new">Provo</small></a></section>
      <section><h2>{streak ? `${days(streak)} radhazi` : 'Mëso pak çdo ditë'}</h2><Week /><Goal /><p>{s.points} pikë · {passed} nga {lessons.length} mësime të kaluara</p><a className="quiet" href="#perparimi">Shiko përparimin</a></section>
      <section className="wide"><h2>Mjetet për të përsëritur</h2><Tools only={6} /><a className="quiet" href="#perserit">Të gjitha mjetet dhe përmbledhjet</a></section>
      <section className="wide"><h2>Lëndët</h2><div className="tiles">{subjects.map(x => <Tile key={x.id} s={x} />)}</div></section>
    </div>
  </>
}

export function Progress() {
  const s = useStore(), t = today()
  const rows = subjects.map(x => {
    const ls = ofSubject(x.id), tried = ls.filter(l => s.lessons[l.id])
    const right = tried.reduce((a, l) => a + s.lessons[l.id].best, 0), of = tried.reduce((a, l) => a + s.lessons[l.id].total, 0)
    return { ...x, passed: ls.filter(l => isPassed(s, l.id)).length, of: ls.length, score: of ? right / of : null }
  }).sort((a, b) => Number(b.score !== null) - Number(a.score !== null))
  const weak = lessons.filter(l => { const r = s.lessons[l.id]; return r && stars(r.best, r.total) < 2 }), last = s.exams.filter(x => examOf(x.id))
  return <div className="page"><Title>Përparimi yt</Title>
    <div className="figures"><p><b>{currentStreak(s, t)}</b>ditë radhazi</p><p><b>{s.best}</b>seria më e gjatë</p><p><b>{s.points}</b>pikë</p></div>
    <Week />
    <Goal />
    {s.practice.total > 0 && <p>Ushtrime pa fund: {s.practice.right} nga {s.practice.total} të sakta.</p>}
    <section><h2>Lëndët</h2>{rows.map(r => <a className="topic" href={'#lenda-' + r.id} key={r.id}><span>{r.name}</span><div className="bar"><i style={{ width: `${100 * r.passed / r.of}%` }} /></div><small>{r.passed} nga {r.of}{r.score !== null && ` · ${Math.round(r.score * 100)}% saktë`}</small></a>)}</section>
    <section><h2>Provimet</h2>{last.length ? <><p><b>{examName(examOf(last[0].id)!)}: {Math.round(100 * last[0].right / last[0].total)}%</b>, më {new Date(last[0].at).toLocaleDateString('sq')}</p><Parts parts={last[0].parts} />
      {last.length > 1 && <ul className="plain">{last.slice(1, 8).map(x => <li key={x.at}>{examName(examOf(x.id)!)}: <b>{Math.round(100 * x.right / x.total)}%</b></li>)}</ul>}</> : <p>Bëj një <a href="#provimet">provim prove</a> dhe këtu do të shohësh rezultatin sipas temave.</p>}</section>
    <section><h2>Për t’u përsëritur</h2>{weak.length > 0 && <a className="main" href="#pikat-e-dobeta">Kuiz për pikat e dobëta</a>}{weak.length ? weak.map(l => <LessonRow key={l.id} l={l} subject />) : <p>{Object.keys(s.lessons).length ? 'Asgjë tani. Vazhdo kështu!' : 'Bëj një kuiz dhe këtu do të shohësh çfarë të përsërisësh.'}</p>}</section>
    <section><h2>Arritjet</h2><ul className="badges">{badges(s).map(b => <li key={b.name} className={b.have >= b.need ? 'on' : ''}><Icon n={b.have >= b.need ? 'check' : 'star'} /><span><b>{b.name}</b><small>{b.info}</small><small>{b.have >= b.need ? 'E arritur' : `${b.have} nga ${b.need}`}</small></span></li>)}</ul></section>
  </div>
}

export function Settings() {
  const s = useStore(), [sure, setSure] = useState(false), [taps, setTaps] = useState(0)
  return <div className="page narrow"><Title>Cilësimet</Title>
    <section><h2>Klasa</h2><Grade /></section>
    <section><h2>Qëllimi i ditës</h2><p>Një mësim i kaluar jep rreth 60 pikë.</p><div className="row" role="radiogroup" aria-label="Qëllimi i ditës">{GOALS.map(g => <button key={g} role="radio" aria-checked={s.goal === g} className="pill" onClick={() => update(o => ({ ...o, goal: g }))}>{g} pikë</button>)}</div></section>
    <section><h2>Madhësia e shkrimit</h2><div className="row" role="radiogroup" aria-label="Madhësia e shkrimit">{(['Normale', 'E madhe', 'Shumë e madhe'] as const).map((x, i) => <button key={x} role="radio" aria-checked={s.size === i} className="pill" onClick={() => update(o => ({ ...o, size: i as 0 | 1 | 2 }))}>{x}</button>)}</div></section>
    <section><h2>Të dhënat e tua</h2><p>Përparimi ruhet vetëm në këtë pajisje. Fotot dhe PDF-të nuk ruhen. Ushtrimet dhe faqet që dërgon lexohen nga ndihmësi me inteligjencë artificiale. <a href="#te-dhenat">Lexo për privatësinë</a>.</p>
      {!storageWorks && <p className="careful">Kjo pajisje nuk po e ruan përparimin. Ndoshta je në dritare private.</p>}
      {sure ? <div className="careful" role="alertdialog" aria-label="Fshirja e të dhënave"><p>Do të fshihen pikët, seria, mësimet, provimet, kartelat, plani, materialet nga libri, shënimet, eseja dhe shpjegimet. Nuk kthehen më.</p><div className="row"><button className="main" onClick={() => { wipe(); setSure(false) }}>Po, fshiji</button><button onClick={() => setSure(false)}>Jo, mbaji</button></div></div>
        : <button onClick={() => setSure(true)}>Fshi të gjitha të dhënat</button>}</section>
    <OnlineSettings />
    <Copy />
    <section><h2>Rreth aplikacionit</h2><p>Temat ndjekin programet zyrtare shqiptare. Mësimet dhe pyetjet janë shkruar me inteligjencë artificiale. Aplikacioni nuk është i QSHA-së, ASCAP-it apo Ministrisë.</p>
      <button className="quiet" onClick={() => { if (taps >= 4) location.hash = 'debug'; setTaps(taps + 1) }}>Versioni {VERSION}</button></section>
  </div>
}

const flags: [keyof Debug, string][] = [
  ['practice', 'Practice AI (saved answers, free)'], ['offline', 'Pretend: no internet'], ['down', 'Pretend: AI is down'],
  ['limit', 'Pretend: daily limit reached'], ['cut', 'Pretend: answer cut off halfway'], ['blurry', 'Pretend: blurry photo (with practice AI)'], ['slow', 'Pretend: slow connection (+6 s)'],
]
export function DebugScreen() {
  const d = useDebug(), s = useStore(), lines = useSyncExternalStore(onLog, logSnapshot)
  const [result, setResult] = useState<string[] | null>(null), [ai, setAi] = useState('not checked'), [copied, setCopied] = useState('')
  const time = (n: number) => new Date(n).toLocaleTimeString('en-GB')
  const report = () => JSON.stringify({ version: VERSION, browser: navigator.userAgent, screen: `${innerWidth}x${innerHeight}`, online: navigator.onLine, storageWorks, debug: getDebug(), lessons: s.lessons, points: s.points, streak: s.streak, lastDay: s.lastDay, ai: stats, log: lines }, null, 1)
  return <div className="page debug" lang="en"><Title>Debug screen</Title>
    <section><h2>Status</h2><table><tbody>
      <tr><th>Version</th><td>{VERSION}</td></tr><tr><th>Internet</th><td>{navigator.onLine ? 'online' : 'offline'}</td></tr><tr><th>Saving on this device</th><td>{storageWorks ? 'works' : 'blocked'}</td></tr>
      <tr><th>Live AI</th><td>{ai} <button className="quiet" onClick={async () => { setAi('checking…'); setAi((await liveAi()) ? 'connected' : 'not available on this page') }}>Check</button></td></tr>
      <tr><th>Open exam</th><td>{s.running ? `${s.running.id}, ends ${time(s.running.end)}` : 'none'} {s.running && <button className="quiet" onClick={() => update(x => x.running ? { ...x, running: { ...x.running, end: Date.now() + 3000 } } : x)}>End in 3 s</button>}</td></tr>
      <tr><th>App day</th><td>{today()}</td></tr><tr><th>Explanations left</th><td>{photosLeft(s, today())} of {limits.photos}</td></tr><tr><th>Wrong-answer reports</th><td>{s.reports.length}</td></tr></tbody></table></section>
    <section><h2>Test switches</h2>{flags.map(([k, t]) => <label className="check" key={k}><input id={'d-' + k} type="checkbox" checked={!!d[k]} onChange={e => setDebug({ [k]: e.target.checked })} />{t}</label>)}
      <div className="row"><button onClick={() => setDebug({ dayOffset: d.dayOffset + 1 })}>Skip to next day</button><button onClick={() => update(x => ({ ...x, usage: { day: '', photos: 0, followups: 0 } }))}>Reset daily limit</button><button onClick={resetDebug}>Turn everything off</button></div></section>
    <section><h2>Lesson check</h2><button onClick={() => setResult(verifyLessons(lessons))}>Check all lessons now</button>{result && <p role="status">{result.length ? result.join(' | ') : `All ${lessons.length} lessons and ${lessons.reduce((a, l) => a + l.quiz.length + l.hard.length, 0)} questions passed.`}</p>}</section>
    <section><h2>AI requests since opening</h2>{stats.length ? <div className="scroll"><table><thead><tr><th>Time</th><th>Job</th><th>Result</th><th>Took</th><th>Tokens, rough</th></tr></thead><tbody>{stats.map((x, i) => <tr key={i}><td>{time(x.at)}</td><td>{x.job}</td><td>{x.ok ? 'ok' : 'failed'}{x.example && ', example'}</td><td>{(x.ms / 1000).toFixed(1)} s</td><td>{x.example ? 0 : x.tokens}</td></tr>)}</tbody></table></div> : <p>None yet.</p>}</section>
    <section><h2>Log</h2><button onClick={async () => { try { await navigator.clipboard.writeText(report()); setCopied('Copied.') } catch { setCopied('Copying was blocked by the browser.') } }}>Copy report</button> <span role="status">{copied}</span>
      {lines.length ? <ul className="log">{lines.map((l, i) => <li key={i} className={l.kind}>{time(l.at)} {l.kind}: {l.text}</li>)}</ul> : <p>Nothing logged yet.</p>}</section>
  </div>
}
