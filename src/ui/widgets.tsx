import { useState } from 'react'
import type { WidgetName } from '../content/types'
import { gcd } from '../lib/calc'
import { Rich, Stepper } from './bits'

const n = (x: number) => String(x).replace('-', '−').replace('.', ',')
const range = (k: number) => Array.from({ length: k }, (_, i) => i)

function Line() {
  const [a, setA] = useState(-4), [b, setB] = useState(7)
  const x = (v: number) => 20 + (v + 12) * 15, end = a + b
  return <>
    <svg viewBox="0 0 400 110" role="img" aria-label={`Nga ${n(a)} arrijmë te ${n(end)}`}>
      <path className="ax" d="M8 75H392" />
      {range(25).map(i => i - 12).map(v => <g key={v}>
        <path className="ax" d={`M${x(v)} ${v % 5 ? 71 : 67}V${v % 5 ? 79 : 83}`} />
        {v % 4 === 0 && <text x={x(v)} y="103" className={v === 0 ? 'strong' : ''}>{n(v)}</text>}
      </g>)}
      {b !== 0 && <path className="jump" d={`M${x(a)} 68Q${(x(a) + x(end)) / 2} ${60 - Math.abs(b) * 7} ${x(end)} 66`} />}
      <circle className="c2" cx={x(a)} cy="75" r="6" /><circle className="c1" cx={x(end)} cy="75" r="8" />
    </svg>
    <p className="result">{n(a)} {b < 0 ? '−' : '+'} {Math.abs(b)} = <b>{n(end)}</b></p>
    <div className="steppers"><Stepper label="Pikënisja" value={a} min={-5} max={5} set={setA} /><Stepper label="Hapat" value={b} min={-7} max={7} set={setB} /></div>
  </>
}

// Each row: the pieces of the expression, and which piece is the operation to do first.
const orders: { p: string[]; go: number; why: string }[][] = [
  [{ p: ['20', '−', '(', '2', '+', '4', ')', '×', '3'], go: 4, why: 'Kllapat bëhen të parat.' },
    { p: ['20', '−', '6', '×', '3'], go: 3, why: 'Shumëzimi bëhet para zbritjes.' }, { p: ['20', '−', '18'], go: 1, why: 'Mbeti vetëm zbritja.' }, { p: ['2'], go: -1, why: '' }],
  [{ p: ['12', ':', '3', '×', '2', '+', '1'], go: 1, why: 'Shumëzimi dhe pjesëtimi bëhen nga e majta në të djathtë.' },
    { p: ['4', '×', '2', '+', '1'], go: 1, why: 'Shumëzimi bëhet para mbledhjes.' }, { p: ['8', '+', '1'], go: 1, why: 'Mbeti vetëm mbledhja.' }, { p: ['9'], go: -1, why: '' }],
  [{ p: ['5', '×', '(', '9', '−', '7', ')', '−', '4'], go: 4, why: 'Kllapat bëhen të parat.' },
    { p: ['5', '×', '2', '−', '4'], go: 1, why: 'Shumëzimi bëhet para zbritjes.' }, { p: ['10', '−', '4'], go: 1, why: 'Mbeti vetëm zbritja.' }, { p: ['6'], go: -1, why: '' }],
]
function Order() {
  const [e, setE] = useState(0), [i, setI] = useState(0), [msg, setMsg] = useState('')
  const now = orders[e][i], done = now.go < 0
  const tap = (k: number) => {
    if (k === now.go) { setMsg('Saktë. ' + now.why); setI(i + 1) } else setMsg('Jo ende. ' + now.why)
  }
  return <>
    <div className="expr">{now.p.map((x, k) => '+−×:'.includes(x)
      ? <button type="button" key={k} onClick={() => tap(k)} aria-label={`Bëj veprimin ${now.p[k - 1]} ${x} ${now.p[k + 1]}`}>{x}</button> : <span key={k}>{x}</span>)}</div>
    <p className="result" aria-live="polite">{done ? 'Përfundove! Rezultati është ' + now.p[0] + '.' : msg || 'Cili veprim bëhet i pari?'}</p>
    <button type="button" className="quiet" onClick={() => { setE((e + 1) % orders.length); setI(0); setMsg('') }}>Shprehje tjetër</button>
  </>
}

const Bar = ({ a, b, y, c, split = b }: { a: number; b: number; y: number; c: string; split?: number }) => <g>
  <rect className="paper" x="10" y={y} width="380" height="40" />
  <rect className={c} x="10" y={y} width={380 * a / b} height="40" />
  {range(split + 1).map(i => <path className="cut" key={i} d={`M${10 + 380 * i / split} ${y}v40`} />)}
</g>

