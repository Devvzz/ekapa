// A small, safe calculator. It never uses eval(). Used to check lesson answers,
// typed answers and the AI's final answers.

type Tok = { t: 'num'; v: number } | { t: 'op'; v: string }

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const clean = (s: string) =>
  s
    // "10 000" is one number; "1 2" stays two and is refused.
    .replace(/(\d)[ \u00a0](?=\d{3}(?!\d))/g, '$1')
    .replace(/(⁻?)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (_, m, d) => `^(${m && '-'}${[...d].map(c => SUP.indexOf(c)).join('')})`)
    .replace(/\{([^{}/]+)\/([^{}/]+)\}/g, '(($1)/($2))')
    .replace(/[−–—]/g, '-')
    .replace(/[×·∙⋅]/g, '*')
    .replace(/[÷:]/g, '/')
    .replace(/\*\*/g, '^')
    .replace(/(\d),(\d)/g, '$1.$2')

function tokens(src: string): Tok[] {
  const out: Tok[] = []
  const s = clean(src)
  let i = 0
  while (i < s.length) {
    const c = s[i]
    if (/\s/.test(c)) { i++; continue }
    const num = /^\d+(\.\d+)?/.exec(s.slice(i))
    if (num) { out.push({ t: 'num', v: Number(num[0]) }); i += num[0].length; continue }
    if (c === '√') { out.push({ t: 'op', v: '√' }); i++; continue }
    if (s.startsWith('sqrt', i)) { out.push({ t: 'op', v: '√' }); i += 4; continue }
    if ('+-*/^()%'.includes(c)) { out.push({ t: 'op', v: c }); i++; continue }
    throw new Error('Unknown character: ' + c)
  }
  return out
}

/** Works out a plain arithmetic expression. Throws on anything else. */
export function evaluate(src: string): number {
  if (src.length > 200) throw new Error('Expression too long')
  const ts = tokens(src)
  let p = 0
  const peek = (v: string) => ts[p]?.t === 'op' && ts[p].v === v
  const eat = (v: string) => (peek(v) ? (p++, true) : false)

  function sum(): number {
    let a = product()
    for (;;) {
      if (eat('+')) a += product()
      else if (eat('-')) a -= product()
      else return a
    }
  }
  function product(): number {
    let a = unary()
    for (;;) {
      if (eat('*')) a *= unary()
      else if (eat('/')) {
        const b = unary()
        if (b === 0) throw new Error('Division by zero')
        a /= b
      } else return a
    }
  }
  function unary(): number {
    if (eat('-')) return -unary()
    if (eat('+')) return unary()
    return power()
  }
  function power(): number {
    const a = atom()
    return eat('^') ? a ** unary() : a
  }
  function atom(): number {
    if (eat('√')) return percent(Math.sqrt(atom()))
    if (eat('(')) {
      const a = sum()
      if (!eat(')')) throw new Error('Missing )')
      return percent(a)
    }
    const t = ts[p]
    if (t?.t !== 'num') throw new Error('Number expected')
    p++
    return percent(t.v)
  }
  const percent = (a: number) => (eat('%') ? a / 100 : a)

  const r = sum()
  if (p !== ts.length) throw new Error('Unexpected input')
  if (!Number.isFinite(r)) throw new Error('Not a finite number')
  return r
}

export function tryEvaluate(src: string): number | null {
  try { return evaluate(src) } catch { return null }
}

export const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b))

export function gcd(a: number, b: number): number {
  a = Math.abs(a); b = Math.abs(b)
  while (b) [a, b] = [b, a % b]
  return a
}
