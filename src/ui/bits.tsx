import { Fragment, useEffect, useRef, type ReactNode } from 'react'

/** Keeps a short calculation such as "2x + 3 = 11" on one line; long ones may still wrap. */
export const keepTogether = (t: string) =>
  t.replace(/[\w²³⁰-⁹₀-₉(),.√−%]+(?: [=≈+−×:] [\w²³⁰-⁹₀-₉(),.√−%?]+)+/g, m => (m.length <= 18 ? m.replaceAll(' ', '\u00a0') : m))

/** Shows {3/4} as a stacked fraction and **word** as bold. Everything else stays plain text. */
export function Rich({ t }: { t: string }) {
  return <>{keepTogether(t).split(/(\{[^{}/]+\/[^{}/]+\}|\*\*[^*]+\*\*)/g).map((p, i) => {
    const f = /^\{([^{}/]+)\/([^{}/]+)\}$/.exec(p)
    if (f) return <span className="frac" key={i} role="img" aria-label={`${f[1].trim()} mbi ${f[2].trim()}`}><span>{f[1].trim()}</span><span>{f[2].trim()}</span></span>
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <b key={i}>{p.slice(2, -2)}</b>
    return <Fragment key={i}>{p}</Fragment>
  })}</>
}
export const Lines = ({ t }: { t: string }) => <>{t.split(/\n+/).filter(x => x.trim()).map((x, i) => <p key={i}><Rich t={x} /></p>)}</>

export const Stars = ({ n }: { n: number }) => (
  <span className="stars" role="img" aria-label={`${n} nga 3 yje`}>
    {[1, 2, 3].map(i => <svg key={i} viewBox="0 0 24 24" className={i <= n ? 'on' : ''} aria-hidden="true"><path d="M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.6 6 20.9l1.3-6.7-5-4.7 6.8-.8z" /></svg>)}
  </span>
)

const paths = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  book: 'M4 5c3-1.4 5.5-1 8 1 2.5-2 5-2.4 8-1v14c-3-1.4-5.5-1-8 1-2.5-2-5-2.4-8-1zM12 6v14',
  camera: 'M4 8h4l1.5-3h5L16 8h4v11H4zM12 16.500a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.600z',
  chart: 'M5 20v-7M12 20V5M19 20v-10',
  pen: 'M5 19l1-4L16.500 4.500l3 3L9 18zM14 7l3 3',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',
  repeat: 'M4 11a8 8 0 0 1 14-4l2 2M20 4v5h-5M20 13a8 8 0 0 1-14 4l-2-2M4 20v-5h5',
  cards: 'M9 4h11v12H9zM5 8v12h11',
  bolt: 'M13 3L5 14h6l-1 7 9-11h-6z',
  pairs: 'M4 4h7v7H4zM13 13h7v7h-7zM15 5h4v4M5 15v4h4',
  star: 'M12 4l2.500 5 5.500.8-4 3.900 1 5.500-5-2.700-5 2.700 1-5.500-4-3.900 5.500-.8z',
  calendar: 'M5 6h14v14H5zM5 10h14M9 3v5M15 3v5',
  note: 'M6 3h9l4 4v14H6zM9 12h7M9 16h5',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1',
  clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2',
  check: 'M5 12.500l4.5 4.500L19 7.5',
  cross: 'M6 6l12 12M18 6L6 18',
  back: 'M14 5l-7 7 7 7',
  map: 'M9 9h6v6H9zM9 9L5 5M15 9l4-4M9 15l-4 4M15 15l4 4',
  talk: 'M4 5h16v11h-8l-4 4v-4H4zM8 9h8M8 12h5',
  person: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-4 3.500-6 8-6s8 2 8 6',
}
export const Icon = ({ n }: { n: keyof typeof paths }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[n]} /></svg>
)

export function Title({ children }: { children: ReactNode }) {
  const r = useRef<HTMLHeadingElement>(null)
  // Helps screen readers after a tap; never takes focus while the page is only loading.
  useEffect(() => { if (navigator.userActivation?.hasBeenActive) r.current?.focus({ preventScroll: true }) }, [])
  return <h1 ref={r} tabIndex={-1}>{children}</h1>
}

export function Stepper(p: { label: string; value: number; min: number; max: number; set: (n: number) => void; show?: string }) {
  return (
    <div className="stepper" role="group" aria-label={p.label}>
      <span>{p.label}</span>
      <button type="button" aria-label={`${p.label}: më pak`} disabled={p.value <= p.min} onClick={() => p.set(p.value - 1)}>−</button>
      <output>{p.show ?? String(p.value).replace('-', '−')}</output>
      <button type="button" aria-label={`${p.label}: më shumë`} disabled={p.value >= p.max} onClick={() => p.set(p.value + 1)}>+</button>
    </div>
  )
}

const forms = { mësim: 'mësime', kartelë: 'kartela', gabim: 'gabime', fjalë: 'fjalë' }
/** "1 mësim", "2 mësime". */
export const many = (n: number, one: keyof typeof forms) => `${n} ${n === 1 ? one : forms[one]}`