function Fraction() {
  const [a, setA] = useState(3), [b, setB] = useState(4)
  const g = gcd(a, b) || 1
  return <>
    <svg viewBox="0 0 400 60" role="img" aria-label={`${a} pjesë nga ${b}`}><Bar a={a} b={b} y={10} c="c1" /></svg>
    <p className="result"><Rich t={`{${a}/${b}}`} />{g > 1 && a > 0 && <> = {b / g === 1 ? <b>{a / g}</b> : <Rich t={`{${a / g}/${b / g}}`} />} <small>(pjesëtuam me {g})</small></>}</p>
    <div className="steppers"><Stepper label="Numëruesi" value={a} min={0} max={b} set={setA} /><Stepper label="Emëruesi" value={b} min={1} max={12} set={v => { setB(v); setA(Math.min(a, v)) }} /></div>
  </>
}

function FractionAdd() {
  const [b, setB] = useState(2), [d, setD] = useState(3)
  const m = b * d / gcd(b, d), x = m / b, y = m / d, s = x + y, g = gcd(s, m)
  return <>
    <svg viewBox="0 0 400 160" role="img" aria-label={`Një mbi ${b} plus një mbi ${d} bën ${s} mbi ${m}`}>
      <Bar a={1} b={b} y={5} c="c1" split={m} /><Bar a={1} b={d} y={55} c="c2" split={m} />
      <Bar a={s} b={m} y={110} c="c2" /><rect className="c1" x="10" y="110" width={380 * x / m} height="40" />
      {range(m + 1).map(i => <path className="cut" key={i} d={`M${10 + 380 * i / m} 110v40`} />)}
    </svg>
    <p className="result"><Rich t={`{1/${b}} + {1/${d}} = {${x}/${m}} + {${y}/${m}} = {${s}/${m}}`} />{g > 1 && <> = {m / g === 1 ? 1 : <Rich t={`{${s / g}/${m / g}}`} />}</>}</p>
    <div className="steppers"><Stepper label="Emëruesi i parë" value={b} min={2} max={6} set={setB} /><Stepper label="Emëruesi i dytë" value={d} min={2} max={6} set={setD} /></div>
  </>
}

function FractionTimes() {
  const [a, setA] = useState(1), [c, setC] = useState(2), b = 3, d = 5, w = 200 / d, h = 200 / b
  return <>
    <svg viewBox="-5 -5 210 210" className="small" role="img" aria-label={`${a * c} nga ${b * d} kuti`}>
      <rect className="paper" width="200" height="200" />
      <rect className="c1 half" width="200" height={h * a} /><rect className="c2 half" width={w * c} height="200" />
      <rect className="c3" width={w * c} height={h * a} />
      {range(d + 1).map(i => <path className="cut" key={i} d={`M${w * i} 0v200`} />)}{range(b + 1).map(i => <path className="cut" key={i} d={`M0 ${h * i}h200`} />)}
    </svg>
    <p className="result"><Rich t={`{${a}/${b}} × {${c}/${d}} = {${a * c}/${b * d}}`} /></p>
    <div className="steppers"><Stepper label="Rreshtat nga 3" value={a} min={1} max={b} set={setA} /><Stepper label="Shtyllat nga 5" value={c} min={1} max={d} set={setC} /></div>
  </>
}

function Percent() {
  const [p, setP] = useState(25), g = gcd(p, 100) || 1
  return <>
    <svg viewBox="0 0 200 200" className="small" role="img" aria-label={`${p} nga 100 katrorë`}>
      {range(100).map(i => <rect key={i} className={i < p ? 'c1' : 'paper'} x={(i % 10) * 20 + 1} y={Math.floor(i / 10) * 20 + 1} width="18" height="18" />)}
    </svg>
    <p className="result"><b>{p}%</b> = {n(p / 100)}{p > 0 && p < 100 && <> = <Rich t={`{${p / g}/${100 / g}}`} /></>}</p>
    <label className="slide">Përqindja<input id="w-percent" type="range" min="0" max="100" value={p} onChange={e => setP(Number(e.target.value))} /></label>
    <p className="note">{p}% e 40 € janë {n(Math.round(40 * p) / 100)} €.</p>
  </>
}

function Ratio() {
  const [s, setS] = useState(1), [u, setU] = useState(4), g = gcd(s, u), k = s / (s + u)
  const cup = (i: number, c: string) => <path key={c + i} className={c} d={`M${12 + i * 31} 12h25l-4 36h-17z`} />
  return <>
    <svg viewBox="0 0 400 180" role="img" aria-label={`${s} gota shurup dhe ${u} gota ujë`}>
      {range(s).map(i => cup(i, 'c1'))}<g transform="translate(0 58)">{range(u).map(i => cup(i, 'c2'))}</g>
      <path className="paper line" d="M130 122h140v50h-140z" /><path className="c2" d="M133 132h134v37h-134z" /><path className="c1" style={{ opacity: Math.min(1, k * 2.2) }} d="M133 132h134v37h-134z" />
    </svg>
    <p className="result">{s} : {u}{g > 1 && <> = {s / g} : {u / g}</>} {s * 4 === u ? <b>Shija është e njëjtë si te 1 : 4.</b> : s * 4 > u ? 'Më e ëmbël se 1 : 4.' : 'Më e holluar se 1 : 4.'}</p>
    <div className="steppers"><Stepper label="Gota shurup" value={s} min={1} max={3} set={setS} /><Stepper label="Gota ujë" value={u} min={1} max={12} set={setU} /></div>
  </>
}

