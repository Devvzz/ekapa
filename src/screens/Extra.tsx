// Challenge a friend, a test on paper for teachers, the focus timer, and formulas with a calculator.
import { useEffect, useState } from 'react'
import { sheets } from '../content/formulas'
import { subjectOf, subjects } from '../content/subjects'
import { fold } from '../lib/answers'
import { tryEvaluate } from '../lib/calc'
import { resolve } from '../lib/exam'
import { log } from '../lib/log'
import { GRADES } from '../lib/progress'
import { newSeed } from '../lib/random'
import { site } from '../lib/server'
import { duelCode, duelKeys, newDuelSeed, paper, paperKeys, paperText, readDuel, ROUND, topicsFor, type Duel, type PaperWish } from '../lib/share'
import { get, memory, refresh, useStore } from '../lib/store'
import { Icon, Rich, Title } from '../ui/bits'
import { Run } from './Quiz'
import { Done, pay } from './Study'

const Pick = <T,>({ label, value, list, set }: { label: string; value: T; list: [T, string][]; set: (v: T) => void }) => <section><h2>{label}</h2><div className="row" role="radiogroup" aria-label={label}>{list.map(([v, name]) => <button key={name} role="radio" aria-checked={value === v} className="pill" onClick={() => set(v)}>{name}</button>)}</div></section>
const Back = () => <a className="quiet noprint" href="#perserit">Përsërit</a>
const gradeList: [number | null, string][] = [[null, 'Të gjitha klasat'], ...GRADES.map((g): [number, string] => [g, `Klasa ${g}`])]

/** Copies a text. When the browser does not allow it, the text is shown to be copied by hand. */
function CopyText({ text, label, main }: { text: string; label: string; main?: boolean }) {
  const [say, setSay] = useState('')
  useEffect(() => setSay(''), [text])
  return <><button type="button" className={main ? 'main' : ''} onClick={async () => { try { await navigator.clipboard.writeText(text); setSay('ok') } catch { setSay('no') } }}>{label}</button>
    {say === 'ok' && <span role="status">U kopjua.</span>}
    {say === 'no' && <textarea aria-label="Kopjoje vetë" readOnly rows={5} value={text} onFocus={e => e.target.select()} autoFocus />}</>
}

// ---- challenge a friend ----

export function Challenge({ code = '' }: { code?: string }) {
  const [typed, setTyped] = useState(code), [d, setD] = useState<Duel | null>(null), [mine, setMine] = useState<number[] | null>(null), [subject, setSubject] = useState(''), [grade, setGrade] = useState(get().grade)
  const found = typed.trim() ? readDuel(typed) : null, items = d ? duelKeys(d).map(k => resolve(k)!) : []
  const start = (x: Duel) => { setD(x); setMine(null); window.scrollTo(0, 0) }
  if (d && mine) {
    const right = items.length - mine.length, next = duelCode({ ...d, score: right }), other = d.score
    const invite = `Bëra ${right} nga ${items.length} te Ekapa${d.subject ? ` (${subjectOf(d.subject)!.name})` : ''}. A më kalon dot?\n${site ? `${site}/#sfida-${next}` : `Kodi: ${next}`}`
    return <div className="page narrow"><Title>Sfida</Title>
      {other !== null && <section className="rule"><h2>{right > other ? 'Fitove!' : right === other ? 'Barazim!' : 'Këtë herë fitoi shoku.'}</h2><p>Ti {right}, shoku {other}.</p></section>}
      <section className="panel"><h2>{other === null ? 'Dërgoja një shoku' : 'Ktheja sfidën'}</h2><p>Me këtë kod shoku merr të njëjtat pyetje dhe sheh sa bëre ti.</p><p className="score code">{next}</p>
        <div className="row"><CopyText main text={invite} label="Kopjo ftesën" />{'share' in navigator && <button onClick={() => { navigator.share({ text: invite }).catch(() => { /* closed again */ }) }}>Dërgoje</button>}</div></section>
      <Done items={items} wrong={mine} again={() => { setD(null); setMine(null); setTyped('') }} /></div>
  }
  if (d) return <div className="page narrow"><button className="quiet" onClick={() => setD(null)}>Ndërpreje</button><Title>Sfida</Title>
    {d.score !== null && <p>Shoku bëri {d.score} nga {items.length}.</p>}
    <Run questions={items.map(x => x.q)} keys={duelKeys(d)} onEnd={w => { pay(items.length - w.length); log('step', `challenge: ${items.length - w.length}/${items.length}`); setMine(w) }} /></div>
  const mk: Duel = { subject, grade, seed: newDuelSeed(), score: null }, enough = duelKeys({ ...mk, seed: 1 }).length === ROUND
  return <div className="page narrow"><Back /><Title>Sfido një shok</Title><p>Bëj {ROUND} pyetje, dërgoji kodin një shoku dhe shihni kush di më shumë. Nuk duhet llogari.</p>
    <section className="panel"><label htmlFor="duel">Ke një kod? Shkruaje këtu</label><input id="duel" value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} placeholder="XXXX-XXXX-XXX" />
      {found ? <><p className="gap"><b>{found.subject ? subjectOf(found.subject)!.name : 'Të gjitha lëndët'}</b>{found.grade && `, deri në klasën ${found.grade}`}{found.score !== null && `. Shoku bëri ${found.score} nga ${ROUND}`}.</p><button className="main" onClick={() => start(found)}>Prano sfidën</button></>
        : typed.replace(/[^A-Za-z0-9]/g, '').length >= 11 && <p className="careful gap" role="alert">Ky kod nuk punon. Kontrollo shkronjat. Nëse janë të sakta, shoku yt ka një version tjetër të aplikacionit.</p>}</section>
    <h2 className="gap">Ose nis një sfidë të re</h2>
    <Pick label="Lënda" value={subject} list={[['', 'Të gjitha'], ...subjects.map((x): [string, string] => [x.id, x.name])]} set={setSubject} />
    <Pick label="Deri në klasën" value={grade} list={gradeList} set={setGrade} />
    <button className="main big" disabled={!enough} onClick={() => start(mk)}>Fillo sfidën</button>
    {!enough && <p className="note" role="status">Për këtë lëndë dhe klasë nuk ka mjaft pyetje. Zgjidh një klasë më të lartë.</p>}
  </div>
}

