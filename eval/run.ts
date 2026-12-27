// Compares AI models on Albanian school exercises. Costs real money, so without "--go" it only shows the plan and the price.
//   npm run eval                  plan and highest price
//   npm run eval -- --go          runs it, then open eval/out/vleresimi.html
import Anthropic from '@anthropic-ai/sdk'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { claude, type Ai } from '../server/claude'
import { prices } from '../server/config'
import { toRead, toSolution, type Solution } from '../src/lib/ai'
import { promptOf } from '../src/lib/jobs'
import { schemas } from '../src/lib/schemas'
import { cases, looks, pages } from './cases'

const env = process.env, go = process.argv.includes('--go')
interface Model { name: string; effort: 'low' | 'medium' | 'high'; price: [number, number]; ai: Ai }
/** Any open model behind an address that speaks the usual chat format (OTHER_URL ends before /chat/completions). */
const other: Ai = async r => {
  const res = await fetch(env.OTHER_URL!.replace(/\/$/, '') + '/chat/completions', { method: 'POST', signal: r.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + env.OTHER_KEY }, body: JSON.stringify({ model: env.OTHER_MODEL, max_tokens: r.maxTokens, messages: [{ role: 'user', content: [...r.images.map(d => ({ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + d } })), { type: 'text', text: r.prompt }] }] }) })
  if (!res.ok) return { text: '', error: 'down', tokensIn: 0, tokensOut: 0 }
  const o = await res.json() as any
  return { text: o.choices?.[0]?.message?.content ?? '', tokensIn: o.usage?.prompt_tokens ?? 0, tokensOut: o.usage?.completion_tokens ?? 0 }
}
const models: Model[] = (env.EVAL_MODELS ?? 'claude-haiku-5-5@medium,claude-haiku-5-5@high,claude-sonnet-5-6@medium').split(',').map(x => { const [name, effort = 'medium'] = x.trim().split('@'), price = prices[name]; if (!price) throw new Error('No price for ' + name); return { name: x.trim(), effort: effort as Model['effort'], price, ai: claude(name) } })
if (env.OTHER_URL && env.OTHER_MODEL) models.push({ name: env.OTHER_MODEL, effort: 'medium', price: [Number(env.OTHER_PRICE_IN ?? 1), Number(env.OTHER_PRICE_OUT ?? 1)], ai: other })

const own = existsSync('eval/photos') ? readdirSync('eval/photos').filter(f => /\.jpe?g$/i.test(f)) : []
const nPhotos = pages.length * Object.keys(looks).length + own.length, MAX_OUT = 16_000
const most = models.map(m => ({ model: m.name, 'highest price $': +((cases.length * 2500 * m.price[0] + nPhotos * 6500 * m.price[0] + (cases.length + nPhotos) * MAX_OUT * m.price[1]) / 1e6).toFixed(3) }))
console.log(`${cases.length} exercises and ${nPhotos} photos (${own.length} of your own from eval/photos) for each model.`); console.table(most)
if (!go) { console.log('Nothing was sent. To run it: npm run eval -- --go'); process.exit(0) }
if (models.some(m => m.ai !== other) && !env.ANTHROPIC_API_KEY && !env.ANTHROPIC_AUTH_TOKEN) await new Anthropic().models.list({ limit: 1 }).catch(() => { console.error('No sign-in for the Claude API found.'); process.exit(1) })

// ---- the pictures ----
const { chromium } = await import('playwright-core')
let b; for (const channel of ['msedge', 'chrome']) try { b = await chromium.launch({ channel }); break } catch { /* next */ }
if (!b) throw new Error('No Edge or Chrome found')
const page = await b.newPage({ viewport: { width: 1000, height: 700 } }), photos: { id: string; data: string; must: string[] }[] = []
for (const g of pages) for (const [look, turn] of Object.entries(looks)) {
  await page.setContent(`<body style="margin:0;background:#8a8378"><div style="margin:60px;padding:50px;background:#f4efe2;font:34px/1.7 Georgia;transform:${turn};${look === 'keq' ? 'filter:blur(1.6px) contrast(.6) brightness(.8)' : ''}">${g.lines.map(l => `<p>${l}</p>`).join('')}</div>`)
  photos.push({ id: `${g.id}-${look}`, must: g.must, data: (await page.screenshot({ type: 'jpeg', quality: look === 'keq' ? 35 : 80 })).toString('base64') })
}
await b.close()
for (const f of own) photos.push({ id: f, must: [], data: readFileSync('eval/photos/' + f).toString('base64') })

