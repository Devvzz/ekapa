// Asks the AI for material made from the student's own book, and cleans what comes back.
import { ask, AiError, liveAi, parseObject, twice, type Said } from './ai'
import { chunks, cleanAsks, cleanExplain, cleanFeedback, cleanMap, cleanNotes, cleanTricks, CHUNK, joinPages, minutesFor, TEXT_MAX, type Ask, type Explain, type Feedback, type Level, type Mindmap, type Notes, type Pages, type Test, type Trick } from './book'
export * from './bookprompts'
import { getDebug } from './store'

type Grade = number | null
type Trouble = { status: 'unclear' | 'none' | 'danger' }
const str = (x: unknown, max: number) => (typeof x === 'string' ? x.trim().slice(0, max) : '')
const texts = (x: unknown, n: number, max: number) => (Array.isArray(x) ? x.map(y => str(y, max)).filter(Boolean).slice(0, n) : [])

// ---- calls ----

function status(o: Record<string, unknown>): Trouble | null {
  const s = o.status
  return s === 'unclear' || s === 'none' || s === 'danger' ? { status: s } : null
}
const need = <T>(x: T | null): T => { if (x === null) throw new AiError('bad'); return x }

export function toPages(reply: string, text: string | null): Pages | Trouble {
  const o = parseObject(reply), bad = status(o)
  if (bad) return bad
  const out = { title: str(o.title, 100), about: str(o.about, 600), topics: texts(o.topics, 8, 80), text: text ?? str(o.text, TEXT_MAX), exercises: texts(o.exercises, 20, 2000) }
  if (!out.title || out.text.length < 40) throw new AiError('bad')
  return out
}

/** Reads the pages in groups, two groups at a time. `tell` hears how many pages are done. */
export async function readPages(p: { images: Blob[]; text: string; grade: Grade }, signal: AbortSignal, tell: (done: number) => void): Promise<Pages | Trouble> {
  if (!p.images.length) return twice(async () => toPages(await ask('read notes', { grade: p.grade, text: p.text }, examplePages, signal), p.text))
  let size = CHUNK
  if (!getDebug().practice) try { size = Math.min(CHUNK, Math.max(1, (await liveAi())?.maxImages ?? CHUNK)) } catch { /* asked again with the pictures */ }
  const groups = chunks(p.images, size), out: (Pages | Trouble)[] = []
  let next = 0, done = 0
  const work = async () => {
    for (let i; (i = next++) < groups.length;) {
      const g = groups[i], n = i + 1
      out[i] = await twice(async () => toPages(await ask('read pages', { grade: p.grade, count: g.length, part: n, parts: groups.length }, getDebug().blurry ? '{"status":"unclear"}' : examplePages, signal, g), null))
      tell(done += g.length)
    }
  }
  await Promise.all([work(), work()])
  // An empty page among good ones does no harm, but a page that cannot be read must be photographed again.
  const bad = out.find((x): x is Trouble => 'status' in x && x.status !== 'none')
  if (bad) return bad
  const good = out.filter((x): x is Pages => !('status' in x))
  return good.length ? joinPages(good) : { status: 'none' }
}

