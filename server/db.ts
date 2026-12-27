// Everything the server remembers: daily counts, money spent, premium codes and reports. No names, e-mails, photos or questions.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { isPostgres, postgres, sqlite, type Sql } from './sql'

export type Kind = 'read' | 'photos' | 'followups'
export const today = (d = new Date()) => d.toISOString().slice(0, 10)
export const month = (d = new Date()) => today(d).slice(0, 7)
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
/** Codes are read aloud and typed by hand: no 0/O or 1/I, any case, with or without dashes. */
export const plain = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '')
const hash = (s: string) => createHash('sha256').update(s).digest('hex')

const made = (t: string, id: string) => `CREATE TABLE IF NOT EXISTS ${t}settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS ${t}usage(device TEXT, day TEXT, kind TEXT, n INTEGER NOT NULL, PRIMARY KEY(device, day, kind));
  CREATE TABLE IF NOT EXISTS ${t}spend(span TEXT PRIMARY KEY, usd DOUBLE PRECISION NOT NULL, asks INTEGER NOT NULL, failed INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS ${t}codes(id TEXT PRIMARY KEY, label TEXT NOT NULL, places INTEGER NOT NULL, until TEXT NOT NULL, made TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS ${t}holders(code TEXT, device TEXT, PRIMARY KEY(code, device));
  CREATE TABLE IF NOT EXISTS ${t}reports(id ${id}, day TEXT NOT NULL, version TEXT NOT NULL, exercise TEXT NOT NULL, answer TEXT NOT NULL);`