// ---- the questions ----
interface Row { model: string; id: string; kind: 'solve' | 'read'; ok: boolean | null; note: string; s: number; usd: number; solution?: Solution; read?: string }
const rows: Row[] = [], tight = (s: string) => s.replace(/[{}*$\s]/g, '').replace(/−/g, '-')
async function one(m: Model, id: string, kind: Row['kind'], prompt: string, images: string[], check: (text: string) => Partial<Row>) {
  const t = Date.now(); let row: Partial<Row> = { ok: false, note: '' }, usd = 0
  try { const a = await m.ai({ prompt, images, maxTokens: MAX_OUT, effort: kind === 'read' ? 'low' : m.effort, schema: schemas[kind === 'read' ? 'read photo' : 'solve'], signal: AbortSignal.timeout(120_000) }); usd = (a.tokensIn * m.price[0] + a.tokensOut * m.price[1]) / 1e6; row = a.error ? { ok: false, note: a.error } : check(a.text) } catch (e) { row = { ok: false, note: String((e as Error).message).slice(0, 80) } }
  rows.push({ model: m.name, id, kind, ok: null, note: '', ...row, s: (Date.now() - t) / 1000, usd }); process.stdout.write('.')
}
const jobs = models.flatMap(m => [
  ...cases.map(c => () => { const mode = c.work ? 'check' as const : 'explain' as const; return one(m, c.id, 'solve', promptOf('solve', { exercise: c.q, work: c.work ?? '', mode, grade: c.grade }), [], x => { const s = toSolution(x, mode), good = c.right.test(tight(s.answer)) && (!c.verdict || s.verdict === c.verdict); return { ok: good, note: good ? '' : `${s.answer} ${c.verdict ? s.verdict : ''}`, solution: s } }) }),
  ...photos.map(p => () => one(m, p.id, 'read', promptOf('read photo', { mode: 'explain' }), [p.data], x => { const r = toRead(x), all = r.status === 'ok' ? r.exercises.join(' ') : r.status, flat = tight(all); return { ok: p.must.length ? p.must.every(k => flat.includes(tight(k))) : null, note: '', read: all } })),
])
await Promise.all(Array.from({ length: 4 }, async () => { for (let j; (j = jobs.shift());) await j() }))

// ---- the report ----
const mean = (n: number[]) => n.reduce((a, x) => a + x, 0) / (n.length || 1), score = (r: Row[]) => `${r.filter(x => x.ok).length}/${r.filter(x => x.ok !== null).length}`
console.log(); console.table(models.map(m => { const r = rows.filter(x => x.model === m.name); return { model: m.name, solved: score(r.filter(x => x.kind === 'solve')), read: score(r.filter(x => x.kind === 'read')), 'seconds each': +mean(r.map(x => x.s)).toFixed(1), 'paid $': +r.reduce((a, x) => a + x.usd, 0).toFixed(4) } }))
for (const r of rows.filter(x => x.ok === false)) console.log(`wrong  ${r.model}  ${r.id}: ${r.note || r.read}`)
mkdirSync('eval/out', { recursive: true }); writeFileSync('eval/out/results.json', JSON.stringify(rows, null, 1))
// The names stay hidden until everything is rated, so the rating is fair.
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!), hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
writeFileSync('eval/out/vleresimi.html', `<!doctype html><html lang="sq"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Vlerësimi i shqipes</title><style>body{font:17px/1.5 system-ui;max-width:1200px;margin:auto;padding:20px}section{border-top:2px solid;padding-block:16px}.g{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:16px}article{border:1px solid #aaa;border-radius:8px;padding:12px}label{margin-right:10px}</style>
<h1>Sa e mirë është shqipja?</h1><p>1 = e pakuptueshme, 3 = kuptohet, por ka gabime, 5 = si një mësues i mirë. Emrat e modeleve dalin në fund.</p>${cases.map(c => `<section><h2>${esc(c.q)}</h2>${c.work ? `<p>Puna: ${esc(c.work)}</p>` : ''}<div class="g">${rows.filter(r => r.id === c.id && r.solution).sort((a, z) => hash(a.model + c.id) - hash(z.model + c.id)).map((r, i) => `<article><h3>${'ABCDEF'[i]}</h3>${r.solution!.steps.map(s => `<p><b>${esc(s.title)}</b><br>${esc(s.text)}</p>`).join('')}<p>Përgjigjja: <b>${esc(r.solution!.answer)}</b></p><div>${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="${c.id}|${esc(r.model)}" value="${n}">${n}</label>`).join('')}</div></article>`).join('')}</div></section>`).join('')}<button id="b">Trego rezultatin</button><pre id="o"></pre>
<script>b.onclick=()=>{const m={};document.querySelectorAll('input:checked').forEach(i=>{const k=i.name.split('|')[1];(m[k]??=[]).push(+i.value)});o.textContent=Object.entries(m).map(([k,v])=>k+': '+(v.reduce((a,x)=>a+x,0)/v.length).toFixed(2)+' ('+v.length+' të vlerësuara)').join('\\n')||'Vlerëso të paktën një.'}</script></html>`)
console.log('Now rate the Albanian: eval/out/vleresimi.html')
