// The same API as a function on Vercel. Each address has its own small file in api/ that only passes on to this one.
import { makeApi } from './app'
import { claude } from './claude'
import { config } from './config'
import { openDb } from './db'
import { isPostgres } from './sql'

type Api = ReturnType<typeof makeApi>
let ready: Promise<Api> | null = null
async function begin(): Promise<Api> {
  const c = config(process.env)
  // A file would be gone after a few minutes here, and the money cap with it.
  if (!isPostgres(c.db)) throw new Error('DATABASE_URL is missing')
  const db = await openDb(c.db)
  await db.tidy().catch(() => { /* later */ })
  return makeApi(c, db, process.env.ANTHROPIC_API_KEY ? claude(c.model) : null)
}
export const at = (name: string) => ({
  async fetch(q: Request): Promise<Response> {
    try {
      const api = await (ready ??= begin())
      // Vercel writes this header itself and overwrites what a visitor sends.
      return await api(q, name, (q.headers.get('x-forwarded-for') ?? '').split(',').at(-1)!.trim())
    } catch (e) {
      ready = null
      console.error('Start failed: ' + String((e as Error)?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, 'database'))
      return new Response('{"error":"down"}', { status: 500, headers: { 'content-type': 'application/json' } })
    }
  },
})
/** For the build: the rules for the page. */
export { cspFor } from './csp'