const starts = [[2, 3, 11], [3, 2, 14], [4, 5, 13]]
function Balance() {
  const [e, setE] = useState(0), [[a, b, c], set] = useState(starts[0])
  const done = a === 1 && b === 0
  const box = (x: number, y: number, t: string, cls: string, k: string) => <g key={k}><rect className={cls} x={x} y={y} width="22" height="22" rx="3" />{t && <text x={x + 11} y={y + 16} className="on">{t}</text>}</g>
  const pile = (list: [string, string][], x0: number) => list.map(([t, cls], i) => box(x0 + (i % 5) * 25, 112 - Math.floor(i / 5) * 25, t, cls, x0 + '-' + i))
  const one: [string, string] = ['', 'c2']
  return <>
    <svg viewBox="0 0 400 190" role="img" aria-label={`Majtas ${a}x + ${b}, djathtas ${c}`}>
      <path className="ax thick" d="M20 137H175M225 137H380M97 137v18M303 137v18M97 155H303M200 155v24M160 180H240" />
      {pile([...range(a).map((): [string, string] => ['x', 'c1']), ...range(b).map(() => one)], 36)}{pile(range(c).map(() => one), 242)}
    </svg>
    <p className="result" aria-live="polite">{a === 1 ? '' : a}x{b ? ` + ${b}` : ''} = {c}{done && <b> Zgjidhja është x = {c}.</b>}</p>
    <div className="row">
      <button type="button" disabled={b === 0} onClick={() => set([a, b - 1, c - 1])}>Hiq 1 nga të dyja anët</button>
      <button type="button" disabled={b !== 0 || a === 1} onClick={() => set([1, 0, c / a])}>Pjesëto të dyja anët me {starts[e][0]}</button>
      <button type="button" className="quiet" onClick={() => { const k = done ? (e + 1) % starts.length : e; setE(k); set(starts[k]) }}>{done ? 'Ekuacion tjetër' : 'Nga fillimi'}</button>
    </div>
  </>
}

function Area() {
  const [a, setA] = useState(6), [b, setB] = useState(4), u = 22
  return <>
    <svg viewBox="0 0 270 215" className="mid" role="img" aria-label={`Drejtkëndësh ${a} me ${b}`}>
      <g transform="translate(30 25)">{range(a * b).map(i => <rect key={i} className="c2 cell" x={(i % a) * u} y={Math.floor(i / a) * u} width={u} height={u} />)}
        <rect className="edge" width={a * u} height={b * u} /><text x={a * u / 2} y="-8">{a} cm</text><text x="-15" y={b * u / 2 + 4}>{b}</text></g>
    </svg>
    <p className="result">Perimetri: 2 × ({a} + {b}) = <b>{2 * (a + b)} cm</b><br />Syprina: {a} × {b} = <b>{a * b} cm²</b></p>
    <div className="steppers"><Stepper label="Gjatësia" value={a} min={1} max={10} set={setA} /><Stepper label="Gjerësia" value={b} min={1} max={8} set={setB} /></div>
  </>
}

function Pythagoras() {
  const [a, setA] = useState(3), [b, setB] = useState(4), u = 170 / (a + b), A = a * u, B = b * u, c = Math.sqrt(a * a + b * b)
  // Right angle at (0,0); b runs right, a runs up; the big square sits on the slanted side.
  return <>
    <svg viewBox="0 0 380 380" className="mid" role="img" aria-label={`Trekëndësh me katete ${a} dhe ${b}`}>
      <g transform={`translate(${20 + A} ${355 - B})`}>
        <rect className="c1" x={-A} y={-A} width={A} height={A} /><rect className="c2" width={B} height={B} />
        <path className="c3" d={`M0 ${-A}L${A} ${-A - B}L${A + B} ${-B}L${B} 0z`} /><path className="tri" d={`M0 0V${-A}L${B} 0z`} />
        <text className="on" x={-A / 2} y={-A / 2 + 5}>{a * a}</text><text className="on" x={B / 2} y={B / 2 + 5}>{b * b}</text><text className="on" x={(A + B) / 2} y={-(A + B) / 2 + 5}>{a * a + b * b}</text>
      </g>
    </svg>
    <p className="result">{a}² + {b}² = {a * a} + {b * b} = {a * a + b * b}<br />Hipotenuza {Number.isInteger(c) ? '=' : '≈'} <b>{n(Math.round(c * 100) / 100)}</b></p>
    <div className="steppers"><Stepper label="Kateti a" value={a} min={1} max={9} set={setA} /><Stepper label="Kateti b" value={b} min={1} max={9} set={setB} /></div>
  </>
}

const all: Record<WidgetName, () => React.JSX.Element> = {
  line: Line, order: Order, fraction: Fraction, fractionAdd: FractionAdd, fractionTimes: FractionTimes,
  percent: Percent, ratio: Ratio, balance: Balance, area: Area, pythagoras: Pythagoras,
}
export function Widget({ name }: { name: WidgetName }) { const W = all[name]; return <div className="widget"><W /></div> }
