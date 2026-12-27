// The website and its small API. The rules that protect the bill live here, not in the browser.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { extname, join } from 'node:path'
import { Readable } from 'node:stream'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
import { readJob, type Job } from '../src/lib/jobs'
import { schemas } from '../src/lib/schemas'
import type { Ai } from './claude'
import type { Config } from './config'
import { cspFor } from './csp'
import { month, today, type Db } from './db'

const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.json': 'application/json' }
interface File { type: string; body: Buffer; br?: Buffer; gz?: Buffer; tag: string }
/** All files are read once at the start. A request can only name one of them, never a path on the disk. */
function loadSite(dir: string) {
  const files = new Map<string, File>()
  if (!existsSync(join(dir, 'index.html'))) throw new Error(`No website in "${dir}". Run "npm run build:web" first.`)
  for (const e of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!e.isFile()) continue
    const path = join(e.parentPath, e.name), body = readFileSync(path), type = types[extname(e.name)]
    if (!type) continue
    const small = type.startsWith('image/png') ? {} : { br: brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }), gz: gzipSync(body) }
    files.set('/' + path.slice(join(dir).length + 1).replaceAll('\\', '/'), { type, body, ...small, tag: `"${createHash('sha256').update(body).digest('base64url').slice(0, 20)}"` })
  }
  files.set('/', files.get('/index.html')!)
  const csp = cspFor(files.get('/')!.body.toString())
  return { files, csp }
}

const BODY_MAX = 8 * 1024 * 1024
class Refuse extends Error { constructor(public status: number, public error: string) { super(error) } }
const json = (o: object, status = 200, more: Record<string, string> = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...more } })
async function body(q: Request, max: number): Promise<any> {
  const parts: Uint8Array[] = []; let n = 0
  const from = q.body?.getReader()
  for (let x; from && !(x = await from.read()).done;) { n += x.value.length; if (n > max) throw new Refuse(413, 'big'); parts.push(x.value) }
  try { const o = JSON.parse(Buffer.concat(parts).toString('utf8')); if (!o || typeof o !== 'object') throw 0; return o } catch { throw new Refuse(400, 'bad') }
}
const text = (x: unknown, max: number) => (typeof x === 'string' ? x.slice(0, max) : '')
const isJpeg = (s: unknown): s is string => typeof s === 'string' && s.length > 100 && s.startsWith('/9j/') && /^[A-Za-z0-9+/]+={0,2}$/.test(s)

/** A failed answer is asked for again by the app, and a photo is read before it is explained. So the server allows more requests than the number the student sees. */
export const room = (k: Job['kind'], plan: { photos: number; followups: number }) => (k === 'read' ? plan.photos * 4 : k === 'photos' ? plan.photos * 4 : Math.ceil(plan.followups * 1.5))
/** One school can share one address, so these are wide. They only stop somebody who takes new tickets all the time. */
const PLACE = { tickets: 300, asks: 1500, codes: 20, reports: 60 }
const AT_ONCE = 3
/** The strong AI may use only this part of the money, so the normal one never stops because of it. */
const STRONG_SHARE = 0.6