// ---- a test on paper ----

export function ClassTest() {
  const [w, setW] = useState<PaperWish>({ subject: 'matematike', grade: get().grade ?? 9, topics: [], level: 'easy', count: 15 }), [groups, setGroups] = useState(2), [seed, setSeed] = useState(0), [note, setNote] = useState('')
  const set = (p: Partial<PaperWish>) => setW({ ...w, ...p }), topics = topicsFor(w.subject, w.grade), name = subjectOf(w.subject)!.name
  const keys = seed ? paperKeys(w, seed) : [], have = seed ? keys.length : paperKeys(w, 1).length
  const title = (g: number) => `Test: ${name}${w.grade ? `, klasa ${w.grade}` : ''}${groups > 1 ? `. Grupi ${'ABCD'[g]}` : ''}`
  if (seed) {
    const sheetsOf = Array.from({ length: groups }, (_, g) => paper(keys, seed, g))
    return <div className="page narrow"><div className="noprint"><button className="quiet" onClick={() => setSeed(0)}>Ndrysho zgjedhjet</button><Title>Testi yt</Title>
      <p>{keys.length} pyetje{groups > 1 && `, ${groups} grupe me radhë tjetër`}. Çelësi del në faqen e fundit. Lexoji pyetjet para se t’ia japësh klasës.</p>
      <div className="row"><button className="main" onClick={() => { setNote(''); try { window.print(); setNote('Nëse nuk u hap printimi, kopjoje testin si tekst.') } catch { setNote('Printimi nuk lejohet këtu. Kopjoje testin si tekst.') } }}>Printo</button>
        <CopyText text={sheetsOf.map((x, g) => paperText(title(g), x, true)).join('\n\n\n')} label="Kopjo si tekst" /><button onClick={() => { setSeed(newSeed() + 1); setNote('') }}>Pyetje të tjera</button></div>{note && <p className="note" role="status">{note}</p>}</div>
      {sheetsOf.map((items, g) => <section className="sheet" key={g} aria-label={title(g)}><h2>{title(g)}</h2><p className="who"><span>Emri:</span><span>Klasa:</span><span>Data:</span><span>Pikët: &nbsp;&nbsp;&nbsp;&nbsp; / {items.length}</span></p>
        <ol>{items.map((x, i) => <li key={i}><p><Rich t={x.q.q} /></p>
          {x.options ? <ol className="abc">{x.options.map((o, k) => <li key={k}><Rich t={o} /></li>)}</ol>
            : x.left ? <div className="twocol"><ol>{x.left.map((l, k) => <li key={k}><Rich t={l} /></li>)}</ol><ol className="abc">{x.right!.map((l, k) => <li key={k}><Rich t={l} /></li>)}</ol></div>
              : <p className="fill">Përgjigjja:</p>}</li>)}</ol></section>)}
      <section className="sheet"><h2>Çelësi për mësuesin</h2>{sheetsOf.map((items, g) => <div key={g}>{groups > 1 && <h3>Grupi {'ABCD'[g]}</h3>}<ol className="key">{items.map((x, i) => <li key={i}><Rich t={x.key} /></li>)}</ol></div>)}</section>
    </div>
  }
  return <div className="page narrow"><Back /><Title>Test për klasën</Title><p>Për mësues: bëj një test me grupe A dhe B dhe me çelës, gati për printim.</p>
    <Pick label="Lënda" value={w.subject} list={subjects.map((x): [string, string] => [x.id, x.name])} set={subject => set({ subject, topics: [] })} />
    <Pick label="Deri në klasën" value={w.grade} list={gradeList} set={grade => set({ grade, topics: [] })} />
    <section><h2>Temat</h2><div className="row" role="group" aria-label="Temat"><button className="pill" aria-pressed={!w.topics.length} onClick={() => set({ topics: [] })}>Të gjitha</button>{topics.map(t => <button className="pill" key={t} aria-pressed={w.topics.includes(t)} onClick={() => set({ topics: w.topics.includes(t) ? w.topics.filter(y => y !== t) : [...w.topics, t] })}>{t}</button>)}</div></section>
    <Pick<PaperWish['level']> label="Niveli" value={w.level} list={[['easy', 'Bazë'], ['hard', 'I lartë'], ['both', 'Të përziera']]} set={level => set({ level })} />
    <Pick label="Sa pyetje" value={w.count} list={[[10, '10'], [15, '15'], [20, '20'], [25, '25']]} set={count => set({ count })} />
    <Pick label="Sa grupe" value={groups} list={[[1, 'Një'], [2, 'A dhe B'], [4, 'A, B, C, D']]} set={setGroups} />
    <button className="main big" disabled={have < 5} onClick={() => { setSeed(newSeed() + 1); window.scrollTo(0, 0) }}>{have < 5 ? 'Bëj testin' : `Bëj testin (${have} pyetje)`}</button>
    {have < 5 && <p className="note" role="status">Me këto zgjedhje ka vetëm {have} pyetje. Shto tema ose zgjidh një klasë më të lartë.</p>}
  </div>
}

