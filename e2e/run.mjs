// Opens the built app in a real browser and uses it like a student. Run "npm run build" first.
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { chromium } from 'playwright-core'
import { mathsStart } from '../src/content/maths-start.ts'
import { parseLessons } from '../src/content/parse.ts'
import { subjects } from '../src/content/subjects.ts'

const text = f => (existsSync(f) ? readFileSync(f, 'utf8') : '')
const lessons = subjects.flatMap(s => {
  const own = [...(s.id === 'matematike' ? mathsStart : []), ...parseLessons(s.id, text(`src/content/lende/${s.id}.txt`))]
  return [...own, ...parseLessons(s.id, text(`src/content/lende/thelle/${s.id}.txt`), own, true)]
})
/** The question behind an exam key; exercises with new numbers ("g:") are not used here. */
const question = k => { const [kind, id, i] = k.split(':'), l = lessons.find(l => l.id === id); return (kind === 'h' ? l.hard : l.quiz)[i] }

const html = readFileSync('dist/index.html')
const server = createServer((q, r) => {
  // The PDF reader is the only thing besides the page itself.
  const file = /^\/pdf\/([\w.-]+)$/.exec(q.url)?.[1]
  if (file) { if (existsSync('dist/pdf/' + file)) { r.setHeader('content-type', 'text/javascript'); r.end(readFileSync('dist/pdf/' + file)) } else { r.statusCode = 404; r.end() } return }
  r.setHeader('content-type', 'text/html'); r.end(html)
}).listen(0)
const url = `http://localhost:${server.address().port}/`
const PARTS = 3
mkdirSync('e2e/shots', { recursive: true })
let browser
for (const channel of ['msedge', 'chrome']) { try { browser = await chromium.launch({ channel }); break } catch { /* next */ } }
if (!browser) throw new Error('No Edge or Chrome found')