type From = { text: string; grade: Grade }
export const explain = (p: From & { level: Level }, s: AbortSignal): Promise<Explain> => twice(async () => need(cleanExplain({ ...parseObject(await ask('explain book', { ...p }, exampleExplain, s)), level: p.level })))
export const mindmap = (p: From, s: AbortSignal): Promise<Mindmap> => twice(async () => need(cleanMap(parseObject(await ask('mind map', { ...p }, exampleMap, s)))))
export const cornell = (p: From, s: AbortSignal): Promise<Notes> => twice(async () => need(cleanNotes(parseObject(await ask('cornell notes', { ...p }, exampleNotes, s)))))
export const tricks = (p: From, s: AbortSignal): Promise<Trick[]> => twice(async () => need(cleanTricks(parseObject(await ask('memory tricks', { ...p }, exampleTricks, s)).tricks)))
export const test = (p: From & { count: number; hard: boolean; exam: boolean; not: string[] }, s: AbortSignal): Promise<Ask[]> => twice(async () => {
  const list = cleanAsks(parseObject(await ask(p.exam ? 'book test' : 'book quiz', { ...p }, exampleTest, s)).questions, p.count)
  if (list.length < 3) throw new AiError('bad')
  return list
})
export const makeTest = async (p: Parameters<typeof test>[0], s: AbortSignal): Promise<Test> => { const questions = await test(p, s); return { questions, minutes: minutesFor(questions.length) } }
export const feedback = (p: From & { mine: string; how: 'kujto' | 'mesues' }, s: AbortSignal): Promise<Feedback | { status: 'danger' }> => twice(async () => {
  const o = parseObject(await ask('feedback', { ...p }, exampleFeedback, s))
  return o.status === 'danger' ? { status: 'danger' as const } : need(cleanFeedback(o))
})
export const talk = (p: From & { talk: Said[]; answer: string }, s: AbortSignal): Promise<{ text: string; done: boolean } | { status: 'danger' }> => twice(async () => {
  const o = parseObject(await ask('questions', { ...p }, p.talk.length ? exampleTalkNext : exampleTalk, s))
  if (o.status === 'danger') return { status: 'danger' as const }
  return { text: need(str(o.text, 3000) || null), done: o.done === true }
})

// ---- saved examples for the practice AI, always labelled as examples ----