// ---- focus timer ----

let sound: AudioContext | null = null
function beep() {
  try {
    if (!sound) return
    for (const k of [0, 0.35]) { const o = sound.createOscillator(), g = sound.createGain(); o.frequency.value = 660; g.gain.value = 0.15; o.connect(g).connect(sound.destination); o.start(sound.currentTime + k); o.stop(sound.currentTime + k + 0.2) }
  } catch { /* no sound on this device */ }
}
const clock = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
/** Runs on every page, so the pause is announced wherever the student is. */
export function FocusChip() {
  useStore()
  const f = memory.focus, [, tick] = useState(0)
  useEffect(() => {
    if (!f || f.over) return
    const t = setInterval(() => {
      if (Date.now() < f.end) return tick(n => n + 1)
      memory.focus = { ...f, over: true, rounds: f.rounds + (f.rest ? 0 : 1) }; beep(); refresh()
    }, 500)
    return () => clearInterval(t)
  }, [f])
  return f ? <a className={'chip' + (f.over ? ' over' : '')} href="#perqendrim" aria-label={f.over ? 'Koha mbaroi' : 'Koha e përqendrimit'}>{f.over ? 'Mbaroi!' : clock(f.end - Date.now())}</a> : null
}
export function Focus() {
  useStore()
  const f = memory.focus, [min, setMin] = useState(f?.work ?? 25), [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 500); return () => clearInterval(t) }, [])
  const go = (rest: boolean) => {
    try { sound ??= new AudioContext(); void sound.resume() } catch { /* no sound on this device */ }
    const rounds = memory.focus?.rounds ?? 0, pause = rounds && rounds % 4 === 0 ? 15 : 5
    memory.focus = { end: Date.now() + (rest ? pause : min) * 60_000, rest, over: false, work: min, rounds }; refresh()
  }
  const stop = () => { memory.focus = null; refresh() }
  return <div className="page narrow"><Back /><Title>Koha e përqendrimit</Title><p>Mëso një copë herë pa telefon, pastaj bëj një pushim të shkurtër. Pas katër herësh pushimi është 15 minuta.</p>
    {f && !f.over ? <section className="panel"><h2>{f.rest ? 'Pushim' : 'Mëso tani'}</h2><p className="score" role="timer">{clock(f.end - Date.now())}</p><p>Mund të hapësh një mësim: koha vazhdon dhe duket lart. Mbaje aplikacionin hapur, që të dëgjosh sinjalin.</p><div className="row"><a className="main" href="#mesimet">Hap mësimet</a><button onClick={stop}>Ndalo</button></div></section>
      : <>{f && <section className="panel"><h2>{f.rest ? 'Pushimi mbaroi' : 'Punë e mirë!'}</h2><p>{f.rounds} {f.rounds === 1 ? 'herë' : 'herë radhazi'} me përqendrim.</p>{!f.rest && <button className="main" onClick={() => go(true)}>Bëj pushim</button>}</section>}
        <Pick label="Sa minuta" value={min} list={[[15, '15'], [25, '25'], [45, '45']]} set={setMin} /><button className={f && !f.rest ? 'big' : 'main big'} onClick={() => go(false)}>Fillo</button></>}
  </div>
}