/** `where`: a file on this computer or the address of a Postgres database. */
export async function openDb(where: string | Sql) {
  const db = typeof where !== 'string' ? where : isPostgres(where) ? await postgres(where) : await sqlite(where), t = db.at
  const tables = () => db.exec(t ? `CREATE SCHEMA IF NOT EXISTS ekapa; ${made(t, 'BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY')}` : made('', 'INTEGER PRIMARY KEY'))
  // Two copies that start at the same moment can get in each other's way once.
  try { await tables() } catch { await new Promise(ok => setTimeout(ok, 300)); await tables() }
  const one = async (sql: string, ...a: unknown[]) => (await db.all(sql, ...a))[0]
  const setting = async (k: string) => (await one(`SELECT v FROM ${t}settings WHERE k = ?`, k))?.v as string | undefined
  await db.run(`INSERT INTO ${t}settings VALUES(?, ?) ON CONFLICT(k) DO NOTHING`, 'secret', randomBytes(32).toString('hex'))
  const secret = (await setting('secret'))!
  const sign = (s: string) => createHmac('sha256', secret).update(s).digest('base64url').slice(0, 32)
  const add = (span: string, usd: number, asks: number, failed: number) => db.run(`INSERT INTO ${t}spend VALUES(?, ?, ?, ?) ON CONFLICT(span) DO UPDATE SET usd = spend.usd + excluded.usd, asks = spend.asks + excluded.asks, failed = spend.failed + excluded.failed`, span, usd, asks, failed)
  /** Puts money aside only if it still fits. The database does both in one step, so many requests at once cannot pass the cap together. */
  const fit = async (span: string, usd: number, cap: number) => usd <= cap && await db.run(`INSERT INTO ${t}spend VALUES(?, ?, 1, 0) ON CONFLICT(span) DO UPDATE SET usd = spend.usd + excluded.usd, asks = spend.asks + 1 WHERE spend.usd + excluded.usd <= ?`, span, usd, cap) > 0

  const self = {
    close: () => db.close(),
    aiOn: async () => await setting('ai') !== 'off',
    switchAi: async (on: boolean) => { await db.run(`INSERT INTO ${t}settings VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`, 'ai', on ? 'on' : 'off') },

    /** A ticket is a random number with our signature. It says nothing about the person. */
    newTicket() { const id = randomBytes(12).toString('base64url'); return id + '.' + sign('device:' + id) },
    device(ticket: string): string | null {
      const [id, s] = ticket.split('.'), good = sign('device:' + id)
      return id && s && s.length === good.length && timingSafeEqual(Buffer.from(s), Buffer.from(good)) ? id : null
    },
    /** An internet address is never written down, only a mark that changes every day. */
    place: (ip: string, day = today()) => 'ip:' + sign(day + ip).slice(0, 16),

    /** Adds one if there is room. Checking and adding is one step, so two requests at once cannot both take the last place. */
    count: async (who: string, kind: string, max: number, day = today()) => max >= 1 && await db.run(`INSERT INTO ${t}usage VALUES(?, ?, ?, 1) ON CONFLICT(device, day, kind) DO UPDATE SET n = usage.n + 1 WHERE usage.n < ?`, who, day, kind, Math.floor(max)) > 0,
    giveBack: async (who: string, kind: string, day = today()) => { await db.run(`UPDATE ${t}usage SET n = n - 1 WHERE device = ? AND day = ? AND kind = ? AND n > 0`, who, day, kind) },
    used: async (who: string, kind: string, day = today()): Promise<number> => (await one(`SELECT n FROM ${t}usage WHERE device = ? AND day = ? AND kind = ?`, who, day, kind))?.n ?? 0,

    /** Money: `usd` may be negative when less was used than was put aside. */
    async pay(usd: number, asks = 0, failed = 0, day = today()) { await add(day.slice(0, 7), usd, asks, failed); await add(day, usd, asks, failed) },
    /** Puts the highest possible price aside before a request. False when it does not fit into the month or the day. */
    async reserve(usd: number, capMonth: number, capDay: number, day = today()): Promise<boolean> {
      const m = day.slice(0, 7)
      if (!await fit(m, usd, capMonth)) return false
      if (await fit(day, usd, capDay)) return true
      await add(m, -usd, -1, 0); return false
    },
    /** `span`: a day or a month. */
    spent: async (span: string) => { const x = await one(`SELECT usd, asks, failed FROM ${t}spend WHERE span = ?`, span); return { usd: x?.usd ?? 0, asks: x?.asks ?? 0, failed: x?.failed ?? 0 } as { usd: number; asks: number; failed: number } },

    async newCode(label: string, places: number, until: string): Promise<string> {
      const code = Array.from(randomBytes(12), b => LETTERS[b % 32]).join('')
      await db.run(`INSERT INTO ${t}codes VALUES(?, ?, ?, ?, ?)`, hash(code), label, places, until, today())
      return code.replace(/(.{4})(?=.)/g, '$1-')
    },
    async useCode(code: string, device: string): Promise<'ok' | 'wrong' | 'full' | 'old'> {
      const id = hash(plain(code)), c = await one(`SELECT places, until FROM ${t}codes WHERE id = ?`, id)
      if (!c) return 'wrong'
      if (c.until < today()) return 'old'
      if (await one(`SELECT 1 AS x FROM ${t}holders WHERE code = ? AND device = ?`, id, device)) return 'ok'
      return await db.run(`INSERT INTO ${t}holders SELECT CAST(? AS TEXT), CAST(? AS TEXT) WHERE (SELECT COUNT(*) FROM ${t}holders WHERE code = ?) < CAST(? AS INTEGER) ON CONFLICT DO NOTHING`, id, device, id, c.places) ? 'ok' : 'full'
    },
    premiumUntil: async (device: string): Promise<string | null> => (await one(`SELECT MAX(until) AS until FROM ${t}codes c JOIN ${t}holders h ON h.code = c.id WHERE h.device = ? AND until >= ?`, device, today()))?.until ?? null,
    codes: async () => await db.all(`SELECT substr(id, 1, 8) AS id, label, places, until, CAST((SELECT COUNT(*) FROM ${t}holders WHERE code = c.id) AS INTEGER) AS used FROM ${t}codes c ORDER BY made, label`) as { id: string; label: string; places: number; until: string; used: number }[],
    endCode: async (id: string) => /^[0-9a-f]{8}$/.test(id) && await db.run(`UPDATE ${t}codes SET until = ? WHERE substr(id, 1, 8) = ?`, '2000-01-01', id) > 0,

    report: async (r: { version: string; exercise: string; answer: string }) => { await db.run(`INSERT INTO ${t}reports(day, version, exercise, answer) VALUES(?, ?, ?, ?)`, today(), r.version, r.exercise, r.answer) },
    reports: async () => await db.all(`SELECT * FROM ${t}reports ORDER BY id DESC LIMIT 200`) as { id: number; day: string; version: string; exercise: string; answer: string }[],
    /** Premium goes too: the place of the code becomes free again. Today's counts stay, or the limit could be reset with one tap. */
    async forget(device: string) { await db.run(`DELETE FROM ${t}holders WHERE device = ?`, device); await db.run(`DELETE FROM ${t}usage WHERE device = ? AND day < ?`, device, today()) },
    /** Counts are kept for two days, reports for 90. */
    async tidy(now = new Date()) {
      const ago = (n: number) => today(new Date(now.getTime() - n * 86_400_000))
      await db.run(`DELETE FROM ${t}usage WHERE day < ?`, ago(2)); await db.run(`DELETE FROM ${t}reports WHERE day < ?`, ago(90))
    },
    devicesToday: async (): Promise<number> => (await one(`SELECT CAST(COUNT(DISTINCT device) AS INTEGER) AS n FROM ${t}usage WHERE day = ? AND device NOT LIKE 'ip:%'`, today())).n,
  }
  return self
}
export type Db = Awaited<ReturnType<typeof openDb>>
