// The real website with the real server and the real Claude SDK. Only the AI itself is a stand-in on this computer, so nothing costs money.
// Run "npm run build:web" first. With "--vercel": the package for Vercel with Postgres ("npm run build:vercel" first).
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const is = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`) }
const ok = (a, m) => { if (!a) throw new Error(m) }

// ---- the stand-in for api.anthropic.com ----
const asked = []; let mode = 'ok'
const solved = { idea: 'Kjo është ideja.', proof: 'Vendose 3.', trap: 'Mos harro shenjën.', ask: { q: 'Pse?', a: 'Sepse po.' }, unsure: [], hint: 'Hiq 4.', steps: [{ title: 'Hapi A', text: '2x = 6' }, { title: 'Hapi B', text: 'x = 3' }], answer: 'x = 3', verdict: 'none', check: { expression: '(10-4)/2', value: '3' } }
const api = createServer((q, r) => {
  let s = ''; q.on('data', c => { s += c }); q.on('end', () => {
    const b = JSON.parse(s); asked.push({ ...b, key: q.headers.authorization ?? q.headers['x-api-key'] })
    if (mode === 'busy') { r.writeHead(529, { 'content-type': 'application/json', 'retry-after-ms': '1' }); return r.end('{"type":"error","error":{"type":"overloaded_error","message":"x"}}') }
    const p = b.messages[0].content.at(-1).text, answer = p.includes('only read') ? { status: 'ok', exercises: [p.match(/\d+x[ +\d]* = \d+/g)?.at(-1) ?? 'x'], work: '' } : p.includes('<question>') ? { status: 'ok', text: 'Kjo është përgjigjja.' } : solved
    r.writeHead(200, { 'content-type': 'text/event-stream' })
    const e = o => r.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`), usage = { input_tokens: 1200, output_tokens: 1 }
    e({ type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', model: b.model, content: [], stop_reason: null, stop_sequence: null, usage } })
    e({ type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } }); e({ type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'abc' } }); e({ type: 'content_block_stop', index: 0 })
    e({ type: 'content_block_start', index: 1, content_block: { type: 'text', text: '' } }); for (const part of JSON.stringify(answer).match(/[^]{1,20}/g)) e({ type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: part } })
    e({ type: 'content_block_stop', index: 1 }); e({ type: 'message_delta', delta: { stop_reason: mode === 'refuse' ? 'refusal' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 900 } }); e({ type: 'message_stop' }); r.end()
  })
}).listen(0, '127.0.0.1')
await new Promise(r => api.once('listening', r))

// ---- our server, as it will run on the internet ----
const dir = mkdtempSync(join(tmpdir(), 'meso-web-')), port = 5300 + Math.floor(Math.random() * 500), url = `http://localhost:${port}/`
const env = { ...process.env, PORT: String(port), DB_PATH: join(dir, 'meso.db'), ANTHROPIC_API_KEY: 'test-key', ANTHROPIC_BASE_URL: `http://127.0.0.1:${api.address().port}`, FREE_PHOTOS: '2', FREE_QUESTIONS: '2', CAP_MONTH_USD: '5' }
const vercel = process.argv.includes('--vercel'); let pg
if (vercel) {
  const at = port + 600; env.DATABASE_URL = `postgres://postgres:postgres@127.0.0.1:${at}/postgres`; env.VERCEL = '1'
  pg = spawn(process.execPath, ['e2e/postgres.mjs'], { env: { ...process.env, PORT: String(at) } }); let bad = ''; pg.stderr.on('data', d => { bad += d })
  await new Promise((yes, no) => { pg.stdout.once('data', yes); pg.once('exit', () => no(new Error('Postgres does not start: ' + bad))) })
}
const admin = (...a) => { const r = spawnSync(process.execPath, ['dist-server/admin.js', ...a], { env, encoding: 'utf8' }); if (r.status) throw new Error('admin: ' + r.stderr); return r.stdout }
let said = '', srv
const boot = async () => { srv = spawn(process.execPath, [vercel ? 'e2e/like-vercel.mjs' : 'dist-server/main.js'], { env }); srv.stdout.on('data', d => { said += d }); srv.stderr.on('data', d => { said += d }); for (let i = 0; i < 100; i++) { try { if ((await fetch(url + 'health')).ok) return } catch { await new Promise(r => setTimeout(r, 100)) } } throw new Error('server does not start: ' + said) }
const stop = () => new Promise(r => { if (srv.exitCode !== null || srv.signalCode) return r(); srv.once('exit', r); srv.kill() })