const is = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`) }
const ok = (a, m) => { if (!a) throw new Error(m) }

/** What the stand-in AI makes from a page of a book. */
const choice = i => ({ q: `Pyetja nr. ${i}?`, right: 'E drejta', wrong: ['Tjetra', 'E treta', 'E fundit'], why: 'Sepse po.' })
const bookMade = {
  pages: { status: 'ok', title: 'Lufta e Trojës', about: 'Si nisi dhe si mbaroi lufta.', topics: ['Shkaqet', 'Rrjedha'], text: 'Lufta zgjati dhjetë vjet dhe mbaroi me kalin e drurit. '.repeat(3), exercises: ['Pse nisi lufta?', 'Sa bën {1/2} + {1/4}?'] },
  explain: { parts: [1, 2].map(i => ({ title: 'Pjesa e ' + i, text: 'Teksti i pjesës.\nEdhe një rresht me {1/2}.', ask: choice(i) })) },
  map: { center: 'Troja', branches: ['Shkaqet', 'Rrjedha', 'Fundi'].map(name => ({ name, items: ['Një ide e shkurtër', 'Edhe një tjetër ide'] })) },
  notes: { rows: [1, 2, 3].map(i => ({ cue: 'Pyetja ' + i, note: 'Shënimi ' + i })), summary: 'E gjitha shkurt.' },
  tricks: { tricks: [{ what: 'Dhjetë vjet luftë', trick: 'Dhjetë gishta, dhjetë vjet', how: 'Çdo gisht është një vit.' }] },
  quiz: { questions: [1, 2, 3, 4, 5].map(choice) },
  test: { questions: [...[1, 2, 3].map(choice), { q: 'Sa vjet zgjati?', answer: '10', why: 'Dhjetë vjet.' }, { q: 'Me çfarë mbaroi?', answer: 'kali i drurit', also: ['kali'], why: 'Kali ishte dredhi.' }] },
  feedback: { status: 'ok', covered: ['Lufta zgjati dhjetë vjet.'], missing: ['Kali i drurit.'], wrong: [{ said: 'Fituan trojanët', right: 'Fituan grekët.' }], tip: 'Provoje edhe një herë.' },
}
/** A stand-in for the live AI, so the real connection code runs without costing anything. */
const fakeAi = made => {
  window.calls = []; window.mode = 'ok'
  const reply = p => {
    const danger = window.mode === 'danger' ? { status: 'danger' } : null
    if (p.includes('own textbook') || p.includes('own book or notes')) return danger ?? { ...made.pages, title: made.pages.title + (/part (\d)/.exec(p)?.[1] ?? '') }
    if (p.includes('teach the material below in')) return made.explain
    if (p.includes('make a mind map')) return made.map
    if (p.includes('make Cornell notes')) return made.notes
    if (p.includes('memory tricks')) return made.tricks
    if (p.includes('write a quiz')) return made.quiz
    if (p.includes('write a written test')) return made.test
    if (p.includes('<student_text>')) return danger ?? made.feedback
    if (p.includes('Socratic')) return danger ?? { status: 'ok', text: `Pyetja e ndihmësit ${window.calls.length}?`, done: p.includes('E mora vesh') }
    if (p.includes('only read')) return { status: window.mode === 'danger' ? 'danger' : 'ok', exercises: ['Zgjidh 2x + 4 = 10', 'Sa bën {1/2} + {1/4}?'], work: '2x = 14' }
    if (p.includes('about the material')) return window.mode === 'danger' ? { status: 'danger' } : { status: 'ok', text: 'Përgjigjja nr. ' + window.calls.length }
    if (p.includes('student\'s essay')) return { good: 'Hyrja është e qartë.', better: ['Shto një shembull.'], language: [] }
    if (p.includes('study material')) return window.mode === 'danger' ? { status: 'danger' } : { status: 'ok', title: 'Vullkanet', points: ['Magma del nga thellësia.', 'Lava ftohet dhe bëhet shkëmb.'], cards: [1, 2, 3, 4].map(i => ({ front: 'Ana ' + i, back: 'Pas ' + i })), quiz: [1, 2, 3].map(i => ({ q: 'Pyetja nr. ' + i + '?', right: 'E drejta', wrong: ['Tjetra', 'E treta', 'E fundit'], why: 'Sepse po.' })) }
    if (p.includes('did not understand')) return { text: 'Shpjegim më i thjeshtë.' }
    if (p.includes('3 new exercises')) return { exercises: [{ q: 'Sa bën 2 + 2?', answer: '4', why: '2 + 2 = 4' }] }
    return { hint: 'Hiq numrin 4.', steps: [{ title: 'Hapi A', text: '<img src=x onerror="window.hacked=1"> 2x = 6' }, { title: 'Hapi B', text: 'x = {6/2}' }], answer: 'x = 3', verdict: 'wrong', check: { expression: '(10-4)/2', value: window.mode === 'mismatch' ? '4' : '3' } }
  }
  const fn = async (p, o) => {
    const img = o.images?.[0], c = { p, tier: o.modelTier, images: o.images?.length ?? 0 }
    if (img) { const b = await createImageBitmap(img); Object.assign(c, { type: img.type, w: b.width, h: b.height }) }
    window.calls.push(c)
    if (window.mode === 'hang') return new Promise((_, no) => o.signal.addEventListener('abort', () => no(new Error('aborted'))))
    if (window.mode === 'busy') throw { code: 'rate_limited', message: 'x' }
    if (window.mode === 'denied') throw { code: 'not_granted', message: 'x' }
    await new Promise(r => setTimeout(r, 40))
    return { text: '```json\n' + JSON.stringify(reply(p)) + '\n```', truncated: window.mode === 'cut' }
  }
  fn.limits = async () => ({ images: { maxCount: 5 } })
  window.claude = { use: async n => (n === 'sample' ? fn : null) }
}

async function open({ ai = true, hash = '', w = 390, h = 844, dark = false, init } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: dark ? 'dark' : 'light', hasTouch: w < 700, locale: 'sq' })
  const p = await ctx.newPage(); p.setDefaultTimeout(6000)
  p.errors = []
  p.on('pageerror', e => p.errors.push(e.message))
  p.on('console', m => m.type() === 'error' && !/fonts\.g|ERR_|Failed to load/.test(m.text()) && p.errors.push(m.text()))
  if (ai) await p.addInitScript(fakeAi, bookMade)
  if (init) await p.addInitScript(init)
  await p.goto(url + (hash && '#' + hash))
  return p
}
const close = async p => { is(p.errors, [], 'page errors'); await p.context().close() }
const btn = (p, name) => p.getByRole('button', { name, exact: true })
const picture = (p, w, h) => p.evaluate(([w, h]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000'; g.font = '80px sans-serif'; g.fillText('2x+4=10', 40, 120); return c.toDataURL('image/png').split(',')[1] }, [w, h]).then(b => ({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(b, 'base64') }))
const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('meso.v1')))

/** Fills in one question. `id` is the typed field. */
async function fill(p, q, good, id = '#quiz-answer') {
    if (q.type === 'choice') await p.locator('.options button').nth(good ? q.right : (q.right + 1) % q.options.length).click()
    if (q.type === 'input') await p.locator(id).fill(good ? q.answer : '987')
    if (q.type === 'match') {
      const n = q.pairs.length, right = [2, 0, 3, 1].filter(i => i < n)
      for (let i = 0; i < n; i++) { await p.locator('.match>div').nth(0).locator('button').nth(i).click(); await p.locator('.match>div').nth(1).locator('button').nth(right.indexOf(good ? i : (i + 1) % n)).click() }
    }
}
async function quiz(p, l, good, list = l.quiz) {
  for (const q of list) {
    await fill(p, q, good)
    await btn(p, 'Kontrollo').click()
    await p.locator(good ? '.verdict.good' : '.verdict.bad').waitFor()
    await p.locator('.verdict button').click()
  }
}
const ask = async (p, t = 'Zgjidh 2x + 4 = 10') => { await p.locator('#ask').fill(t); await btn(p, 'Vazhdo').click() }

/** A material as it is saved, without and with everything that the techniques make. */
const book = { id: 'b', at: 1797900000000, title: 'Lufta e Trojës', about: 'Si nisi dhe si mbaroi lufta.', topics: ['Shkaqet', 'Rrjedha'], text: bookMade.pages.text, exercises: bookMade.pages.exercises, pages: 2, made: {}, done: [], best: {} }
const order = ['shpjego', 'harta', 'bisede', 'kornell', 'truke', 'kartela', 'kuiz', 'provim', 'kujto', 'mesues']
const fullBook = { ...book, set: 'q', path: 'neser', done: ['kornell', 'kuiz'], best: { kuiz: [4, 5], provim: [4, 5] }, made: { shpjego: { level: 'klase', ...bookMade.explain }, harta: bookMade.map, kornell: bookMade.notes, truke: bookMade.tricks.tricks, kuiz: bookMade.quiz.questions, provim: bookMade.test } }
const withBook = `if (!localStorage.getItem('meso.v1')) localStorage.setItem('meso.v1', JSON.stringify({v:1,points:0,books:[${JSON.stringify(book)}]}))`

const tests = {
  // Split into parts that run side by side.
  ...Object.fromEntries([0, 1, 2, 3, 4].map(k => [`learns lessons ${2 * k + 1} and ${2 * k + 2}`, () => learn(mathsStart.slice(2 * k, 2 * k + 2))])),
  // Two lessons of every subject; the unit tests check the text of all of them.
  ...Object.fromEntries([0, 1, 2, 3, 4].map(k => [`learns the other subjects, part ${k + 1}`, () => learn(subjects.slice(3 * k, 3 * k + 3).flatMap(s => { const own = lessons.filter(l => l.subject === s.id); return [own.at(-1), own.at(-3)] }))])),
  async 'fails a quiz, then improves; survives reload and day change'() {
    const p = await open({ hash: 'ekuacionet' }), l = lessons.find(x => x.id === 'ekuacionet')
    await p.getByText('Fillo kuizin').click(); await quiz(p, l, false)
    await p.getByText('0 nga 6 të sakta').waitFor(); is(await p.locator('.review li').count(), 6, 'review')
    await btn(p, 'Provo përsëri').click(); await quiz(p, l, true)
    await p.getByText('6 nga 6 të sakta').waitFor(); is((await saved(p)).points, 80, 'points')
    await p.reload(); await p.goto(url + '#'); await p.getByText('1 ditë radhazi').waitFor()
    await p.goto(url + '#debug'); await btn(p, 'Skip to next day').click(); await btn(p, 'Skip to next day').click()
    await p.goto(url + '#'); await p.getByText('Mëso pak çdo ditë').waitFor()
    await close(p)
  },
  async 'photo: whole journey'() {
    const p = await open({ hash: 'foto' })
    await p.locator('#gallery').setInputFiles(await picture(p, 4000, 2000))
    await btn(p, 'Rrotulloje').click()
    const b = await p.locator('.crop').boundingBox()
    await p.mouse.move(b.x + 5, b.y + 5); await p.mouse.down(); await p.mouse.move(b.x + b.width - 5, b.y + b.height / 2, { steps: 4 }); await p.mouse.up()
    await p.locator('.crop i').waitFor()
    await p.screenshot({ path: 'e2e/shots/crop.png' })
    await btn(p, 'Lexoje foton').dblclick().catch(() => {})
    await p.getByText('Gjeta 2 ushtrime').waitFor()
    let calls = await p.evaluate(() => window.calls)
    is(calls.length, 1, 'a double tap sends once'); is(calls[0].type, 'image/jpeg', 'type'); ok(Math.max(calls[0].w, calls[0].h) <= 2200, 'shrunk'); is(calls[0].tier, 'default', 'tier')
    await btn(p, 'Po, vazhdo').click(); await p.getByText('Hapi A').waitFor()
    is(await p.locator('.steps li').count(), 1, 'one step first')
    is(await p.evaluate(() => [window.hacked ?? 0, document.querySelectorAll('main img').length]), [0, 0], 'AI text is never run as HTML')
    await btn(p, 'Nuk e kuptoj këtë hap').click(); await p.getByText('Shpjegim më i thjeshtë.').waitFor()
    // Looking at a lesson keeps the explanation.
    await p.locator('nav a').nth(1).click(); await p.getByRole('link', { name: 'Foto', exact: true }).click(); await p.getByText('Hapi A').waitFor()
    await btn(p, 'Hapi tjetër').click(); await p.getByText('makinën llogaritëse').waitFor()
    await btn(p, 'Ushtrime të ngjashme').click(); await p.locator('#extra-0').fill('4'); await btn(p, 'Kontrollo').click(); await p.getByText('Saktë!').waitFor()
    await btn(p, 'Kjo është gabim').click(); await p.getByText('Raporti u ruajt').waitFor()
    await p.screenshot({ path: 'e2e/shots/solution.png', fullPage: true })
    await btn(p, 'Ushtrim i ri').click(); await p.getByText('mbetur 4').waitFor()
    await p.locator('fieldset .lesson').click(); is(await p.locator('.steps li').count(), 2, 'history shows all steps')
    ok(!JSON.stringify(await saved(p)).includes('base64'), 'no photo is stored')
    await close(p)
  },
  async 'photo: hint, check my work, daily limit'() {
    const p = await open({ hash: 'foto' })
    for (let i = 0; i < 5; i++) {
      await p.locator('#ask').fill('2x + 4 = 10')
      if (i === 0) await p.getByRole('radio', { name: 'Vetëm një ndihmë' }).click()
      if (i === 1) await p.getByRole('radio', { name: 'Kontrollo punën time' }).click()
      await btn(p, 'Vazhdo').click(); await btn(p, 'Po, vazhdo').click(); await p.locator('.task').waitFor()
      if (i === 0) { is(await p.locator('.steps li').count(), 0, 'hint shows no step'); await p.getByText('Hiq numrin 4.').waitFor() }
      if (i === 1) await p.getByText('Ka një gabim').waitFor()
      await btn(p, 'Ushtrim i ri').click()
    }
    const before = await p.evaluate(() => window.calls.length)
    await ask(p); await p.getByRole('alert').getByText('I përdore').waitFor()
    is(await p.evaluate(() => window.calls.length), before, 'nothing is sent after the limit')
    await close(p)
  },
  async 'photo: AI trouble'() {
    const p = await open({ hash: 'foto' }), set = m => p.evaluate(m => { window.mode = m; window.calls = [] }, m)
    for (const [m, text] of [['busy', 'shumë punë'], ['denied', 'lejen tënde'], ['cut', 'u ndërpre']]) { await set(m); await ask(p); await p.getByRole('alert').getByText(text).waitFor() }
    is(await p.evaluate(() => window.calls.length), 2, 'a cut answer is retried once only')
    await set('hang'); await ask(p); await btn(p, 'Ndalo').click(); await p.locator('.busy').waitFor({ state: 'detached' })
    is(await p.locator('#ask').inputValue(), 'Zgjidh 2x + 4 = 10', 'typed text is kept')
    await set('danger'); await ask(p); await p.getByText('Nuk je vetëm').waitFor(); await btn(p, 'Kthehu').click()
    await set('ok'); await ask(p); await p.getByText('A e lexova').waitFor(); await set('mismatch'); await btn(p, 'Po, vazhdo').click()
    await btn(p, 'Trego të gjitha').click(); await p.getByText('nxori rezultat tjetër').waitFor()
    is(await p.evaluate(() => window.calls.length), 2, 'solved again once')
    is((await saved(p)).usage.photos, 1, 'only finished explanations count')
    await close(p)
  },
  async 'photo: bad files and no connection'() {
    const p = await open({ hash: 'foto' })
    const give = async (name, mimeType, buffer, text) => { await p.locator('#gallery').setInputFiles({ name, mimeType, buffer }); await p.getByRole('alert').getByText(text).waitFor() }
    await give('a.pdf', 'application/pdf', Buffer.from('x'), 'nuk hapet këtu'); await give('a.jpg', 'image/jpeg', Buffer.from('not a photo'), 'nuk u hap'); await give('b.jpg', 'image/jpeg', Buffer.alloc(0), 'nuk u hap')
    await p.context().setOffline(true); await ask(p); await p.getByRole('alert').getByText('Nuk ke internet').waitFor()
    await close(p)
  },
  async 'debug switches and the example AI'() {
    const p = await open({ ai: false, hash: 'foto' })
    await ask(p); await p.getByText('nuk është i lidhur').waitFor(); await btn(p, 'Provo me shembull').click()
    await btn(p, 'Vazhdo').click(); await btn(p, 'Po, vazhdo').click(); await p.getByText('shembull i ruajtur').waitFor()
    is((await saved(p)).history, [], 'examples are not saved as real work')
    for (const [k, text] of [['offline', 'Nuk ke internet'], ['down', 'nuk po përgjigjet'], ['cut', 'nuk ishte e plotë|u ndërpre'], ['blurry', 'nuk lexohet mirë'], ['limit', 'I përdore']]) {
      await p.goto(url + '#debug'); await btn(p, 'Turn everything off').click(); await p.locator('#d-practice').check(); await p.locator('#d-' + k).check()
      await p.goto(url + '#foto'); if (await btn(p, 'Ushtrim i ri').isVisible()) await btn(p, 'Ushtrim i ri').click()
      if (k === 'blurry') { await p.locator('#gallery').setInputFiles(await picture(p, 600, 400)); await btn(p, 'Lexoje foton').click() } else await ask(p)
      await p.getByRole('alert').getByText(new RegExp(text)).waitFor()
      if (k === 'blurry') await btn(p, 'Foto tjetër').click()
    }
    await p.goto(url + '#debug'); await btn(p, 'Check all lessons now').click(); await p.getByText(`All ${lessons.length} lessons and ${lessons.reduce((a, l) => a + l.quiz.length + l.hard.length, 0)} questions passed`).waitFor()
    await close(p)
  },
  async 'damaged, blocked and deleted storage'() {
    let p = await open({ init: () => localStorage.setItem('meso.v1', '{"points":"x","lessons":[1],"history":[{}],"days":7') }); await p.getByText('0 pikë · ').waitFor(); await close(p)
    p = await open({ init: () => { Storage.prototype.setItem = () => { throw new Error('full') }; Storage.prototype.getItem = () => { throw new Error('blocked') } }, hash: 'cilesimet' })
    await p.getByRole('radio', { name: 'Klasa 8' }).click(); await p.getByText('nuk po e ruan').waitFor(); await close(p)
    p = await open({ hash: 'cilesimet' }); await p.getByRole('radio', { name: 'Klasa 8' }).click(); is((await saved(p)).grade, 8, 'grade')
    await btn(p, 'Fshi të gjitha të dhënat').click(); await btn(p, 'Po, fshiji').click(); is(await saved(p), null, 'deleted'); await close(p)
  },
  async 'works inside a locked-down frame, as on the published page'() {
    const p = await open({ ai: false })
    await p.setContent(`<iframe sandbox="allow-scripts" src="${url}#perqindja" style="width:380px;height:800px"></iframe>`)
    const f = p.frameLocator('iframe'); await f.getByRole('heading', { level: 1 }).waitFor(); await f.getByText('Fillo kuizin').click(); await f.getByText('Pyetja 1 nga 6').waitFor()
    await close(p)
  },
  async 'exam: answer, leave, come back, hand in'() {
    const p = await open({ hash: 'provim-matura-histori' })
    await btn(p, 'Fillo provimin').click(); await p.getByText('Pyetja 1 nga 15').waitFor()
    const run = (await saved(p)).running, qs = run.keys.map(question)
    is(run.end - run.start, 30 * 60000, 'half an hour')
    for (let i = 0; i < 15; i++) {
      if (i === 5) { await p.goto(url + '#mesimet'); await p.reload(); await p.goto(url + '#provimet'); await p.getByRole('link', { name: 'Vazhdo provimin' }).click(); await p.getByRole('button', { name: 'Pyetja 6', exact: true }).click(); is(await p.locator('.dots .full').count(), 4, 'answers kept') }
      if (i !== 3) await fill(p, qs[i], i !== 2, '#exam-answer'); else if (qs[i].type === 'choice') is(await p.locator('.options [aria-checked=true]').count(), 0, 'nothing chosen yet')
      ok(!(await p.locator('.verdict').count()), 'no result during the exam')
      if (i < 14) await btn(p, 'Përpara').click()
    }
    await p.screenshot({ path: 'e2e/shots/exam.png', fullPage: true })
    await btn(p, 'Dorëzo').click(); await p.getByText('Ke ende 1 pyetje').waitFor(); await btn(p, 'Po, dorëzoje').click()
    await p.getByText('13 nga 15 të sakta').waitFor(); is(await p.locator('.review li').count(), 2, 'review')
    await p.screenshot({ path: 'e2e/shots/result.png', fullPage: true })
    const s = await saved(p); is([s.running, s.exams.length, s.points, s.streak], [null, 1, 65, 1], 'saved result')
    await p.goto(url + '#perparimi'); await p.getByText('Histori, Matura: 87%').waitFor()
    await close(p)
  },
  // One new and one extended lesson of every subject that has the deeper layer.
  ...Object.fromEntries([0, 1, 2, 3, 4].map(k => [`deeper layer and Sfida, part ${k + 1}`, () => deeper(subjects.slice(3 * k, 3 * k + 3).flatMap(s => { const own = lessons.filter(l => l.subject === s.id && l.hard.length); return [own.find(l => l.high), own.find(l => !l.high)].filter(Boolean) }))])),
  async 'exam: the hard size'() {
    const p = await open({ hash: 'provim-matura-fizike' })
    is(await p.locator('.modes button').count(), 3, 'three sizes'); await p.screenshot({ path: 'e2e/shots/sizes.png', fullPage: true })
    await p.getByRole('radio', { name: /I vështirë/ }).click(); await btn(p, 'Fillo provimin').click(); await p.getByText('Pyetja 1 nga 20').waitFor()
    const run = (await saved(p)).running; is(run.end - run.start, 120 * 60000, 'two hours'); ok(run.keys.filter(k => k.startsWith('h:')).length >= 16, 'mostly hard questions')
    await fill(p, question(run.keys.find(k => k === run.keys[0])), true, '#exam-answer')
    await btn(p, 'Dorëzo provimin').click(); await btn(p, 'Po, dorëzoje').click(); await p.getByText('1 nga 20 të sakta').waitFor()
    await close(p)
  },
  async 'exam: time runs out, full size, damaged exam'() {
    let p = await open({ hash: 'provim-pkab-matematike' })
    await p.getByRole('radio', { name: /I plotë/ }).click(); await btn(p, 'Fillo provimin').click(); await p.getByText('Pyetja 1 nga 25').waitFor()
    const run = (await saved(p)).running; ok(run.keys.some(k => k.startsWith('g:')), 'has exercises with new numbers')
    await p.goto(url + '#debug'); await btn(p, 'End in 3 s').click(); await p.goto(url + '#provim-pkab-matematike'); await p.getByText('Pyetja 1 nga 25').waitFor()
    await p.getByText('Koha mbaroi').waitFor(); await p.getByText('0 nga 25 të sakta').waitFor(); is((await saved(p)).streak, 0, 'an empty exam is not a learning day')
    await btn(p, 'Provim i ri').click(); await btn(p, 'Fillo provimin').click(); await p.goto(url + '#provim-matura-kimi'); await p.getByText('Ke të hapur edhe provimin').waitFor(); await close(p)
    p = await open({ hash: 'provim-matura-kimi', init: () => localStorage.setItem('meso.v1', JSON.stringify({ v: 1, running: { id: 'matura-kimi', start: Date.now(), end: Date.now() + 1e6, keys: ['l:gone:1'], answers: [''] } })) })
    await btn(p, 'Fillo provimin').waitFor(); is((await saved(p)).running, null, 'broken exam is put away'); await close(p)
  },
  async 'endless exercises and the daily quiz'() {
    const p = await open({ hash: 'ushtrime' })
    await btn(p, 'Ligji i Omit').click()
    for (let i = 0; i < 4; i++) { await p.locator('#practice-answer').fill('98765'); await btn(p, 'Kontrollo').click(); await p.locator('.verdict.bad').waitFor(); await btn(p, 'Tjetrin').click() }
    is((await saved(p)).practice, { right: 0, total: 4 }, 'practice counted')
    await p.goto(url + '#kuizi-i-dites')
    for (let i = 0; i < 5; i++) {
      const text = (await p.locator('.quiz h2').innerText()).replace(/\s/g, ''), q = lessons.flatMap(l => l.quiz).find(q => q.q.replace(/[{}*\s]|(?<=\{[^}]*)\//g, '') === text)
      ok(q, 'finds question ' + text); await fill(p, q, true); await btn(p, 'Kontrollo').click(); await p.locator('.verdict.good').waitFor(); await p.locator('.verdict button').click()
    }
    await p.getByText('Të gjitha saktë!').waitFor(); await p.goto(url + '#'); await p.getByText('5 nga 5').waitFor()
    await p.goto(url + '#kuizi-i-dites'); await p.getByText('E bëre për sot: 5 nga 5').waitFor()
    await p.goto(url + '#debug'); await btn(p, 'Skip to next day').click(); await p.goto(url + '#kuizi-i-dites'); await p.getByText('Pyetja 1 nga 5').waitFor()
    await close(p)
  },
  async 'essay: draft is kept, advice arrives, trouble is explained'() {
    const p = await open({ hash: 'ese' })
    ok(await btn(p, 'Kërko këshilla').isDisabled(), 'needs enough words')
    await p.locator('#essay').fill('Besa është fjala e dhënë. '.repeat(12)); await p.getByText('60 fjalë').waitFor(); await p.reload()
    is((await p.locator('#essay').inputValue()).length, 312, 'draft kept')
    await p.evaluate(() => { window.mode = 'busy' }); await btn(p, 'Kërko këshilla').click(); await p.getByRole('alert').getByText('shumë punë').waitFor()
    await p.evaluate(() => { window.mode = 'ok' }); await btn(p, 'Kërko këshilla').click(); await p.getByText('Shto një shembull.').waitFor()
    is((await saved(p)).usage.photos, 1, 'counts once'); await btn(p, 'Temë tjetër').click(); is((await saved(p)).essay.topic, 1, 'topic'); await close(p)
  },
  async 'subject page: grade filter and next lesson'() {
    const p = await open({ hash: 'mesimet' })
    await p.getByRole('link', { name: /^Kimi/ }).click(); await p.getByRole('heading', { name: 'Kimi', level: 1 }).waitFor()
    await p.getByRole('link', { name: 'Më e rëndësishmja' }).waitFor(); const all = await p.locator('.lesson').count(); is(all, lessons.filter(l => l.subject === 'kimi').length, 'all chemistry lessons')
    await p.getByRole('radio', { name: 'Klasa 8' }).click(); is(await p.locator('.lesson').count(), lessons.filter(l => l.subject === 'kimi' && l.grade === 8).length, 'grade 8')
    await close(p)
  },
  async 'flashcards: a session, the pauses, coming back'() {
    const p = await open({ hash: 'kartela-k-kimi' })
    await btn(p, 'Trego përgjigjen').click(); await btn(p, 'S’e dija përsëri tani').click()
    // The unknown card returns after three others; keys 1 to 3 work as well.
    for (let i = 0; i < 15; i++) { await btn(p, 'Trego përgjigjen').press('Enter'); await p.locator('.rate').waitFor(); if (i === 1) await p.locator('.rate button').nth(1).click(); else await p.keyboard.press('3') }
    await p.getByText('14/15').waitFor(); let s = await saved(p)
    is(Object.keys(s.cards).length, 15, 'cards saved'); is([s.points, s.streak], [14, 1], 'points and learning day')
    await btn(p, 'Edhe 15 kartela').click(); await p.getByText('1 nga 15').waitFor()
    await p.goto(url + '#kartela-sot'); await p.getByText('Asnjë kartelë nuk pret sot').waitFor()
    await p.goto(url + '#debug'); await btn(p, 'Skip to next day').click(); await p.goto(url + '#'); await p.getByText('15 kartela për të përsëritur').click()
    await p.getByRole('heading', { name: 'Kartelat për sot' }).waitFor(); await p.getByText('1 nga 15').waitFor()
    await p.goto(url + '#kartela-l-moli'); await btn(p, 'Trego përgjigjen').waitFor()
    await p.goto(url + '#kartela-k-nuk-ka'); await p.getByText('nuk gjendet').waitFor(); await close(p)
  },
  async 'own flashcards'() {
    const p = await open({ hash: 'kartelat-e-mia' })
    for (const [a, b] of [['Kryeqyteti i Kosovës', 'Prishtina'], ['<b>x</b>', '2 < 3']]) { await p.locator('#front').fill(a); await p.locator('#back').fill(b); await btn(p, 'Shto kartelën').click() }
    is(await p.locator('.facts li').count(), 2, 'two cards'); await p.getByText('<b>x</b>', { exact: true }).waitFor()
    await p.reload(); await p.getByRole('link', { name: 'Ushtroji' }).click()
    for (let i = 0; i < 2; i++) { await btn(p, 'Trego përgjigjen').click(); await p.locator('.rate .yes').click() }
    await p.getByText('I dije të gjitha!').waitFor(); await p.goto(url + '#kartelat-e-mia'); await btn(p, 'Fshi kartelën <b>x</b>').click()
    const s = await saved(p); is([s.own.length, Object.keys(s.cards).length], [1, 1], 'deleted with its memory'); await close(p)
  },
  async 'own quiz and the list of mistakes'() {
    const p = await open({ hash: 'kuizi-im' })
    const q = async good => { const t = (await p.locator('.quiz h2').innerText()).replace(/\s/g, ''), x = lessons.flatMap(l => [...l.quiz, ...l.hard]).filter(q => q.q.replace(/[{}*\s]|(?<=\{[^}]*)\//g, '') === t); ok(x.length, 'finds ' + t); const o = await p.locator('.options button').allInnerTexts(); const hit = x.find(q => q.type !== 'choice' || q.options.length === o.length && q.options.every((v, i) => v.replace(/[{}*/\s]/g, '') === o[i].replace(/[/\s]/g, ''))) ?? x[0]; await fill(p, hit, good); await btn(p, 'Kontrollo').click(); await p.locator(good ? '.verdict.good' : '.verdict.bad').waitFor(); await p.locator('.verdict button').click() }
    await btn(p, 'Histori').click(); await p.getByRole('radio', { name: 'Mesjeta' }).click(); await p.getByRole('radio', { name: '5', exact: true }).click()
    const from = n => p.getByRole('radio', { name: n }).click(); await from('Që kam provuar'); await p.getByText('nuk ka pyetje').waitFor(); ok(await btn(p, 'Fillo kuizin').isDisabled(), 'nothing to ask'); await from('Nga të gjitha')
    await btn(p, 'Fillo kuizin (5 pyetje)').click(); for (let i = 0; i < 5; i++) await q(i > 1)
    await p.getByText('3/5').waitFor(); let s = await saved(p); is([s.mistakes.length, s.points], [2, 6], 'two mistakes kept')
    await p.goto(url + '#'); await p.getByText('2 pyetje për t’u ndrequr').click(); await btn(p, 'Ushtro 2 pyetje').click(); await q(true); await q(false)
    await p.getByText('1/2').waitFor(); is((await saved(p)).mistakes.length, 1, 'the right one is gone')
    await btn(p, 'Edhe 1 pyetje').click(); await q(true); await p.getByText('1/1').waitFor(); is((await saved(p)).mistakes, [], 'all done')
    await p.goto(url + '#mesimet'); await p.goto(url + '#gabimet'); await p.getByText('Asnjë gabim në listë').waitFor(); await close(p)
  },
  async 'most important facts: read, hide, open'() {
    const p = await open({ hash: 'perserit' }); is(await p.locator('.tile').count(), 13 + subjects.length, 'tools and subjects')
    await p.getByRole('link', { name: /^Fizikë/ }).click(); await p.getByText('Ligji i dytë i Njutonit').waitFor(); await p.getByText('F = m × a', { exact: true }).waitFor()
    await btn(p, 'Fshih përgjigjet').click(); is(await p.getByText('F = m × a', { exact: true }).count(), 0, 'hidden')
    await btn(p, 'Trego përgjigjen: Ligji i dytë i Njutonit').click(); await p.getByText('F = m × a', { exact: true }).waitFor(); is(await p.locator('.facts span:not(.frac):not(.frac span)').count(), 1, 'only one is open')
    await p.locator('summary').first().click(); await p.locator('.ruleof').first().waitFor(); is(await p.locator('.ruleof').count(), lessons.filter(l => l.subject === 'fizike').length, 'all rules'); await close(p)
  },
  async 'games: 60 seconds and pairs'() {
    const p = await open({ hash: 'shpejt', init: () => { const now = Date.now; window.skip = 0; Date.now = () => now() + window.skip } })
    await btn(p, 'Fillo').click(); for (let i = 0; i < 12; i++) await btn(p, i % 2 ? 'Saktë' : 'Gabim').click()
    await p.evaluate(() => { window.skip = 61000 }); await p.locator('.end').waitFor(); let s = await saved(p); is(s.games.sprint, Number(await p.locator('.score').innerText()), 'record'); await btn(p, 'Luaj përsëri').click(); await p.locator('.claim').waitFor()
    await p.goto(url + '#ciftet'); await btn(p, 'Histori').click(); is(await p.locator('.board button').count(), 12, 'twelve tiles')
    const facts = Object.fromEntries(text('src/content/kartela/histori.txt').split(/\r?\n/).filter(l => l.includes(' => ')).map(l => l.split(' => '))), t = await p.locator('.board button').allInnerTexts()
    const fronts = t.filter(x => facts[x]), other = facts[fronts[1]]
    await p.locator('.board button').nth(t.indexOf(fronts[0])).click(); await p.locator('.board button').nth(t.indexOf(other)).click(); is(await p.locator('.board .no').count(), 2, 'a wrong pair is shown')
    for (const f of fronts) { await p.locator('.board button').nth(t.indexOf(f)).click(); await p.locator('.board button').nth(t.indexOf(facts[f])).click() }
    await p.getByText('1 gabim.').waitFor(); ok((await saved(p)).games.pairs > 0, 'time saved'); await close(p)
  },
  async 'plan until the exam'() {
    const p = await open({ hash: 'plani' }), d = new Date(Date.now() + 30 * 864e5), iso = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
    ok(await btn(p, 'Bëj planin').isDisabled(), 'needs a date'); await p.locator('#which').selectOption('matura-histori'); await p.locator('#when').fill(iso); await btn(p, 'Bëj planin').click()
    await p.getByRole('heading', { name: 'Histori, Matura' }).waitFor(); await p.getByText('30ditë deri në provim').waitFor(); const a = (await saved(p)).plan.ids; ok(a.length > 0, 'lessons for today'); is(await p.locator('.lesson').count(), a.length + 2, 'rows')
    await p.goto(url + '#debug'); await btn(p, 'Skip to next day').click(); await p.goto(url + '#plani'); await p.getByText('29ditë').waitFor(); is((await saved(p)).plan.ids, a, 'missed lessons stay')
    await p.goto(url + '#'); await p.getByText('Plani i sotëm').waitFor(); await p.goto(url + '#plani'); await btn(p, 'Hiqe planin').click(); is((await saved(p)).plan, null, 'removed'); await close(p)
  },
  async 'book: text becomes a material with cards'() {
    const p = await open({ hash: 'nga-shenimet' }), notes = 'Vullkani është një vend ku magma del nga thellësia e Tokës dhe ftohet në sipërfaqe si lavë.', read = btn(p, 'Lexoje tekstin')
    ok(await read.isDisabled(), 'needs text'); await p.locator('#notes').fill(notes)
    await p.evaluate(() => { window.mode = 'busy' }); await read.click(); await p.getByRole('alert').getByText('shumë punë').waitFor(); is(await p.locator('#notes').inputValue(), notes, 'text is kept')
    await p.evaluate(() => { window.mode = 'danger' }); await read.click(); await p.getByText('Nuk je vetëm').waitFor(); await btn(p, 'Kthehu').click()
    await p.evaluate(() => { window.mode = 'hang' }); await read.click(); await btn(p, 'Ndalo').click(); await p.evaluate(() => { window.mode = 'ok' }); await read.click()
    await p.getByRole('heading', { name: 'Lufta e Trojës' }).waitFor(); is((await saved(p)).books[0].text, notes, 'own text is kept word for word')
    await p.getByRole('link', { name: /^Kartela/ }).click(); await btn(p, 'Bëji kartelat').click(); await p.getByText('4 kartela gati').waitFor(); await p.getByRole('link', { name: 'Shiko listën' }).click()
    await p.getByRole('heading', { name: 'Vullkanet' }).waitFor(); is(await p.locator('.rule li').count(), 2, 'points')
    await btn(p, 'Kuiz me 3 pyetje').click(); for (let i = 0; i < 3; i++) { await p.getByRole('radio', { name: 'E drejta' }).click(); await btn(p, 'Kontrollo').click(); await p.locator('.verdict.good button').click() }
    await p.getByText('3/3').waitFor(); await p.getByRole('link', { name: 'Kartelat', exact: true }).click(); for (let i = 0; i < 4; i++) { await btn(p, 'Trego përgjigjen').click(); await p.locator('.rate .yes').click() }
    const s = await saved(p); is([s.sets.length, s.usage.photos, s.usage.followups, Object.keys(s.cards).length], [1, 1, 1, 4], 'saved and counted')
    await p.goto(url + '#set-' + s.sets[0].id); await btn(p, 'Fshije materialin').click(); await btn(p, 'Po, fshije').click(); await p.getByRole('heading', { name: 'Përsërit', level: 1 }).waitFor(); let z = await saved(p); is([z.sets.length, z.cards, z.books.length], [0, {}, 1], 'cards deleted')
    await p.goto(url + '#libri-' + s.books[0].id); await btn(p, 'Fshije materialin').click(); await btn(p, 'Po, fshije').click(); await p.getByRole('heading', { name: 'Nga libri im' }).waitFor(); is((await saved(p)).books.length, 0, 'material deleted'); await close(p)
  },
  async 'book: photos of pages'() {
    const p = await open({ hash: 'libri' }), pic = await picture(p, 3000, 2000), bad = { name: 'keq.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('jo foto') }
    await p.locator('#book-files').setInputFiles([pic, bad, pic, pic]); await p.getByRole('alert').getByText('Fotoja nuk u hap').waitFor(); is(await p.locator('.thumbs img').count(), 3, 'good photos stay')
    const size = () => p.locator('.thumbs img').first().evaluate(async i => { await i.decode(); return [i.naturalWidth, i.naturalHeight] }), [w, h] = await size(); await btn(p, 'Rrotullo faqen 1').click(); await p.waitForFunction(() => { const i = document.querySelector('.thumbs img'); return i.naturalHeight > i.naturalWidth }); is(await size(), [h, w], 'turned')
    await p.goto(url + '#mesimet'); await p.goto(url + '#libri'); is(await p.locator('.thumbs img').count(), 3, 'photos survive a look at a lesson')
    await btn(p, 'Hiq faqen 3').click(); await p.locator('#book-camera').setInputFiles(pic); await p.locator('.thumbs img').nth(2).waitFor(); await p.locator('#book-files').setInputFiles(pic); await p.getByRole('heading', { name: '4 faqe nga 10' }).waitFor()
    await p.screenshot({ path: 'e2e/shots/libri-foto.png', fullPage: true }); await btn(p, 'Lexo 4 faqe').dblclick().catch(() => {}); await p.getByRole('heading', { name: 'Lufta e Trojës1' }).waitFor()
    const calls = await p.evaluate(() => window.calls), s = await saved(p); is(calls.map(c => c.images).sort(), [1, 3], 'groups of three, once'); ok(calls.every(c => c.type === 'image/jpeg' && Math.max(c.w, c.h) <= 2200), 'shrunk')
    is([s.books[0].pages, s.usage.photos], [4, 1], 'one reading is counted'); ok(!/base64|blob:/.test(JSON.stringify(s)), 'no photo is stored')
    // An exercise of the page goes to the photo helper.
    await p.getByRole('link', { name: /^Zgjidhe me hapa: Pse/ }).click(); is(await p.locator('#ask').inputValue(), 'Pse nisi lufta?', 'exercise is handed over')
    await p.goto(url + '#libri'); await p.locator('#book-files').setInputFiles(pic); await p.evaluate(() => { window.mode = 'danger' }); await btn(p, 'Lexo 1 faqe').click(); await p.getByText('Nuk je vetëm').waitFor(); await close(p)
  },
  async 'book: a real PDF'() {
    const maker = await browser.newPage(); await maker.setContent(Array.from({ length: 14 }, (_, i) => `<h1 style="break-after:page;font-size:90px">Faqja ${i + 1}</h1>`).join('')); const buffer = await maker.pdf({ format: 'A4' }); await maker.close()
    const p = await open({ hash: 'libri' }), pdf = { name: 'Historia 10.pdf', mimeType: 'application/pdf', buffer }
    await p.locator('#book-files').setInputFiles({ ...pdf, buffer: Buffer.from('jo pdf') }); await p.getByRole('alert').getByText('Ky PDF nuk u hap').waitFor()
    await p.locator('#book-files').setInputFiles(pdf); await p.getByRole('heading', { name: 'Historia 10' }).waitFor()
    ok(/Ky PDF ka 1[45] faqe/.test(await p.locator('.panel').innerText()), 'number of pages'); await p.locator('#pdf-from').fill('2'); await p.locator('#pdf-to').fill('99'); await p.getByText('Merren vetëm 10 faqe: 2–11.').waitFor()
    await p.locator('#pdf-to').fill('5'); await p.getByAltText('Faqja 5 e PDF-së').waitFor(); await p.getByAltText('Faqja 2 e PDF-së').waitFor(); await p.screenshot({ path: 'e2e/shots/libri-pdf.png', fullPage: true })
    await btn(p, 'Merr 4 faqe').click(); await p.getByRole('heading', { name: '4 faqe nga 10' }).waitFor()
    const dark = await p.locator('.thumbs img').first().evaluate(async i => { await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] < 100) n++; return [c.height, n > 500] }); is(dark, [2200, true], 'the page is really drawn')
    await btn(p, 'Lexo 4 faqe').click(); await p.getByRole('heading', { name: 'Lufta e Trojës1' }).waitFor(); is((await saved(p)).books[0].pages, 4, 'pages'); await close(p)
  },
  /** Scans are often packed as JPEG 2000 (page 1) or JBIG2 (page 2). Both pages show the same frame with bars. */
  async 'book: a scanned PDF'() {
    const p = await open({ hash: 'libri' }); await p.locator('#book-files').setInputFiles('e2e/scan.pdf'); await btn(p, 'Merr 2 faqe').click(); await p.getByRole('heading', { name: '2 faqe nga 10' }).waitFor()
    const black = await p.locator('.thumbs img').evaluateAll(l => Promise.all(l.map(async i => { await i.decode(); const c = document.createElement('canvas'); c.width = 40; c.height = 56; const g = c.getContext('2d'); g.drawImage(i, 0, 0, 40, 56); const at = (x, y) => g.getImageData(x, y, 1, 1).data[0] < 128; return [at(2, 28), at(37, 28), at(20, 2), at(20, 6), at(20, 10), at(8, 44)] })))
    await p.screenshot({ path: 'e2e/shots/libri-scan.png', fullPage: true }); for (const b of black) is(b.slice(0, 4), [true, true, true, false], 'the frame is drawn'); is(black[0], black[1], 'both pages look the same'); await close(p)
  },
  async 'book: PDF reader cannot be loaded'() {
    const p = await open({ hash: 'libri' }); await p.route('**/pdf/*', r => r.abort()); await p.locator('#book-files').setInputFiles({ name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') }); await p.getByRole('alert').getByText('Lexuesi i PDF-ve nuk u ngarkua').waitFor(); await close(p)
  },
  async 'book: explanation, map, notes and tricks'() {
    const p = await open({ hash: 'libri-b', init: withBook }), at = async t => { await p.goto(url + '#libri-b-' + t); await p.locator('main h1').waitFor() }
    await p.getByRole('radio', { name: 'Kam provim nesër' }).click(); is(await p.locator('.path li').count(), 4, 'four steps'); await p.screenshot({ path: 'e2e/shots/libri-b.png', fullPage: true })
    await at('shpjego'); await p.getByRole('radio', { name: 'Shumë thjesht' }).click(); await p.evaluate(() => { window.mode = 'busy' }); await btn(p, 'Shpjegoma').click(); await p.getByRole('alert').getByText('shumë punë').waitFor(); await p.evaluate(() => { window.mode = 'ok' }); await btn(p, 'Shpjegoma').click()
    await p.getByRole('heading', { name: 'Pjesa e 1' }).waitFor(); ok((await p.evaluate(() => window.calls.at(-1).p)).includes('ten-year-old'), 'level is sent'); await p.screenshot({ path: 'e2e/shots/libri-shpjego.png', fullPage: true })
    await p.getByRole('radio', { name: 'E drejta' }).click(); await btn(p, 'Kontrollo').click(); await btn(p, 'Pjesa tjetër').click(); await p.getByRole('heading', { name: 'Pjesa e 2' }).waitFor()
    await at('harta'); await at('shpjego'); await p.getByRole('heading', { name: 'Pjesa e 2' }).waitFor(); await p.getByRole('radio', { name: 'E drejta' }).click(); await btn(p, 'Kontrollo').click(); await btn(p, 'Mbarova').click(); await p.getByText('E kalove të gjithë temën').waitFor(); ok((await saved(p)).points > 0, 'points')
    await at('harta'); await btn(p, 'Bëje hartën').click(); await p.getByRole('heading', { name: 'Troja' }).waitFor(); is(await p.locator('.map li li').count(), 6, 'ideas'); await p.screenshot({ path: 'e2e/shots/libri-harta.png', fullPage: true }); await btn(p, 'Mbylli dhe kujtoji vetë').click(); is(await p.locator('.map li li').count(), 0, 'closed'); await btn(p, 'Rrjedha').click(); is(await p.locator('.map li li').count(), 2, 'one open')
    await at('kornell'); await btn(p, 'Bëji shënimet').click(); await p.getByText('Shënimi 2').waitFor(); await btn(p, 'Fshih shënimet').click(); is(await p.getByText('Shënimi 2').count(), 0, 'covered'); await btn(p, 'Trego: Pyetja 2').click(); await p.getByText('Shënimi 2').waitFor()
    await at('truke'); await btn(p, 'Më jep truke').click(); await p.getByText('Dhjetë gishta').waitFor()
    await p.reload(); await p.getByText('Dhjetë gishta').waitFor(); const s = await saved(p); is([s.books[0].done, s.usage.followups], [['shpjego', 'harta', 'kornell', 'truke'], 4], 'done and counted'); await close(p)
  },
  async 'book: quiz and exam'() {
    const p = await open({ hash: 'libri-b-kuiz', init: withBook }); await p.getByRole('radio', { name: '5', exact: true }).click(); await p.getByRole('radio', { name: 'I vështirë' }).click(); await btn(p, 'Bëje kuizin').click(); await btn(p, 'Fillo kuizin').click()
    ok(/exactly 5 questions[^]*hard/.test(await p.evaluate(() => window.calls[0].p)), 'wish is sent')
    for (let i = 0; i < 5; i++) { await p.getByRole('radio', { name: i ? 'E drejta' : 'Tjetra' }).click(); await btn(p, 'Kontrollo').click(); await p.locator('.verdict button').first().click() }
    await p.getByText('4/5').waitFor(); is(await p.locator('.review li').count(), 1, 'the mistake'); is((await saved(p)).points, 8, 'points once'); await btn(p, 'Vazhdo').click(); await p.getByText('4 nga 5').waitFor()
    await p.goto(url + '#libri-b-provim'); await btn(p, 'Bëje provimin').click(); await btn(p, 'Fillo provimin').click(); await p.getByRole('timer').waitFor(); is(await p.locator('.paper li').count(), 5, 'all questions on one paper')
    for (let i = 0; i < 3; i++) await p.locator('.paper li').nth(i).getByRole('radio', { name: 'E drejta' }).click()
    await p.locator('#test-3').fill('10'); is(await p.locator('.verdict').count(), 0, 'no hints'); await p.screenshot({ path: 'e2e/shots/libri-provim.png', fullPage: true })
    await p.goto(url + '#mesimet'); await p.goto(url + '#libri-b-provim'); await p.getByText('4 nga 5 me përgjigje').waitFor(); await btn(p, 'Dorëzo').click(); await p.getByText('Ke ende 1 pyetje').waitFor(); await btn(p, 'Po, dorëzoje').click()
    await p.getByRole('heading', { name: 'Nota 9: 4 nga 5 të sakta' }).waitFor(); await p.getByText('pa përgjigje').waitFor(); await p.screenshot({ path: 'e2e/shots/libri-nota.png', fullPage: true })
    // The time runs out.
    await btn(p, 'Vazhdo').click(); await btn(p, 'Fillo provimin').click(); await p.getByRole('timer').waitFor(); await p.evaluate(() => { const now = Date.now; Date.now = () => now() + 3600e3 }); await p.getByText('Koha mbaroi').waitFor(); is((await saved(p)).books[0].best, { kuiz: [4, 5], provim: [4, 5] }, 'best results stay'); await close(p)
  },
  async 'book: recall, teaching and questions'() {
    const p = await open({ hash: 'libri-b-kujto', init: withBook }), mine = 'Lufta zgjati dhjetë vjet dhe në fund fituan trojanët'
    ok(await btn(p, 'Kontrolloje').isDisabled(), 'needs text'); await p.locator('#mine').fill(mine); await btn(p, 'Kontrolloje').click(); await p.getByText('Fituan grekët.').waitFor(); await p.getByText('Kali i drurit.').waitFor(); await p.screenshot({ path: 'e2e/shots/libri-kujto.png', fullPage: true })
    await btn(p, 'Provo përsëri nga e para').click(); is(await p.locator('#mine').inputValue(), '', 'from memory again')
    await p.goto(url + '#libri-b-mesues'); await p.locator('#mine').fill(mine); await btn(p, 'Kontrolloje').click(); await btn(p, 'Përmirësoje tekstin').click(); is(await p.locator('#mine').inputValue(), mine, 'text stays'); await p.evaluate(() => { window.mode = 'danger' }); await btn(p, 'Kontrolloje').click(); await p.getByText('Nuk je vetëm').waitFor(); await p.evaluate(() => { window.mode = 'ok' })
    await p.goto(url + '#libri-b-bisede'); await btn(p, 'Fillo bisedën').click(); await p.getByText('Pyetja e ndihmësit').waitFor(); await p.locator('#reply').fill('Mendoj se nisi nga një mollë'); await btn(p, 'Përgjigju').click(); await p.locator('.said').nth(1).waitFor(); ok((await p.evaluate(() => window.calls.at(-1).p)).includes('nga një mollë'), 'answer is sent')
    await btn(p, 'Nuk e di, më ndihmo').click(); await p.locator('.said').nth(2).waitFor(); await p.locator('#reply').fill('E mora vesh'); await btn(p, 'Përgjigju').click(); await btn(p, 'Bisedë e re').waitFor(); const s = await saved(p); is(s.books[0].done, ['kujto', 'mesues', 'bisede'], 'done'); ok(!JSON.stringify(s).includes('nga një mollë'), 'talk is not stored'); await close(p)
  },
  async 'book: limits, no AI and unknown material'() {
    const day = new Date().toLocaleDateString('sv'), p = await open({ hash: 'libri-b-harta', init: withBook.replace('points:0', `points:0,usage:{day:'${day}',photos:5,followups:30}`) }); await btn(p, 'Bëje hartën').click(); await p.getByRole('alert').getByText('kufirin').waitFor(); await p.goto(url + '#libri'); await p.locator('#notes').fill('fjalë '.repeat(20)); await btn(p, 'Lexoje tekstin').click(); await p.getByRole('alert').getByText('Nesër ke të reja').waitFor(); is(await p.evaluate(() => window.calls.length), 0, 'nothing is sent')
    await p.goto(url + '#libri-zzz'); await p.getByText('Ky material nuk gjendet').waitFor(); await close(p)
    const n = await open({ ai: false, hash: 'libri' }); await n.locator('#notes').fill('fjalë '.repeat(20)); await btn(n, 'Lexoje tekstin').click(); await btn(n, 'Provo me shembull').click(); await btn(n, 'Lexoje tekstin').click(); await n.getByRole('heading', { name: 'Fotosinteza' }).waitFor()
    await n.getByRole('link', { name: /^Shpjegoma/ }).first().click(); await btn(n, 'Shpjegoma').click(); await n.getByRole('heading', { name: 'Bima gatuan vetë' }).waitFor(); await close(n)
  },
  async 'asks the tutor about a lesson and a wrong answer'() {
    const p = await open({ hash: 'moli' }); await btn(p, 'Pyet ndihmësin për këtë mësim').click()
    await p.locator('#question').fill('Pse 6,02?'); await btn(p, 'Pyet').click(); await p.getByText('Përgjigjja nr. 1').waitFor(); is(await p.locator('#question').inputValue(), '', 'ready for the next')
    await btn(p, 'Shpjegoma më thjeshtë').click(); await p.getByText('Përgjigjja nr. 2').waitFor()
    const calls = await p.evaluate(() => window.calls); ok(calls[1].p.includes('Pse 6,02?') && calls[1].p.includes('Përgjigjja nr. 1'), 'remembers the talk'); is((await saved(p)).usage.followups, 2, 'counted')
    await p.evaluate(() => { window.mode = 'busy' }); await p.locator('#question').fill('Tjetër'); await btn(p, 'Pyet').click(); await p.getByRole('alert').getByText('shumë punë').waitFor(); is(await p.locator('#question').inputValue(), 'Tjetër', 'question is kept')
    await p.evaluate(() => { window.mode = 'hang' }); await btn(p, 'Pyet').click(); await btn(p, 'Ndalo').click(); await btn(p, 'Pyet').waitFor()
    await p.evaluate(() => { window.mode = 'danger' }); await btn(p, 'Pyet').click(); await p.getByText('Nuk je vetëm').waitFor(); await btn(p, 'Kthehu').click()
    await p.evaluate(() => { window.mode = 'ok' }); const l = lessons.find(l => l.id === 'moli'); await p.getByText('Fillo kuizin').click(); await fill(p, l.quiz[0], false); await btn(p, 'Kontrollo').click()
    await btn(p, 'Nuk e kuptoj, pyet ndihmësin').click(); await btn(p, 'Ku më duhet kjo?').click(); await p.locator('.ai').waitFor(); ok((await p.evaluate(() => window.calls.at(-1).p)).includes('Right answer:'), 'knows the question')
    await p.screenshot({ path: 'e2e/shots/tutor.png', fullPage: true }); await close(p)
    const q = await open({ ai: false, hash: 'moli' }); await btn(q, 'Pyet ndihmësin për këtë mësim').click(); await btn(q, 'Ku më duhet kjo?').click(); await btn(q, 'Provo me shembull').click(); await btn(q, 'Ku më duhet kjo?').click(); await q.getByText('Mendoje si një picë').waitFor(); await close(q)
  },
  async 'a quiz continues after the back button; lesson note and saved lesson'() {
    const p = await open(); await p.goto(url + '#moli'); const l = lessons.find(l => l.id === 'moli')
    const one = async (i, good) => { await fill(p, l.quiz[i], good); await btn(p, 'Kontrollo').click(); await p.locator('.verdict button').click() }
    await p.getByText('Fillo kuizin').click(); await one(0, false); await one(1, true); await p.goBack(); await p.locator('.hero').waitFor(); await p.goForward()
    await p.getByText(`Vazhdo kuizin (3 nga ${l.quiz.length})`).click(); await p.getByText(`Pyetja 3 nga ${l.quiz.length}`).waitFor(); for (let i = 2; i < l.quiz.length; i++) await one(i, true)
    await p.getByText(`${l.quiz.length - 1} nga ${l.quiz.length} të sakta`).waitFor(); await btn(p, 'Provo përsëri').click(); await p.getByText('Pyetja 1 nga').waitFor(); await one(0, true); await btn(p, 'Kthehu te mësimi').click()
    await btn(p, 'Filloje nga e para').click(); await p.getByText('Pyetja 1 nga').waitFor(); await btn(p, 'Kthehu te mësimi').click()
    await btn(p, '☆ Ruaje për më vonë').click(); await p.locator('#mynote').fill('<i>Një mol</i> është shumë!'); await p.reload(); is(await p.locator('#mynote').inputValue(), '<i>Një mol</i> është shumë!', 'note kept')
    await p.goto(url + '#perserit'); await p.getByRole('heading', { name: 'Mësimet e ruajtura' }).waitFor(); await p.getByRole('link', { name: new RegExp(l.title) }).click(); await btn(p, '★ E ruajtur').click(); await p.locator('#mynote').fill('')
    const s = await saved(p); is([s.saved, s.notes], [[], {}], 'both removed'); await close(p)
  },
  async 'copy of the progress moves to another device'() {
    const p = await open({ hash: 'kartelat-e-mia' }); await btn(p, 'Shto shumë njëherësh').click(); await p.locator('#many').fill('dog = qen\ncat = mace\npa ndarje'); await p.getByText('U lexuan 2 kartela').waitFor(); await btn(p, 'Shtoji').click(); await btn(p, 'Ndrysho kartelën cat').click(); await p.locator('#back').fill('macja'); await btn(p, 'Ruaj ndryshimin').click(); await p.getByText('macja').waitFor()
    await p.goto(url + '#cilesimet'); await p.getByRole('radio', { name: '120 pikë' }).click(); await btn(p, 'Bëj një kopje').click(); const code = await p.locator('#copy').inputValue(), a = await saved(p); await close(p)
    const q = await open({ hash: 'cilesimet' }); await q.locator('#paste').fill(code.slice(0, -20)); await q.getByRole('alert').getByText('nuk është i plotë').waitFor(); await q.locator('#paste').fill(code); await btn(q, 'Po, vendose').click(); await q.getByText('Kopja u vendos.').waitFor()
    is(await saved(q), a, 'the same on the other device'); is(a.own.map(c => c.back), ['qen', 'macja'], 'edited in place'); await q.reload(); await q.goto(url + '#kartelat-e-mia'); await q.getByText('macja').waitFor(); await close(q)
  },
  async 'time line, badges, goal and weak spots'() {
    const p = await open({ hash: 'vija-e-kohes' }), year = {}
    for (const l of text('src/content/kartela/histori.txt').split(/\r?\n/)) { const [f, b] = l.split(' => '), old = b && /(\d+) p\.e\.s\./.exec(f), m = old || (b && /\d{3,4}/.exec(f)); if (m) year[b] = old ? -m[1] : +m[0] }
    const t = (await p.locator('.options button').allInnerTexts()).sort((a, b) => year[a] - year[b]); is(t.length, 5, 'events'); await btn(p, t[4]).click(); await p.getByText('ndodhi më parë').waitFor(); for (const x of t) await btn(p, x).click()
    await p.getByText('E rendite, me 1 gabim.').waitFor(); is((await saved(p)).points, 8, 'points'); await btn(p, 'Ngjarje të reja').click(); is(await p.locator('.options button').count(), 5, 'again')
    await p.goto(url + '#'); await p.getByText('Sot: 8 nga 60 pikë').waitFor(); await p.goto(url + '#pikat-e-dobeta'); await p.getByText('Ende nuk ka pika të dobëta').waitFor()
    await p.goto(url + '#moli'); await p.getByText('Fillo kuizin').click(); await quiz(p, lessons.find(l => l.id === 'moli'), false); await p.goto(url + '#perparimi'); await p.getByRole('link', { name: 'Kuiz për pikat e dobëta' }).click(); await p.getByRole('button', { name: /^Fillo kuizin \(\d+ pyetje\)/ }).click(); await p.getByText('Pyetja 1 nga').waitFor()
    await p.goto(url + '#skenderbeu'); await p.getByText('Fillo kuizin').click(); await quiz(p, lessons.find(l => l.id === 'skenderbeu'), true); await p.goto(url + '#perparimi'); is(await p.locator('.badges .on').count(), 1, 'first badge'); await p.getByText('E arrite qëllimin e sotëm!').waitFor(); await close(p)
  },
  async 'the app stays open overnight'() {
    const p = await open({ init: () => { const D = Date; window.jump = 0; window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + window.jump) } static now() { return D.now() + window.jump } } } })
    await p.goto(url + '#kuizi-i-dites'); for (let i = 0; i < 5; i++) { const o = p.locator('.options button'); if (await o.count()) await o.first().click(); else if (await p.locator('#quiz-answer').count()) await p.locator('#quiz-answer').fill('1'); else { const n = await p.locator('.match>div:first-child button').count(); for (let k = 0; k < n; k++) await p.locator('.match>div:last-child button:not(.linked)').first().click() } await btn(p, 'Kontrollo').click(); await p.locator('.verdict button').click() }
    await p.locator('.end').waitFor(); await p.goto(url + '#mesimet'); await p.goto(url + '#kuizi-i-dites'); await p.getByText('E bëre për sot').waitFor()
    await p.evaluate(() => { window.jump = 864e5; document.dispatchEvent(new Event('visibilitychange')) }); await btn(p, 'Luaj kuizin e sotëm').click(); await p.getByText('Pyetja 1 nga 5').waitFor(); await close(p)
  },
  async 'writes the answer on a flashcard'() {
    const p = await open({ hash: 'kartela-k-histori' }); await p.getByLabel('Dua ta shkruaj përgjigjen').check(); await p.locator('#recall').fill('Mbreteresha Ilire'); await p.keyboard.press('Enter'); await p.locator('.wrote.yes').waitFor(); await p.locator('.rate .yes').click(); is(await p.locator('#recall').inputValue(), '', 'empty again'); await btn(p, 'Trego përgjigjen').click(); is(await p.locator('.wrote').count(), 0, 'nothing written')
    await p.goto(url + '#mesimet'); await p.locator('#search').fill('teuta'); await p.getByText('mbretëresha ilire').waitFor(); await close(p)
  },
  async 'search'() {
    const p = await open({ hash: 'mesimet' })
    await p.locator('#search').fill('perqindja'); await p.getByText('Numrat dhjetorë dhe përqindja').waitFor()
    await p.locator('#search').fill('qqq'); await p.getByText('Nuk gjetëm asnjë mësim').waitFor(); await close(p)
  },
  'challenge a friend: play, send, a friend plays the same': async () => {
    const p = await open({ hash: 'sfida', init: () => { window.copied = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.copied.push(t) } } }) } })
    await p.getByRole('radio', { name: 'Kimi', exact: true }).click(); await btn(p, 'Fillo sfidën').click()
    const play = async pg => { const seen = []; for (let i = 0; i < 10; i++) { seen.push(await pg.locator('.question,.quiz,main').first().innerText()); const o = pg.locator('.options button'); if (await o.count()) await o.first().click(); else if (await pg.locator('#quiz-answer').count()) await pg.locator('#quiz-answer').fill('1'); else { const n = await pg.locator('.match>div').nth(0).locator('button').count(); for (let k = 0; k < n; k++) { await pg.locator('.match>div').nth(0).locator('button').nth(k).click(); await pg.locator('.match>div').nth(1).locator('button').nth(k).click() } } await btn(pg, 'Kontrollo').click(); await pg.getByRole('button', { name: /^(Tjetra|Pyetja tjetër|Shiko rezultatin|Përfundo|Vazhdo)$/ }).first().click() } return seen }
    const mine = await play(p); const code = await p.locator('.score.code').innerText(); ok(/^\w{4}-\w{4}-\w{3}$/.test(code), 'code ' + code)
    await btn(p, 'Kopjo ftesën').click(); await p.getByText('U kopjua.').waitFor(); ok((await p.evaluate(() => window.copied[0])).includes(code), 'invitation has the code')
    const f = await open({ hash: 'sfida-' + code }); await f.getByText(/Shoku bëri \d+ nga 10/).waitFor(); await btn(f, 'Prano sfidën').click()
    is((await play(f)).map(x => x.split('\n').slice(-6).join()).length, mine.length, 'ten questions'); await f.getByText('Barazim!').waitFor(); await close(f)
    await p.reload(); await p.locator('#duel').fill('AAAA-AAAA-AAA'); await p.getByText('Ky kod nuk punon').waitFor(); await close(p)
  },
  'test for the class: groups, key, copy, print': async () => {
    const p = await open({ w: 1000, h: 900, hash: 'test-per-klasen', init: () => { window.copied = []; window.print = () => { window.printed = true }; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.copied.push(t) } } }) } })
    await p.getByRole('radio', { name: '10', exact: true }).click(); await btn(p, 'Bëj testin (10 pyetje)').click()
    is(await p.locator('.sheet').count(), 3, 'two groups and the key'); is(await p.locator('.sheet').first().locator('>ol>li').count(), 10, 'questions'); is(await p.locator('.key').count(), 2, 'keys')
    await btn(p, 'Kopjo si tekst').click(); ok((await p.evaluate(() => window.copied[0])).includes('Grupi B'), 'copied'); await btn(p, 'Printo').click(); ok(await p.evaluate(() => window.printed), 'printed')
    await p.emulateMedia({ media: 'print' }); is(await p.locator('header').isVisible(), false, 'menu on paper'); is(await btn(p, 'Printo').isVisible(), false, 'button on paper'); await p.pdf?.({ path: 'e2e/shots/test.pdf', format: 'A4' }).catch(() => {}); await close(p)
  },
  'focus timer: runs on every page, pause, end': async () => {
    const p = await open(); await p.clock.install(); await p.goto(url + '#perqendrim'); await p.getByRole('radio', { name: '15', exact: true }).click(); await btn(p, 'Fillo').click(); await p.getByText('Mëso tani').waitFor()
    await p.goto(url + '#mesimet'); await p.locator('.chip').waitFor(); await p.clock.runFor(5 * 60_000); ok(/^(9:5\d|10:0\d)$/.test(await p.locator('.chip').innerText()), 'time left ' + await p.locator('.chip').innerText())
    await p.clock.runFor(10 * 60_000 + 1000); await p.getByText('Mbaroi!').waitFor(); await p.locator('.chip').click(); await p.getByText('1 herë me përqendrim').waitFor(); await btn(p, 'Bëj pushim').click(); await p.getByRole('heading', { name: 'Pushim' }).waitFor(); await btn(p, 'Ndalo').click(); is(await p.locator('.chip').count(), 0, 'chip gone'); await close(p)
  },
  'formulas and calculator': async () => {
    const p = await open({ hash: 'formula' }), res = p.locator('.result')
    for (const [q, a] of [['√(3²+4²)', '= 5'], ['1/3', '= 0,3333333333'], ['0,1+0,2', '= 0,3'], ['2^10', '= 1024'], ['(2+3', '= 5'], ['-7', '= −7'], ['10/4', '= 2,5']]) { await p.locator('#calc').fill(q); is(await res.innerText(), a, q) }
    for (const bad of ['1/0', '5+', 'abc', '√(-1)', '))']) { await p.locator('#calc').fill(bad); await p.locator('#calc').press('Enter'); await p.getByText('Kjo nuk llogaritet').waitFor() }
    await btn(p, 'C').click(); for (const k of ['7', 'shumëzo', '8', 'baras', 'minus', '6', 'baras']) await btn(p, k).click(); is(await p.locator('#calc').inputValue(), '50', 'goes on with the result')
    await p.locator('#formula').fill('trapez'); is(await p.locator('.formulas li').count(), 1, 'found'); await p.locator('#formula').fill('qqq'); await p.getByText('Nuk gjetëm asnjë formulë').waitFor(); await close(p)
  },
  'essay: advice and ticks belong to one topic; the tutor keeps a half-written question': async () => {
    const p = await open({ hash: 'ese' }); const box = p.locator('input[type=checkbox]').first(); if (await box.count()) { await box.check(); await p.getByRole('button', { name: /Temë tjetër/ }).click(); is(await p.locator('input[type=checkbox]').first().isChecked(), false, 'tick of the old topic') }
    await p.goto(url + '#ekuacionet'); await p.locator('.ask-open button').first().click(); await p.locator('#question').fill('Pyetja ime'); await btn(p, 'Shpjegoma më thjeshtë').click(); await p.locator('.said').waitFor(); is(await p.locator('#question').inputValue(), 'Pyetja ime', 'half-written question'); await close(p)
  },
  // Presses whatever is there, 150 times for each number. A failure names its number, so it can be repeated.
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map(seed => [`random taps ${seed}`, async () => {
    const p = await open({ init: () => { window.print = () => {} } }); let r = seed * 7919; const rnd = n => (r = (r * 48271) % 2147483647) % n; const did = []
    p.on('dialog', d => void d.dismiss().catch(() => {}))
    for (let i = 0; i < 150; i++) {
      if (i % 25 === 0) await p.goto(url + '#' + places[rnd(places.length)])
      const what = await p.evaluate(n => {
        const e = [...document.querySelectorAll('button:not(:disabled),a[href^="#"],input:not([type=file]),textarea,select')].filter(x => x.offsetParent), x = e[n % e.length]
        if (!x) return 'nothing'
        const name = `${x.tagName} ${x.id || x.textContent.slice(0, 30)} on ${location.hash}`
        if (/INPUT|TEXTAREA/.test(x.tagName) && !/checkbox|radio/.test(x.type)) { const set = Object.getOwnPropertyDescriptor(x.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype, 'value').set; set.call(x, ['', '7', '{1/2} "ë" <b>', '-3,5', 'x'.repeat(300)][n % 5]); x.dispatchEvent(new Event('input', { bubbles: true })) } else x.click()
        return name
      }, rnd(1e6)); did.push(what)
      if (i % 5 === 0) await p.waitForTimeout(15)
      const bad = await p.evaluate(() => (!document.querySelector('main h1') ? 'no title' : /undefined|NaN|\[object/.test(document.querySelector('main').innerText) ? 'broken text' : '')); if (bad) { await p.waitForTimeout(300); if (await p.evaluate(() => !document.querySelector('main h1') || /undefined|NaN|\[object/.test(document.querySelector('main').innerText))) throw new Error(`${bad} after: ${did.slice(-5).join(' > ')}`) }
      if (p.errors.length) throw new Error(`${p.errors[0]} after: ${did.slice(-5).join(' > ')}`)
    }
    await close(p)
  }])),
  ...Object.fromEntries([0, 1, 2].map(k => [`every lesson on a small phone, part ${k + 1}`, () => layout(320, 568, false, 0, lessons.filter((_, i) => i % 3 === k).map(l => l.id))])),
  ...Object.fromEntries([0, 1, 2].map(k => [`every lesson, largest text, part ${k + 1}`, () => layout(375, 812, true, 2, lessons.filter((_, i) => i % 3 === k).map(l => l.id))])),
  ...Object.fromEntries(Object.entries({ 'small phone': [320, 568, false, 0], 'phone, dark, largest text': [375, 812, true, 2], tablet: [768, 1024, false, 0], 'computer, dark': [1366, 800, true, 0], computer: [1366, 800, false, 1] })
    .flatMap(([n, a]) => Array.from({ length: PARTS }, (_, k) => [`screens: ${n}, part ${k + 1}`, () => layout(...a, undefined, k)]))),
}

async function learn(list) {
  const p = await open()
  for (const l of list) {
    await p.goto(url + '#' + l.id); await p.getByRole('heading', { name: l.title, level: 1 }).waitFor()
    while (await btn(p, 'Hapi tjetër').count()) await btn(p, 'Hapi tjetër').first().click()
    // Press every control of the interactive part to both ends.
    for (const b of await p.locator('.stepper button').all()) for (let i = 0; i < 14 && await b.isEnabled(); i++) await b.click()
    if (l.widget) ok(!/NaN|Infinity|undefined/.test(await p.locator('.widget').innerHTML()), 'widget numbers in ' + l.id)
    if (l.widget === 'order') for (const k of [1, 1, 0]) await p.locator('.expr button').nth(k).click()
    if (l.widget === 'balance') { for (let i = 0; i < 3; i++) await btn(p, 'Hiq 1 nga të dyja anët').click(); await p.getByText('Pjesëto të dyja').click(); await p.getByText('Zgjidhja është x = 4').waitFor() }
    await p.getByText('Fillo kuizin').click(); await quiz(p, l, true); await p.getByText(`${l.quiz.length} nga ${l.quiz.length} të sakta`).waitFor()
  }
  const s = await saved(p); is(Object.keys(s.lessons).length, list.length, 'lessons saved'); is(s.points, list.reduce((a, l) => a + l.quiz.length * 10 + 20, 0), 'points')
  await close(p)
}

/** Reads the deeper part of each lesson, then the hard quiz: once with mistakes, once right. */
async function deeper(list) {
  const p = await open()
  for (const [i, l] of list.entries()) {
    await p.goto(url + '#' + l.id); await p.getByRole('heading', { name: l.title, level: 1 }).waitFor()
    is(await p.locator('.deep h3').allInnerTexts().then(t => t.length), l.deep.length, 'deeper paragraphs of ' + l.id)
    while (await btn(p, 'Hapi tjetër').count()) await btn(p, 'Hapi tjetër').first().click()
    if (!i) await p.locator('.challenge').screenshot({ path: `e2e/shots/sfida-${l.subject}.png` })
    await btn(p, 'Fillo sfidën').click(); if (!i) { await quiz(p, l, false, l.hard); await p.getByText(`0 nga ${l.hard.length} të sakta`).waitFor(); await btn(p, 'Provo përsëri').click() }
    await quiz(p, l, true, l.hard); await p.getByText(`${l.hard.length} nga ${l.hard.length} të sakta`).waitFor()
    is((await saved(p)).lessons[l.id + '~sfida'].best, l.hard.length, 'saved'); is((await saved(p)).lessons[l.id], undefined, 'the normal quiz stays open')
  }
  await close(p)
}

const studyPlaces = ['sfida', 'test-per-klasen', 'perqendrim', 'formula', 'te-dhenat', 'libri', 'libri-b', ...order.map(t => 'libri-b-' + t), 'perserit', 'kuizi-im', 'gabimet', 'plani', 'kartelat-e-mia', 'shpejt', 'ciftet', 'vija-e-kohes', 'pikat-e-dobeta', 'kartela-sot', 'kartela-te-mia', 'kartela-k-kimi', 'kartela-s-letersi', 'set-q', 'permbledhje-fizike']
const places = ['', 'mesimet', 'foto', 'provimet', 'perparimi', 'cilesimet', 'debug', 'ushtrime', 'kuizi-i-dites', 'ese', 'provim-pkab-matematike', 'provim-matura-gjuhe-shqipe', ...studyPlaces, ...subjects.map(s => 'permbledhje-' + s.id), ...subjects.map(s => 'lenda-' + s.id), ...mathsStart.map(l => l.id), 'faqja-ime-html', 'bashkesite', 'skenderbeu', 'optimizimi', 'provim-matura-fizike']
const photos = ['', 'mesimet', 'foto', 'provimet', 'perparimi', 'cilesimet', 'ushtrime', 'ese', 'provim-pkab-matematike', 'lenda-kimi', 'thyesat', 'ekuacionet', 'skenderbeu', 'faqja-ime-html', 'kuizi-i-dites', 'optimizimi', 'provim-matura-fizike', 'lenda-fizike', ...studyPlaces]

/** The places are shared between several pages, so the computer can look at them side by side. */
async function layout(w, h, dark, size, only, part = 0) {
  const p = await open({ w, h, dark, init: `localStorage.setItem('meso.v1', JSON.stringify({v:1,size:${size},mistakes:['l:moli:0','l:skenderbeu:1','h:optimizimi:0'],own:[{id:'m:1',front:'Kryeqyteti i Kosovës',back:'Prishtina'}],plan:{exam:'matura-gjuhe-shqipe',date:'2099-01-01',day:'',ids:[]},sets:[{id:'q',at:1797900000000,title:'Fotosinteza',points:['Bima bën vetë ushqimin.','I duhet dritë.'],cards:[['Klorofili','Lënda e gjelbër'],['Oksigjeni','Del nga gjethet']],quiz:[{q:'Pse?',options:['a','b'],right:0,why:'c'}]}],books:[${JSON.stringify(fullBook)}],points:80,streak:2,best:4,lessons:{thyesat:{best:3,total:6,tries:1},raporti:{best:6,total:6,tries:1},skenderbeu:{best:5,total:5,tries:1}},exams:[{id:'matura-histori',at:1797900000000,right:9,total:15,parts:[{name:'Antikiteti',right:2,total:2},{name:'Periudha moderne',right:3,total:5},{name:'Periudha bashkëkohore',right:4,total:8}]}]}))` })
  for (const v of only ?? places.filter((_, i) => i % PARTS === part)) {
    if (!only) { await p.goto(url + '#' + v); await p.locator('main h1:visible').first().waitFor() }
    // Everything is measured in one visit to the page. For a lesson its own title must be on the screen first.
    const { shown, wide, tiny } = await p.evaluate(async ([v, title]) => {
      const frame = () => new Promise(r => requestAnimationFrame(r))
      if (title !== null) { location.hash = v; for (const end = Date.now() + 5000; document.querySelector('main h1')?.textContent !== title && Date.now() < end;) await frame(); await frame() }
      return {
        shown: title === null || document.querySelector('main h1')?.textContent === title,
        wide: document.documentElement.scrollWidth > innerWidth ? [...document.querySelectorAll('main *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 3).map(e => e.tagName + '.' + e.className) : [],
        tiny: [...document.querySelectorAll('button,.main,nav a,.tile,.lesson,a.topic,.gear')].filter(e => e.offsetParent && (e.offsetHeight < 43 || e.offsetWidth < 24)).map(e => e.textContent),
      }
    }, [v, only ? lessons.find(l => l.id === v).title : null])
    ok(shown, `"${v}" does not open`); is(wide, [], `too wide on "${v}"`); is(tiny, [], `too small to tap on "${v}"`)
    if (!only && photos.includes(v)) await p.screenshot({ path: `e2e/shots/${w}-${dark ? 'dark' : 'light'}-${v || 'home'}.png`, fullPage: true })
  }
  await close(p)
}

const only = process.argv[2]
const jobs = Object.entries(tests).filter(([n]) => !only || n.includes(only))
let failed = 0
// Four threads stay free for the rest of the computer, at most eight pages at a time.
await Promise.all(Array.from({ length: Math.max(2, Math.min(8, availableParallelism() - 4)) }, async () => {
  for (let j; (j = jobs.shift());) {
    const t = Date.now()
    try { await j[1](); console.log(`ok    ${j[0]} (${((Date.now() - t) / 1000).toFixed(1)} s)`) } catch (e) { failed++; console.log(`FAIL  ${j[0]}\n      ${String(e.message).split('\n').slice(0, 6).join('\n      ')}`) }
  }
}))
await browser.close(); server.close()
console.log(failed ? `${failed} failed` : 'All browser tests passed')
process.exit(failed ? 1 : 0)