const q = (q: string, right: string, wrong: string[], why: string) => ({ q, right, wrong, why })
const some = [
  q('Ku ndodh fotosinteza?', 'Te kloroplastet', ['Te rrënjët e bimës', 'Te bërthama e qelizës', 'Te mitokondritë'], 'Kloroplastet përmbajnë klorofilin, që kap dritën.'),
  q('Cilin gaz merr bima nga ajri për fotosintezë?', 'Dyoksidin e karbonit', ['Azotin', 'Oksigjenin e ajrit', 'Hidrogjenin'], 'Nga dyoksidi i karbonit vjen karboni i sheqerit.'),
  q('Çfarë ndodh me bimën në errësirë?', 'Merr frymë, por nuk bën sheqer', ['Bën sheqer më ngadalë se ditën', 'Lëshon më shumë oksigjen', 'Nuk merr fare frymë'], 'Pa dritë fotosinteza ndalet, frymëmarrja vazhdon.'),
]
export const examplePages = JSON.stringify({
  status: 'ok', title: 'Fotosinteza', about: 'Si e bën bima vetë ushqimin e saj dhe pse kjo na duhet edhe neve.', topics: ['Kloroplastet', 'Lëndët që hyjnë e dalin', 'Roli i dritës'],
  text: 'Fotosinteza është procesi me të cilin bimët e gjelbra bëjnë sheqer nga uji dhe dyoksidi i karbonit, me energjinë e dritës. Ndodh te kloroplastet, ku klorofili kap dritën. Uji vjen nga rrënjët, dyoksidi i karbonit hyn nga gojëzat e gjethes. Dalin glukoza dhe oksigjeni.\nBarazimi: 6 CO₂ + 6 H₂O → C₆H₁₂O₆ + 6 O₂.\nNë errësirë fotosinteza ndalet, por frymëmarrja vazhdon.',
  exercises: ['Pse një bimë në dhomë të errët zverdhet?', 'Sa molekula oksigjeni dalin kur bima përdor 12 molekula CO₂?'],
})
export const exampleExplain = JSON.stringify({ parts: [
  { title: 'Bima gatuan vetë', text: 'Ne hamë ushqim, bima e bën vetë. Ky gatim quhet **fotosintezë**.\nMendoje gjethen si një kuzhinë të vogël që punon me dritë.', ask: q('Çfarë bën bima gjatë fotosintezës?', 'E bën vetë ushqimin', ['E merr ushqimin gati nga toka', 'E tret ushqimin e kafshëve', 'E ruan dritën si ujë'], 'Nga toka merr ujë dhe kripëra, jo sheqer.') },
  { title: 'Çfarë i duhet', text: 'Duhen tri gjëra: **uji** nga rrënjët, **dyoksidi i karbonit** nga ajri dhe **drita**. Klorofili i gjelbër e kap dritën.', ask: some[1] },
  { title: 'Çfarë del', text: 'Dalin **glukoza**, që është ushqimi i bimës, dhe **oksigjeni**, që e marrim ne me frymë.', ask: some[2] },
] })
export const exampleMap = JSON.stringify({ center: 'Fotosinteza', branches: [
  { name: 'Ku ndodh', items: ['Te kloroplastet e gjethes', 'Klorofili kap dritën'] }, { name: 'Çfarë hyn', items: ['Uji nga rrënjët', 'CO₂ nga gojëzat', 'Energji nga drita'] },
  { name: 'Çfarë del', items: ['Glukoza: ushqim për bimën', 'Oksigjeni: del në ajër'] }, { name: 'Pse na duhet', items: ['Fillimi i çdo zinxhiri ushqimor', 'Oksigjeni që marrim me frymë'] },
] })
export const exampleNotes = JSON.stringify({ rows: [
  { cue: 'Çfarë është fotosinteza?', note: 'Bima bën sheqer nga uji dhe CO₂ me energjinë e dritës.' }, { cue: 'Ku ndodh?', note: 'Te kloroplastet, me ndihmën e klorofilit.' },
  { cue: 'Barazimi', note: '6 CO₂ + 6 H₂O → C₆H₁₂O₆ + 6 O₂' }, { cue: 'Po në errësirë?', note: 'Fotosinteza ndalet, frymëmarrja vazhdon.' },
], summary: 'Bimët e gjelbra e kthejnë dritën në ushqim. Përdorin ujë dhe dyoksid karboni, bëjnë glukozë dhe lëshojnë oksigjen.' })
export const exampleTricks = JSON.stringify({ tricks: [
  { what: 'Fotosintezës i duhen uji, dyoksidi i karbonit dhe drita', trick: '**U**ra **D**y **D**itë: ujë, dyoksid karboni, dritë', how: 'Çdo shkronjë e parë është një nga tri gjërat.' },
  { what: 'Numrat në barazim: 6, 6 → 1, 6', trick: 'Gjashtë e gjashtë bëjnë një ëmbëlsirë dhe gjashtë flluska', how: 'Ëmbëlsira është glukoza, flluskat janë oksigjeni.' },
] })
export const exampleTest = JSON.stringify({ questions: [...some, { q: 'Si quhet lënda e gjelbër që kap dritën?', answer: 'klorofili', also: ['klorofil'], why: 'Klorofili ndodhet te kloroplastet.' }] })
export const exampleFeedback = JSON.stringify({ status: 'ok', covered: ['Bima e bën vetë ushqimin.', 'I duhet drita.'], missing: ['Dyoksidi i karbonit hyn nga gojëzat.', 'Oksigjeni del në ajër.'], wrong: [{ said: 'Bima e merr sheqerin nga toka.', right: 'Nga toka merr ujë dhe kripëra. Sheqerin e bën vetë te gjethet.' }], tip: 'Shiko edhe një herë çfarë hyn e çfarë del, pastaj provoje përsëri.' })
export const exampleTalk = JSON.stringify({ status: 'ok', text: 'Sot do ta zbulojmë si ushqehet bima.\nNe hamë bukë. Nga mendon ti se e merr ushqimin një lule në vazo?', done: false })
export const exampleTalkNext = JSON.stringify({ status: 'ok', text: 'Mirë që mendove për ujin, ai duhet vërtet.\nPor uji nuk ka energji. Çfarë i mungon një bime që e mbajmë në dollap?', done: false })
