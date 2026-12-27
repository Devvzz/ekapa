// Runs dist-vercel on this computer nearly as Vercel does: files with the headers of vercel.json, and one function for each file in api/.
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { Readable } from 'node:stream'
const D = 'dist-vercel', head = JSON.parse(readFileSync(D + '/vercel.json', 'utf8')).headers[0].headers
const type = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' }
createServer(async (q, r) => {
  const path = q.url.split('?')[0]
  if (path === '/health') return r.end('ok')
  for (const h of head) r.setHeader(h.key, h.value)
  if (path.startsWith('/api/')) {
    const file = `${D}${path}.mjs`; if (path.includes('_') || !existsSync(file)) { r.statusCode = 404; return r.end() }
    if (Number(q.headers['content-length']) > 4.5e6) { r.statusCode = 413; return r.end('FUNCTION_PAYLOAD_TOO_LARGE') }
    const stop = new AbortController(); r.on('close', () => { if (!r.writableEnded) stop.abort() })
    const { default: f } = await import('../' + file), a = await f.fetch(new Request('http://x' + q.url, { method: q.method, signal: stop.signal, headers: { ...q.headers, 'x-forwarded-for': '9.9.9.9' }, ...(q.method === 'POST' ? { body: Readable.toWeb(q), duplex: 'half' } : {}) }))
    a.headers.forEach((v, k) => r.setHeader(k, v)); r.statusCode = a.status
    if (a.body) for await (const x of a.body) r.write(x)
    return r.end()
  }
  const f = D + (path === '/' ? '/index.html' : path); if (!existsSync(f)) { r.statusCode = 404; return r.end() }
  r.setHeader('content-type', type[extname(f)] ?? 'text/plain'); r.end(readFileSync(f))
}).listen(Number(process.env.PORT))
