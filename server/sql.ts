// Two databases behind one small door: a file on this computer (SQLite) or Postgres on the internet (Neon, Supabase).
type Row = Record<string, any>
export interface Sql {
  /** In front of every table name. In Postgres our tables have their own room, which services such as Supabase do not show to the internet. */
  at: string
  all: (sql: string, ...args: unknown[]) => Promise<Row[]>
  /** The number of changed rows. */
  run: (sql: string, ...args: unknown[]) => Promise<number>
  exec: (sql: string) => Promise<void>
  close: () => Promise<void>
}
export const isPostgres = (where: string) => /^postgres(ql)?:\/\//.test(where)

export async function sqlite(path: string): Promise<Sql> {
  const { DatabaseSync } = await import('node:sqlite'), db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 3000;')
  return {
    at: '', all: async (s, ...a) => db.prepare(s).all(...a as any[]) as Row[], run: async (s, ...a) => Number(db.prepare(s).run(...a as any[]).changes),
    exec: async s => db.exec(s), close: async () => db.close(),
  }
}
/** `?` becomes $1, $2 … */
export const numbered = (s: string) => { let n = 0; return s.replace(/\?/g, () => '$' + ++n) }
export interface PgLike { query: (s: string, a?: any[]) => Promise<{ rows: any[]; rowCount?: number | null; affectedRows?: number }> }
export const pgSql = (db: PgLike, close: () => Promise<void>): Sql => ({
  at: 'ekapa.', all: async (s, ...a) => (await db.query(numbered(s), a)).rows,
  run: async (s, ...a) => { const r = await db.query(numbered(s), a); return r.rowCount ?? r.affectedRows ?? 0 },
  exec: async s => { for (const one of s.split(';').map(x => x.trim()).filter(Boolean)) await db.query(one) }, close,
})
export async function postgres(url: string): Promise<Sql> {
  const { default: pg } = await import('pg')
  // Few connections: every copy of the function has its own.
  const pool = new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 })
  pool.on('error', () => { /* a resting connection was closed; the next question opens a new one */ })
  return pgSql(pool as PgLike, () => pool.end())
}