/** The small API, the same on our own computer and on Vercel. `ai` is null when no key is set. */
export function makeApi(c: Config, db: Db, ai: Ai | null) {
  const running = new Map<string, number>()
  let warned = ''
  const price = (p: [number, number], i: number, o: number) => (i * p[0] + o * p[1]) / 1e6
  const planOf = async (device: string) => { const until = await db.premiumUntil(device); return { until, ...(until ? c.premium : c.free) } }
  const meOf = async (device: string) => { const p = await planOf(device); return { plan: p.until ? 'premium' : 'free', until: p.until, photos: p.photos, followups: p.followups, ai: !!ai && await db.aiOn() } }

  async function ask(q: Request, device: string, place: string, o: any): Promise<Response> {
    const images: unknown[] = Array.isArray(o.images) ? o.images : [], j = readJob(o.job, o.params, images.length)
    if (!j || !images.every(isJpeg)) throw new Refuse(400, 'bad')
    if (!ai) throw new Refuse(503, 'off')
    if ((running.get(device) ?? 0) >= AT_ONCE) throw new Refuse(429, 'busy')
    running.set(device, (running.get(device) ?? 0) + 1)
    const free = () => { const n = (running.get(device) ?? 1) - 1; if (n > 0) running.set(device, n); else running.delete(device) }
    try {
      if (!await db.aiOn()) throw new Refuse(503, 'off')
      const kind = j.job.kind, plan = await planOf(device), day = today(), prompt = j.job.prompt(j.params), maxTokens = j.job.long || j.name === 'solve' ? 16_000 : 10_000
      // The money is put aside before the request, for the most it can cost.
      const mostOf = (p: [number, number]) => price(p, prompt.length / 2 + images.length * 4800 + 1000, maxTokens)
      let use = { model: c.model, price: c.price }, most = mostOf(c.price), aside = false
      // A second try means that the first answer was in doubt. Only then the expensive AI is worth its price.
      if (c.strong && j.name === 'solve' && j.params.again && await db.count(device, 'strong', plan.strong, day)) {
        const x = mostOf(c.strong.price)
        if (await db.reserve(x, c.capMonth * STRONG_SHARE, c.capDay * STRONG_SHARE, day)) { use = c.strong; most = x; aside = true } else await db.giveBack(device, 'strong', day)
      }
      if (!aside && !await db.reserve(most, c.capMonth, c.capDay, day)) throw new Refuse(503, 'off')
      const full = !await db.count(place, 'asks', PLACE.asks, day) ? 'busy' : !await db.count(device, kind, room(kind, plan), day) ? 'quota' : ''
      if (full) { await db.pay(-most, -1, 0, day); throw new Refuse(429, full) }

      const stop = new AbortController()
      q.signal.addEventListener('abort', () => stop.abort(), { once: true })
      const effort = j.name === 'solve' && use.model === c.model ? 'high' : kind === 'read' || !j.job.long && kind === 'followups' ? 'low' : 'medium'
      const work = async (): Promise<object> => {
        try {
          const a = await ai({ model: use.model, prompt, images: images as string[], maxTokens, effort, schema: schemas[j.name], signal: stop.signal })
          await db.pay(price(use.price, a.tokensIn, a.tokensOut) - most, 0, a.error ? 1 : 0, day)
          // The student does not lose a try when it was not their fault.
          if (a.error === 'down' || a.error === 'busy') await db.giveBack(device, kind, day)
          return a.error ? { error: a.error } : { text: a.text }
        } catch (e) {
          // Stopped or broken in the middle: what it cost is unknown, so the money stays counted.
          await db.pay(0, 0, 1, day).catch(() => {})
          if (!stop.signal.aborted) console.error('AI request broke: ' + (e as Error)?.name)
          return { error: 'down' }
        } finally { free() }
      }
      const enc = new TextEncoder(); let beat: ReturnType<typeof setInterval>
      return new Response(new ReadableStream({
        async start(s) {
          // Spaces in front of JSON are allowed. They keep the connection open while the AI thinks.
          const say = (x: string) => { try { s.enqueue(enc.encode(x)) } catch { /* the student has left */ } }
          say(' '); beat = setInterval(() => say(' '), 10_000)
          const out = await work()
          clearInterval(beat); say(JSON.stringify(out)); try { s.close() } catch { /* the same */ }
          const share = (await db.spent(month()).catch(() => ({ usd: 0 }))).usd / c.capMonth, step = share >= 0.8 ? '80' : share >= 0.5 ? '50' : ''
          if (step && warned !== month() + step) { warned = month() + step; console.warn(`More than ${step}% of this month's AI money is used.`) }
        },
        cancel() { clearInterval(beat); stop.abort() },
      }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } })
    } catch (e) { free(); throw e }
  }

  async function route(q: Request, name: string, ip: string): Promise<Response> {
    if (q.method !== 'POST' || !String(q.headers.get('content-type')).startsWith('application/json')) throw new Refuse(405, 'bad')
    const place = db.place(ip), device = db.device((q.headers.get('authorization') ?? '').replace(/^Bearer /, ''))
    if (name === 'device') {
      if (!await db.count(place, 'tickets', PLACE.tickets)) throw new Refuse(429, 'busy')
      return json({ ticket: db.newTicket() })
    }
    if (!device) throw new Refuse(401, 'ticket')
    const o = await body(q, name === 'ask' ? BODY_MAX : 40_000)
    if (name === 'ask') return ask(q, device, place, o)
    if (name === 'me') return json(await meOf(device))
    if (name === 'code') {
      // Every try counts, also a right one: guessing must stay hopeless.
      if (!await db.count(place, 'codes', PLACE.codes)) throw new Refuse(429, 'busy')
      const result = await db.useCode(text(o.code, 60), device)
      return json({ result, me: await meOf(device) })
    }
    if (name === 'report') {
      const x = { version: text(o.version, 20), exercise: text(o.exercise, 3000), answer: text(o.answer, 3000) }
      if (!x.exercise) throw new Refuse(400, 'bad')
      if (!await db.count(place, 'reports', PLACE.reports)) throw new Refuse(429, 'busy')
      await db.report(x); return json({ ok: true })
    }
    if (name === 'forget') { await db.forget(device); return json({ ok: true }) }
    throw new Refuse(404, 'bad')
  }

  return async (q: Request, name: string, ip: string): Promise<Response> => {
    const origin = q.headers.get('origin') ?? '', known = c.origins.includes(origin)
    let r: Response
    if (known && q.method === 'OPTIONS') r = new Response(null, { status: 204, headers: { 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'POST', 'access-control-max-age': '86400' } })
    else try { r = await route(q, name, ip) } catch (e) {
      const x = e instanceof Refuse ? e : null
      if (!x) console.error('Server error: ' + String((e as Error)?.message ?? e))
      r = json({ error: x?.error ?? 'down' }, x?.status ?? 500, x?.status === 413 ? { connection: 'close' } : {})
    }
    if (known) { r.headers.set('access-control-allow-origin', origin); r.headers.set('vary', 'origin') }
    return r
  }
}

