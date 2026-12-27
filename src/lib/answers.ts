import { gcd, near, tryEvaluate } from './calc'

/** Lower case, no accents: lets "perqindje" find "përqindje". */
export const fold = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim()

const UNITS = new RegExp('\\s*(' + [
  'kg·m/s', 'kg/m³', 'g/cm³', 'g/mol', 'mol/L', 'kJ/mol', 'J/mol', 'cm³', 'rad/s', 'kPa', 'MeV', 'km/h', 'm/s²', 'm/s2', 'm/s', 'N/kg', 'N/C', 'N·m', 'kWh', 'banorë/km²', 'dioptri', 'minuta', 'min', 'sekonda', 'orë', 'vjet', 'vite', 'ditë', 'herë', 'copë', 'litra',
  'cm²', 'cm³', 'dm³', 'km²', 'm²', 'm³', 'cm\\^?[23]', 'm\\^?[23]', 'cm', 'km', 'mm', 'dm', 'ml', 'kg', 'kJ', 'mol', 'Hz', 'Pa', 'eV', '°C', 'euro', 'eur', '€', 'lekë', 'leke', 'lek', '°', 'Ω',
  'm', 'g', 's', 'h', 'l', 'N', 'J', 'W', 'V', 'A', 'K', 'F', 'C', 'T',
].join('|') + ')\\s*$', 'i')

const strip = (s: string) => s.trim().replace(/^[a-z]\s*=\s*/i, '').replace(UNITS, '').trim()

/** A single number, decimal, percent, fraction or mixed number; not a whole calculation. */
export function parseNumber(raw: string): number | null {
  const s = strip(raw).replace(/[−–—]/g, '-').replace(/\{([^{}]+)\}/g, '$1').replace(/(\d)[ \u00a0](?=\d{3}(?!\d|\s*\/))/g, '$1')
  const mixed = /^(-?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(s)
  if (mixed) {
    const den = Number(mixed[4])
    if (!den) return null
    const v = Number(mixed[2]) + Number(mixed[3]) / den
    return mixed[1] ? -v : v
  }
  if (!/^[+-]?\s*\d+([.,]\d+)?\s*(%|[/:]\s*-?\d+)?$/.test(s)) return null
  return tryEvaluate(s)
}

const isReduced = (raw: string) => {
  const m = /(\d+)\s*[/:]\s*-?(\d+)\s*$/.exec(strip(raw).replace(/[{}]/g, ''))
  if (!m) return true
  return gcd(Number(m[1]), Number(m[2])) === 1 && Number(m[2]) !== 1
}

/** Words are compared without accents, capitals, quotes or a full stop at the end. */
const letters = (s: string) => fold(s.replace(/[“”„"'’.!?]/g, ''))

export type Verdict = 'right' | 'wrong' | 'reduce' | 'unreadable'

export function checkAnswer(typed: string, answer: string, opts: { reduced?: boolean; words?: boolean; also?: string[] } = {}): Verdict {
  if (!typed.trim()) return 'unreadable'
  if (opts.words) return [answer, ...(opts.also ?? [])].some(a => letters(a) === letters(typed)) ? 'right' : 'wrong'
  const want = parseNumber(answer)
  if (want === null) return fold(strip(typed)) === fold(strip(answer)) ? 'right' : 'wrong'
  const got = parseNumber(typed)
  if (got === null) return 'unreadable'
  // "25" is accepted where the answer is "25%": the question already asks for a percentage.
  const same = near(got, want) || (answer.includes('%') && !typed.includes('%') && near(got / 100, want))
  if (!same) return 'wrong'
  return opts.reduced && !isReduced(typed) ? 'reduce' : 'right'
}
