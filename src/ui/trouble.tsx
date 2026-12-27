import { useEffect, useRef, useState } from 'react'
import { AiError, type AiCode } from '../lib/ai'
import { PhotoError } from '../lib/image'
import { log } from '../lib/log'
import { agree, me } from '../lib/server'
import { setDebug } from '../lib/store'

/** What the student reads when a photo or the AI fails. */
export const messages: Record<AiCode | 'type' | 'big' | 'broken' | 'unclear' | 'none' | 'limit' | 'follow' | 'nothing' | 'bigpdf' | 'badpdf' | 'locked' | 'nopdf' | 'full', string> = {
  offline: 'Nuk ke internet. Mësimet dhe kuizet punojnë edhe pa të. Provo përsëri kur të lidhesh.',
  down: 'Ndihmësi nuk po përgjigjet tani. Provo përsëri pas pak.',
  busy: 'Ndihmësi ka shumë punë tani, ose e ke arritur kufirin e llogarisë. Prit pak dhe provo përsëri.',
  denied: 'Ndihmësi ka nevojë për lejen tënde. Provo përsëri dhe shtyp “Lejo”.',
  cut: 'Përgjigjja u ndërpre në mes, prandaj nuk po e tregojmë. Provo përsëri.',
  bad: 'Përgjigjja nuk ishte e plotë, prandaj nuk po e tregojmë. Provo përsëri.',
  slow: 'Kjo zgjati shumë, prandaj e ndalëm. Provo përsëri me një ushtrim të vetëm ose me më pak faqe.',
  stopped: 'U ndal.',
  missing: 'Ndihmësi me inteligjencë artificiale nuk është i lidhur këtu. Mund të shohësh një shembull se si punon.',
  quota: 'I përdore ndihmat e sotme. Nesër ke të reja. Mësimet, kuizet dhe provimet punojnë pa kufi.',
  off: 'Ndihmësi pushon për momentin. Mësimet, kuizet dhe provimet punojnë si zakonisht.',
  refused: 'Ndihmësi nuk mund të përgjigjet për këtë. Provo ta shkruash ndryshe ose pyet mësuesin.',
  consent: 'Para herës së parë: ndihmësi është inteligjencë artificiale (Claude, nga Anthropic), jo njeri, dhe mund të gabojë. Çfarë dërgon kalon nga serveri ynë te Anthropic, që të marrësh përgjigje. Mos dërgo emra, fytyra ose adresa. Nëse je nën 16 vjeç, pyet më parë një prind.',
  type: 'Ky skedar nuk hapet këtu. Zgjidh një foto JPG, PNG ose HEIC. Te “Nga libri im” punon edhe një PDF.',
  big: 'Fotoja është shumë e madhe. Zgjidh një më të vogël se 30 MB.',
  broken: 'Fotoja nuk u hap. Bëje përsëri ose ruaje si JPG.',
  unclear: 'Fotoja nuk lexohet mirë dhe nuk duam të hamendësojmë. Afrohu, shko ku ka më shumë dritë dhe mbaje telefonin drejt.',
  none: 'Nuk gjetëm asnjë ushtrim shkollor. Provo një foto tjetër ose shkruaje pyetjen.',
  nothing: 'Aty nuk gjetëm mjaft material për të mësuar. Provo një faqe ose shënime më të plota.',
  bigpdf: 'Ky PDF është më i madh se 200 MB. Fotografo faqet që të duhen.',
  badpdf: 'Ky PDF nuk u hap. Ndoshta është i dëmtuar. Provo një tjetër ose fotografo faqet.',
  locked: 'Ky PDF hapet vetëm me fjalëkalim. Ruaje pa fjalëkalim ose fotografo faqet.',
  nopdf: 'Lexuesi i PDF-ve nuk u ngarkua. Kontrollo internetin dhe provo përsëri, ose fotografo faqet.',
  full: 'Nuk ka më vend. Fshi një material që nuk të duhet, pastaj provo përsëri.',
  limit: `I përdore shpjegimet e sotme. Nesër ke të reja. Ndërkohë provo një mësim.`,
  follow: 'E arrite kufirin e pyetjeve shtesë për sot. Nesër ke të reja.',
}
export type Problem = keyof typeof messages
export const codeOf = (e: unknown): Problem => {
  if (e instanceof AiError || e instanceof PhotoError) return e.code
  log('error', 'Photo helper: ' + String((e as Error)?.message ?? e))
  return 'down'
}

export const NotAlone = ({ back }: { back: () => void }) => <section className="rule"><h2>Nuk je vetëm</h2>
  <p>Kjo që shkrove është e rëndësishme. Fol sot me një të rritur që i beson: një prind, një mësues ose dikë tjetër të afërt.</p>
  <p>Nëse je në rrezik tani, telefono <a href="tel:112"><b>112</b></a>.</p>
  <p>Në Shqipëri mund të telefonosh falas linjën për fëmijë ALO <a href="tel:116111"><b>116 111</b></a>. Në vende të tjera, kërko ndihmë te 112 ose te një i rritur pranë teje.</p>
  <button onClick={back}>Kthehu</button></section>

/** One job at a time, with a stop button: a double tap can never send the same thing twice. */
export function useJob() {
  const [busy, setBusy] = useState(''), [problem, setProblem] = useState<Problem | null>(null), stop = useRef<AbortController | null>(null)
  useEffect(() => () => stop.current?.abort(), [])
  const run = async (label: string, f: (signal: AbortSignal) => Promise<void>) => {
    if (stop.current) return
    const c = new AbortController(); stop.current = c; setBusy(label); setProblem(null)
    try { await f(c.signal) } catch (e) { const k = codeOf(e); if (k !== 'stopped') setProblem(k) } finally { stop.current = null; setBusy('') }
  }
  return { busy, setBusy, problem, setProblem, run, stop: () => stop.current?.abort() }
}
export type Job = ReturnType<typeof useJob>
/** Says what went wrong and what can be done about it. The same box everywhere. */
export function Trouble({ problem, set, onExample }: { problem: Problem | null; set: (p: Problem | null) => void; onExample?: () => void }) {
  if (!problem) return null
  return <div className="careful" role="alert"><p>{messages[problem]}</p>
    {problem === 'missing' && <button type="button" onClick={() => { setDebug({ practice: true }); set(null); onExample?.() }}>Provo me shembull</button>}
    {problem === 'consent' && <div className="row"><button type="button" className="main" onClick={() => { agree(); set(null) }}>E kuptova, vazhdo</button><a className="quiet" href="#te-dhenat">Lexo më shumë</a></div>}
    {(problem === 'limit' || problem === 'quota' || problem === 'follow') && <div className="row"><a className="button" href="#mesimet">Shiko mësimet</a>{me?.plan === 'free' && <a className="quiet" href="#cilesimet">Kam një kod Premium</a>}</div>}</div>
}
export const JobStatus = ({ j }: { j: Job }) => <>
  {j.busy && <div className="busy" role="status"><i /><span>{j.busy}</span><button type="button" className="quiet" onClick={j.stop}>Ndalo</button></div>}
  <Trouble problem={j.problem} set={j.setProblem} />
</>