let browser, failed = 0
for (const channel of ['msedge', 'chrome']) { try { browser = await chromium.launch({ channel }); break } catch { /* next */ } }
const btn = (p, name) => p.getByRole('button', { name, exact: true })
async function open(hash = '', o = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'sq', ...o }), p = await ctx.newPage(); p.setDefaultTimeout(6000); p.errors = []; p.outside = []
  p.on('pageerror', e => p.errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) p.errors.push(m.text()) })
  p.on('request', q => { if (!/^(data|blob):/.test(q.url()) && !q.url().startsWith(url)) p.outside.push(q.url()) })
  await p.goto(url + (hash && '#' + hash)); await p.locator('main h1').first().waitFor(); return p
}
const close = async p => { is(p.errors, [], 'page errors'); is(p.outside, [], 'requests to other companies'); await p.context().close() }
const solve = async (p, t) => { await p.goto(url + '#foto'); await p.reload(); const again = btn(p, 'Ushtrim i ri'); if (await again.count()) await again.click(); await p.locator('textarea').first().fill(t); await btn(p, 'Vazhdo').click() }

const steps1 = async p => { await btn(p, 'Po, vazhdo').click(); await p.getByText('Hapi A').first().waitFor() }

const steps = {
  'opens without other companies, with its own font and icon': async () => {
    const p = await open(); ok(await p.evaluate(() => document.fonts.ready.then(() => document.fonts.check('700 20px Rubik') && [...document.fonts].some(f => f.family.includes('Rubik') && f.status === 'loaded'))), 'font')
    const m = await (await p.request.get(url + 'app.webmanifest')).json(); for (const i of m.icons) is((await p.request.get(url + i.src.slice(1))).status(), 200, i.src)
    is(await p.title(), 'Ekapa: mësime dhe provime në shqip', 'title'); await p.screenshot({ path: 'e2e/shots/web-home.png' }); await close(p)
  },
  'asks for consent first, then explains; the limit holds; Premium opens more': async () => {
    const p = await open('foto'), n = asked.length
    await solve(p, '2x + 4 = 10'); await p.getByText('Para herës së parë').waitFor(); is(asked.length, n, 'nothing sent before the yes'); await p.screenshot({ path: 'e2e/shots/web-consent.png', fullPage: true })
    await btn(p, 'E kuptova, vazhdo').click(); await btn(p, 'Vazhdo').click(); await steps1(p)
    const a = asked.at(-1); is([a.model, a.stream, a.key, a.output_config.effort], ['claude-haiku-5-5', true, 'Bearer test-key', 'high'], 'request'); ok(a.messages[0].content.at(-1).text.includes('2x + 4 = 10'), 'the exercise is in it')
    await solve(p, '3x = 9'); await steps1(p); await p.goto(url + '#foto'); await p.reload(); await p.getByText('I përdore').first().waitFor()
    const code = admin('code', 'Klasa 9A', '1', '2999-01-01').split('\n')[0]
    await p.goto(url + '#cilesimet'); await p.locator('#premium').fill('AAAA-BBBB-CCCC'); await btn(p, 'Hape Premium').click(); await p.getByText('Ky kod nuk është i saktë').waitFor()
    await p.locator('#premium').fill(code.toLowerCase()); await btn(p, 'Hape Premium').click(); await p.getByText('Premium u hap').waitFor(); await p.screenshot({ path: 'e2e/shots/web-settings.png', fullPage: true })
    await solve(p, '5x = 20'); await steps1(p)
    const f = await open('cilesimet'); await f.locator('#premium').fill(code); await btn(f, 'Hape Premium').click(); await f.getByText('në të gjitha pajisjet').waitFor(); await close(f)
    await p.getByText('Kjo është ideja.').waitFor(); await btn(p, 'Trego të gjitha').click(); await p.getByText('Mos harro shenjën.').waitFor(); is(await p.getByText('Sepse po.').count(), 0, 'the answer waits'); await btn(p, 'Mendoje, pastaj shiko përgjigjen').click(); await p.getByText('Sepse po.').waitFor(); await p.screenshot({ path: 'e2e/shots/web-solution.png', fullPage: true })
    ok(asked.at(-1).output_config.format?.schema?.required.includes('trap'), 'fixed form is sent'); await btn(p, 'Zgjidhe edhe një herë, me më shumë kujdes').click(); await p.getByText('Po e zgjidh sërish').waitFor({ state: 'detached' }); await p.getByText('Hapi A').first().waitFor(); for (let i = 0; i < 30 && asked.at(-1).model !== 'claude-sonnet-5-6'; i++) await new Promise(r => setTimeout(r, 100)); is(asked.at(-1).model, 'claude-sonnet-5-6', 'doubt goes to the stronger AI')
    await btn(p, 'Trego të gjitha').click(); await btn(p, 'Kjo është gabim').click(); await p.getByText('na u dërguan').waitFor(); ok(admin('reports').includes('5x = 20'), 'report arrived')
    await p.goto(url + '#te-dhenat'); await btn(p, 'Fshi të dhënat në server').click(); await btn(p, 'Po, fshije').click(); await p.getByText('U fshi nga serveri.').waitFor(); await p.screenshot({ path: 'e2e/shots/web-privacy.png', fullPage: true }); await close(p)
  },
  'the AI is busy, refuses, or is switched off': async () => {
    const p = await open('foto'); await p.evaluate(() => localStorage.setItem('meso.ai-ok', '1'))
    mode = 'busy'; await solve(p, '2x = 4'); await p.locator('[role=alert]').waitFor(); ok(!/undefined/.test(await p.locator('[role=alert]').innerText()), 'message')
    mode = 'refuse'; await solve(p, '2x = 4'); await p.getByText('nuk mund të përgjigjet për këtë').waitFor(); mode = 'ok'
    admin('off'); await solve(p, '2x = 4'); await p.getByText('Ndihmësi pushon').first().waitFor(); admin('on'); await solve(p, '2x = 4'); await steps1(p); await close(p)
    ok(/This month: \$0\.0165 of \$5/.test(admin('status')), 'money: ' + admin('status'))
  },
  // Last, because it stops the server.
  'works without internet, also after closing; the server keeps everything after a restart': async () => {
    const p = await open(); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForFunction(() => navigator.serviceWorker.controller)
    await stop(); const q = await p.context().newPage(); q.setDefaultTimeout(8000); await q.goto(url + '#ekuacionet'); await q.locator('main h1').waitFor(); await q.goto(url + '#kuizi-i-dites'); await q.locator('main h1').waitFor()
    await q.evaluate(() => localStorage.setItem('meso.ai-ok', '1')); await q.goto(url + '#foto'); await q.reload(); await q.locator('textarea').first().fill('2x = 4'); await btn(q, 'Vazhdo').click(); await q.locator('[role=alert]').waitFor(); await q.screenshot({ path: 'e2e/shots/web-offline.png' })
    await boot(); ok(admin('codes').includes('Klasa 9A'), 'codes kept'); await p.context().close()
  },
}
try {
  await boot()
  for (const [name, f] of Object.entries(steps)) { const t = Date.now(); try { await f(); console.log(`ok    ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`) } catch (e) { failed++; const pg = browser.contexts().flatMap(c => c.pages()).at(-1); console.log(await pg?.locator('main').innerText().catch(() => ''), asked.length, said); await pg?.context().close(); console.log(`FAIL  ${name}\n      ${String(e.message).split('\n').slice(0, 6).join('\n      ')}`) } }
  ok(!/test-key|2x = 4|5x = 20/.test(said), 'the server log contains private things: ' + said)
} finally { await browser?.close(); await stop().catch(() => {}); api.close(); pg?.kill(); rmSync(dir, { recursive: true, force: true }) }
console.log(failed ? `${failed} failed` : 'All website tests passed'); process.exit(failed ? 1 : 0)