export function makeServer(c: Config, db: Db, ai: Ai | null) {
  const { files, csp } = loadSite(c.site), api = makeApi(c, db, ai)
  function ipOf(q: IncomingMessage) {
    const direct = q.socket.remoteAddress ?? ''
    if (!c.proxies) return direct
    // Only the last entries were written by our own proxies; everything before them can be invented.
    const list = String(q.headers['x-forwarded-for'] ?? '').split(',').map(x => x.trim()).filter(Boolean)
    return list.at(-c.proxies) ?? direct
  }
  async function answer(q: IncomingMessage, r: ServerResponse, name: string) {
    const gone = new AbortController(), headers = new Headers()
    r.on('close', () => { if (!r.writableEnded) gone.abort() })
    for (const k of ['content-type', 'authorization', 'origin']) { const v = q.headers[k]; if (typeof v === 'string') headers.set(k, v) }
    const has = q.method !== 'GET' && q.method !== 'HEAD'
    const a = await api(new Request('http://x/api/' + name, { method: q.method, headers, signal: gone.signal, ...(has ? { body: Readable.toWeb(q) as ReadableStream, duplex: 'half' } : {}) } as RequestInit), name, ipOf(q))
    a.headers.forEach((v, k) => r.setHeader(k, v)); r.writeHead(a.status)
    if (a.body) for await (const x of a.body) { if (gone.signal.aborted) break; r.write(x) }
    r.end()
  }

  function page(q: IncomingMessage, r: ServerResponse, path: string) {
    const f = files.get(path)
    if (q.method !== 'GET' && q.method !== 'HEAD') throw new Refuse(405, 'bad')
    if (!f) { r.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return void r.end('Kjo faqe nuk ekziston.') }
    r.setHeader('etag', f.tag); r.setHeader('cache-control', 'no-cache'); r.setHeader('vary', 'accept-encoding')
    if (q.headers['if-none-match'] === f.tag) { r.writeHead(304); return void r.end() }
    const accept = String(q.headers['accept-encoding'] ?? ''), way = f.br && /\bbr\b/.test(accept) ? 'br' : f.gz && /\bgzip\b/.test(accept) ? 'gzip' : '', data = way === 'br' ? f.br! : way ? f.gz! : f.body
    r.writeHead(200, { 'content-type': f.type, 'content-length': data.length, ...(way ? { 'content-encoding': way } : {}) })
    r.end(q.method === 'HEAD' ? undefined : data)
  }

  const server = createServer(async (q, r) => {
    r.on('error', () => { /* the other side is gone */ })
    r.setHeader('content-security-policy', csp); r.setHeader('x-content-type-options', 'nosniff'); r.setHeader('referrer-policy', 'no-referrer')
    r.setHeader('permissions-policy', 'geolocation=(), microphone=(), payment=()'); r.setHeader('cross-origin-opener-policy', 'same-origin')
    if (c.proxies) r.setHeader('strict-transport-security', 'max-age=31536000')
    try {
      const path = decodeURIComponent(new URL(q.url ?? '/', 'http://x').pathname)
      if (path === '/health') { r.writeHead(200, { 'content-type': 'text/plain' }); return void r.end('ok') }
      if (!path.startsWith('/api/')) return page(q, r, path)
      await answer(q, r, encodeURIComponent(path.slice(5)))
    } catch (e) {
      const x = e instanceof Refuse ? e : e instanceof URIError || (e as any)?.code === 'ERR_INVALID_URL' ? new Refuse(400, 'bad') : null
      if (!x) console.error('Server error: ' + String((e as Error)?.message ?? e))
      if (r.headersSent) return void r.end()
      r.writeHead(x?.status ?? 500, { 'content-type': 'application/json' }); r.end(JSON.stringify({ error: x?.error ?? 'down' }))
    }
  })
  server.requestTimeout = 60_000; server.headersTimeout = 20_000
  return server
}