// ---- formulas and calculator ----

const show = (n: number) => { const r = Number(n.toPrecision(12)); return (Math.abs(r) >= 1e15 || (r && Math.abs(r) < 1e-9) ? r.toExponential(6) : String(Number(r.toFixed(10)))).replace('.', ',').replace('-', '−') }
export function Calculator() {
  const [v, setV] = useState(''), [old, setOld] = useState<[string, string][]>([]), open = (v.match(/\(/g)?.length ?? 0) - (v.match(/\)/g)?.length ?? 0)
  const n = v.trim() ? tryEvaluate(v + ')'.repeat(Math.max(0, open))) : null, [bad, setBad] = useState(false)
  const add = (k: string) => { setV(x => (x + k).slice(0, 120)); setBad(false) }
  const done = () => { if (n === null) return setBad(!!v.trim()); setOld(o => [[v, show(n)] as [string, string], ...o].slice(0, 5)); setV(show(n)) }
  return <section className="calc" aria-label="Makina llogaritëse"><form onSubmit={e => { e.preventDefault(); done() }}><label htmlFor="calc">Llogarit</label><input id="calc" value={v} inputMode="text" autoComplete="off" spellCheck={false} maxLength={120} onChange={e => { setV(e.target.value); setBad(false) }} placeholder="p.sh. √(3² + 4²)" />
    <p className="result" role="status">{bad ? 'Kjo nuk llogaritet. Kontrollo shenjat dhe kllapat.' : n === null ? '\u00a0' : '= ' + show(n)}</p>
    <div className="pad">{['7', '8', '9', '÷', '(', '4', '5', '6', '×', ')', '1', '2', '3', '−', '√(', '0', ',', '²', '+', '^'].map(k => <button type="button" key={k} aria-label={({ '÷': 'pjesëto', '×': 'shumëzo', '−': 'minus', '+': 'plus', '√(': 'rrënja katrore', '²': 'në katror', '^': 'në fuqi', ',': 'presje', '(': 'hap kllapën', ')': 'mbyll kllapën' } as Record<string, string>)[k] ?? k} onClick={() => add(k)}>{k}</button>)}
      <button type="button" onClick={() => { setV(x => x.slice(0, -1)); setBad(false) }} aria-label="Fshi një shenjë">⌫</button><button type="button" onClick={() => { setV(''); setBad(false) }}>C</button><button type="button" onClick={() => add('%')}>%</button><button className="main equal" aria-label="baras">=</button></div></form>
    {old.length > 0 && <ul className="plain">{old.map(([a, b], i) => <li key={i}>{a} = <b>{b}</b></li>)}</ul>}</section>
}
export function Formulas() {
  const [q, setQ] = useState(''), [subject, setSubject] = useState(''), words = fold(q).split(' ').filter(Boolean)
  const list = sheets.filter(s => !subject || s.subject === subject).map(s => ({ ...s, list: s.list.filter(f => { const t = fold(`${f.name} ${s.topic} ${f.where}`); return words.every(w => t.includes(w)) }) })).filter(s => s.list.length)
  return <div className="page narrow"><Back /><Title>Formula dhe llogaritje</Title>
    <Calculator />
    <section><h2>Formulat</h2><label htmlFor="formula">Kërko një formulë</label><input id="formula" type="search" value={q} onChange={e => setQ(e.target.value)} autoComplete="off" placeholder="p.sh. trapezi, energjia" />
      <div className="row" role="radiogroup" aria-label="Lënda">{['', ...new Set(sheets.map(s => s.subject))].map(s => <button key={s} className="pill" role="radio" aria-checked={subject === s} onClick={() => setSubject(s)}>{s ? subjectOf(s)!.name : 'Të gjitha'}</button>)}</div></section>
    {list.map(s => <section key={s.subject + s.topic}><h2>{s.topic}</h2><ul className="formulas">{s.list.map(f => <li key={f.name}><h3>{f.name}</h3><p className="formula"><Rich t={f.f} /></p><p><Rich t={f.where} /></p>{f.example && <p className="note"><Rich t={f.example} /></p>}</li>)}</ul></section>)}
    {!list.length && <p role="status">Nuk gjetëm asnjë formulë me këto fjalë.</p>}
    <p className="note"><Icon n="list" />Në provim lejohen vetëm mjetet që thotë udhëzimi zyrtar. Mësoji formulat përmendsh.</p></div>
}
