// Puts the website and the small server together for Vercel, in dist-vercel. Run by "npm run build:vercel".
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const out = 'dist-vercel', link = join(out, '.vercel'), kept = join(tmpdir(), 'ekapa-link-' + process.pid)
if (existsSync(link)) cpSync(link, kept, { recursive: true })
rmSync(out, { recursive: true, force: true }); mkdirSync(out + '/api', { recursive: true })
if (existsSync(kept)) { cpSync(kept, link, { recursive: true }); rmSync(kept, { recursive: true, force: true }) }
cpSync('dist-web', out, { recursive: true })
// Files that begin with "_" are no addresses of their own.
cpSync('dist-function/vercel.js', out + '/api/_server.mjs')
for (const name of ['device', 'me', 'ask', 'code', 'report', 'forget']) writeFileSync(`${out}/api/${name}.mjs`, `import { at } from './_server.mjs'\nexport default at('${name}')\n`)
writeFileSync(out + '/package.json', '{ "private": true, "type": "module", "engines": { "node": "22.x" } }\n')
const { cspFor } = await import('../dist-function/vercel.js')
const headers = { 'content-security-policy': cspFor(readFileSync(out + '/index.html', 'utf8')), 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'permissions-policy': 'geolocation=(), microphone=(), payment=()', 'x-robots-tag': 'noindex' }
writeFileSync(out + '/vercel.json', JSON.stringify({
  framework: null, buildCommand: null, installCommand: null, outputDirectory: '.',
  // Frankfurt, near the students. The database should be there too.
  regions: ['fra1'], functions: { 'api/*.mjs': { maxDuration: 300, supportsCancellation: true } },
  headers: [{ source: '/(.*)', headers: Object.entries(headers).map(([key, value]) => ({ key, value })) }],
}, null, 2))
console.log('Ready: ' + out)
