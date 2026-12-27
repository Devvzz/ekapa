/** Dollars per million tokens: in, out. The spending cap needs them. From https://platform.claude.com/docs/en/about-claude/pricing on 25 December 2026. */
export const prices: Record<string, [number, number]> = {
  'claude-haiku-5-5': [0.1, 0.5], 'claude-sonnet-5-6': [2, 10], 'claude-opus-5-6': [4, 20],
}
/** What one device may ask for on one day. `strong`: second tries with the better AI. */
export interface Plan { photos: number; followups: number; strong: number }
export interface Config {
  port: number; db: string; site: string; model: string; price: [number, number]
  /** The better AI for a second try when the first answer is in doubt, or null. */
  strong: { model: string; price: [number, number] } | null
  /** The most money for the AI in one calendar month, in dollars, and on one day. */
  capMonth: number; capDay: number
  free: Plan; premium: Plan
  /** How many proxies stand in front of the server. Their number decides which address in x-forwarded-for can be believed. */
  proxies: number
  origins: string[]
}
export function config(env: Record<string, string | undefined>): Config {
  const num = (k: string, d: number) => { const v = env[k]?.trim(); if (!v) return d; const n = Number(v); if (!Number.isFinite(n) || n < 0) throw new Error(`${k} must be a number, not "${v}"`); return n }
  const model = env.MODEL?.trim() || 'claude-haiku-5-5', price = prices[model], second = env.STRONG_MODEL?.trim() || 'claude-sonnet-5-6'
  // Without a price the spending cap could not work, so the server does not start.
  if (!price) throw new Error(`No price is known for the model "${model}". Add it in server/config.ts. Known: ${Object.keys(prices).join(', ')}`)
  if (second !== 'none' && !prices[second]) throw new Error(`No price is known for STRONG_MODEL "${second}". Known: ${Object.keys(prices).join(', ')}, or "none"`)
  const capMonth = num('CAP_MONTH_USD', 10)
  return {
    port: num('PORT', 8080), db: env.DATABASE_URL?.trim() || env.DB_PATH?.trim() || 'data/meso.db', site: env.WEB_DIR?.trim() || 'dist-web', model, price, strong: second === 'none' || second === model ? null : { model: second, price: prices[second] }, capMonth, capDay: num('CAP_DAY_USD', capMonth / 5),
    free: { photos: num('FREE_PHOTOS', 3), followups: num('FREE_QUESTIONS', 10), strong: num('FREE_STRONG', 2) }, premium: { photos: num('PREMIUM_PHOTOS', 30), followups: num('PREMIUM_QUESTIONS', 150), strong: num('PREMIUM_STRONG', 10) },
    proxies: num('PROXIES', env.VERCEL ? 1 : 0),
    // The phone app is not a website: Android calls from https://localhost, iPhone from capacitor://localhost.
    origins: ['https://localhost', 'capacitor://localhost', ...(env.ORIGINS ?? '').split(',').map(x => x.trim()).filter(Boolean)],
  }
}
