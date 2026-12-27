import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { makeServer } from './app'
import { claude } from './claude'
import { config } from './config'
import { openDb } from './db'
import { isPostgres } from './sql'

const c = config(process.env)
if (!isPostgres(c.db)) mkdirSync(dirname(c.db), { recursive: true })
const db = await openDb(c.db), hasKey = !!process.env.ANTHROPIC_API_KEY
// Without a key everything but the AI works: good for trying the website on this computer.
const server = makeServer(c, db, hasKey ? claude(c.model) : null)
const tidy = () => db.tidy().catch(() => { /* later */ })
void tidy(); setInterval(tidy, 6 * 3_600_000).unref()
server.listen(c.port, () => console.log(`Website: http://localhost:${c.port}  AI: ${hasKey ? c.model : 'no key set, so it is off'}  Cap: $${c.capMonth} a month, $${c.capDay} a day`))
const end = () => { server.close(() => void db.close().finally(() => process.exit(0))); setTimeout(() => process.exit(0), 10_000).unref() }
process.on('SIGTERM', end); process.on('SIGINT', end)
