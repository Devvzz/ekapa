// The website without server and AI, sent with the same headers as on Vercel. Run "npm run build:static" first.
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { chromium } from 'playwright-core'
const ok = (a, m) => { if (!a) throw new Error(m); console.log('ok   ', m) }, D = 'dist-static', head = JSON.parse(readFileSync(D + '/vercel.json', 'utf8')).headers[0].headers
const type = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' }
const s = createServer((q, r) => { const f = D + (q.url === '/' ? '/index.html' : q.url.split('?')[0]); for (const h of head) r.setHeader(h.key, h.value); if (!existsSync(f)) { r.statusCode = 404; return r.end() } r.setHeader('content-type', type[extname(f)] ?? 'text/plain'); r.end(readFileSync(f)) }).listen(0)
const url = `http://localhost:${s.address().port}/`; let b; for (const channel of ['msedge', 'chrome']) try { b = await chromium.launch({ channel }); break } catch { /* next */ }
const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'sq' }), p = await c.newPage(), errors = [], asked = []; p.setDefaultTimeout(6000)
p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text())); p.on('request', q => { if (/\/api\//.test(q.url()) || (!q.url().startsWith(url) && !/^(data|blob):/.test(q.url()))) asked.push(q.url()) })
await p.goto(url); await p.getByText('Ndihmësi me foto nuk punon ende').waitFor(); ok(await p.getByText('ende nuk i ka kontrolluar një mësues').count() === 1, 'home says that it is a test version'); await p.screenshot({ path: 'e2e/shots/static-home.png' })
await p.goto(url + '#ekuacionet'); await p.getByText('Fillo kuizin').click(); await p.locator('.options button, #quiz-answer').first().waitFor(); ok(true, 'lesson and quiz open'); await p.getByRole('button', { name: 'Më jep një ndihmë' }).click(); await p.locator('.hint p').first().waitFor(); ok(await p.locator('.verdict').count() === 0, 'a hint before the answer, without AI'); await p.screenshot({ path: 'e2e/shots/static-hint.png' })
await p.goto(url + '#foto'); await p.locator('#ask').fill('2x = 4'); await p.getByRole('button', { name: 'Vazhdo', exact: true }).click(); await p.getByText('nuk është i lidhur këtu').waitFor(); ok(true, 'the photo helper says honestly that it is not connected')
await p.goto(url + '#te-dhenat'); await p.getByText('Kjo faqe nuk dërgon asgjë').waitFor(); ok(true, 'privacy page fits'); await p.goto(url + '#cilesimet'); ok(await p.locator('#premium').count() === 0, 'no Premium here')
await p.goto(url); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForFunction(() => navigator.serviceWorker.controller); s.closeAllConnections(); s.close(); await p.goto(url + '#mesimet'); await p.reload(); await p.locator('main h1').waitFor(); ok(true, 'works without internet')
ok(asked.length === 0, 'asks no server and no other company ' + asked); ok(errors.filter(e => !/ERR_|Failed to load/.test(e)).length === 0, 'no errors ' + errors); await b.close(); process.exit()
