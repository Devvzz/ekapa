import type { Question } from '../content/types'
import { gcd } from './calc'
import { random, type Rng } from './random'

/** Exercises with fresh numbers every time. `calc` lets the tests check every answer with the calculator. */
export interface Maker { id: string; name: string; subject: string; topic: string; grade: number; make: (r: Rng) => Question }

const n = (x: number) => String(+x.toFixed(6)).replace('.', ',').replace('-', '−')
/** 12000 → "12 000" */
const big = (x: number) => n(x).replace(/\B(?=(\d{3})+(?!\d))/g, x >= 10000 ? '\u00a0' : '')
const sign = (x: number) => (x < 0 ? `− ${n(-x)}` : `+ ${n(x)}`)
const ask = (q: string, answer: number | string, calc: string, why: string, unit?: string, reduced?: boolean): Question =>
  ({ type: 'input', q, answer: typeof answer === 'number' ? n(answer) : answer, calc, why, ...(unit && { unit }), ...(reduced && { reduced }) })

export const makers: Maker[] = [
  { id: 'radha', name: 'Radha e veprimeve', subject: 'matematike', topic: 'Numri', grade: 6, make: r => {
    const a = r.int(5, 40), b = r.int(2, 9), c = r.int(2, 9)
    return ask(`Sa bën ${a} + ${b} × ${c}?`, a + b * c, `${a}+${b}*${c}`, `Së pari shumëzimi: ${b} × ${c} = ${b * c}. Pastaj ${a} + ${b * c} = ${a + b * c}.`)
  } },
  { id: 'negative', name: 'Numrat negativë', subject: 'matematike', topic: 'Numri', grade: 6, make: r => {
    const a = -r.int(2, 15), b = r.int(2, 20)
    return ask(`Sa bën ${n(a)} + ${b}?`, a + b, `${a}+${b}`, `Nga ${n(a)} lëvizim ${b} hapa djathtas dhe arrijmë te ${n(a + b)}.`)
  } },
  { id: 'thyesat', name: 'Mbledhja e thyesave', subject: 'matematike', topic: 'Numri', grade: 7, make: r => {
    const b = r.pick([2, 3, 4, 5, 6]), d = r.pick([2, 3, 4, 5, 8].filter(x => x !== b)), a = r.int(1, b - 1), c = r.int(1, d - 1)
    const top = a * d + c * b, low = b * d, g = gcd(top, low), ans = low / g === 1 ? String(top / g) : `${top / g}/${low / g}`
    return ask(`Sa bën {${a}/${b}} + {${c}/${d}}? Thjeshtoje.`, ans, `${a}/${b}+${c}/${d}`, `Me emërues ${low}: {${a * d}/${low}} + {${c * b}/${low}} = {${top}/${low}}.${g > 1 ? ` E thjeshtojmë me ${g}.` : ''}`, undefined, true)
  } },
  { id: 'perqindja', name: 'Përqindja', subject: 'matematike', topic: 'Numri', grade: 7, make: r => {
    const p = r.pick([5, 10, 15, 20, 25, 30, 40, 50, 75]), w = r.int(2, 40) * 20
    return ask(`Sa është ${p}% e ${w}?`, w * p / 100, `${w}*${p}/100`, `${w} × ${p} : 100 = ${n(w * p / 100)}.`)
  } },
  { id: 'fuqite', name: 'Fuqitë', subject: 'matematike', topic: 'Numri', grade: 8, make: r => {
    const [b, e] = r.pick([[2, 3], [2, 4], [2, 5], [2, 6], [3, 2], [3, 3], [3, 4], [4, 3], [5, 3], [10, 4], [11, 2], [12, 2], [15, 2]] as const)
    return ask(`Sa bën ${b}${'⁰¹²³⁴⁵⁶'[e]}?`, b ** e, `${b}^${e}`, `${Array(e).fill(b).join(' × ')} = ${n(b ** e)}.`)
  } },
  { id: 'njesite', name: 'Kthimi i njësive', subject: 'matematike', topic: 'Matja', grade: 6, make: r => {
    const [from, to, k] = r.pick([['m', 'cm', 100], ['km', 'm', 1000], ['kg', 'g', 1000], ['L', 'ml', 1000], ['orë', 'minuta', 60], ['m²', 'dm²', 100]] as const), v = r.int(2, 30) / (k === 60 ? 1 : 2)
    return ask(`Sa ${to} janë ${n(v)} ${from}?`, v * k, `${v}*${k}`, `1 ${from} = ${k} ${to}, prandaj ${n(v)} × ${k} = ${n(v * k)}.`, to)
  } },
  { id: 'syprina', name: 'Syprina e trekëndëshit', subject: 'matematike', topic: 'Matja', grade: 7, make: r => {
    const a = r.int(3, 20), h = r.int(2, 12) * 2
    return ask(`Trekëndëshi ka bazë ${a} cm dhe lartësi ${h} cm. Sa është syprina?`, a * h / 2, `${a}*${h}:2`, `${a} × ${h} : 2 = ${n(a * h / 2)}.`, 'cm²')
  } },
  { id: 'vellimi', name: 'Vëllimi i kuboidit', subject: 'matematike', topic: 'Matja', grade: 7, make: r => {
    const a = r.int(2, 9), b = r.int(2, 9), c = r.int(2, 9)
    return ask(`Kuboidi ka përmasa ${a} cm, ${b} cm dhe ${c} cm. Sa është vëllimi?`, a * b * c, `${a}*${b}*${c}`, `${a} × ${b} × ${c} = ${a * b * c}.`, 'cm³')
  } },
  { id: 'kendet', name: 'Këndi i tretë', subject: 'matematike', topic: 'Gjeometria', grade: 7, make: r => {
    const a = r.int(25, 80), b = r.int(25, 80)
    return ask(`Dy kënde të trekëndëshit janë ${a}° dhe ${b}°. Sa është i treti?`, 180 - a - b, `180-${a}-${b}`, `Shuma e këndeve është 180°: 180 − ${a} − ${b} = ${180 - a - b}.`, '°')
  } },
  { id: 'pitagora', name: 'Teorema e Pitagorës', subject: 'matematike', topic: 'Gjeometria', grade: 8, make: r => {
    const t = r.pick([[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29]] as const), k = r.int(1, 4), [a, b, c] = t.map(x => x * k)
    return r.next() < 0.5
      ? ask(`Katetet janë ${a} cm dhe ${b} cm. Sa është hipotenuza?`, c, `√(${a}^2+${b}^2)`, `√(${a}² + ${b}²) = √${a * a + b * b} = ${c}.`, 'cm')
      : ask(`Hipotenuza është ${c} cm, një katet ${a} cm. Sa është kateti tjetër?`, b, `√(${c}^2-${a}^2)`, `√(${c}² − ${a}²) = √${b * b} = ${b}.`, 'cm')
  } },
  { id: 'ekuacione', name: 'Ekuacione lineare', subject: 'matematike', topic: 'Algjebra dhe funksioni', grade: 8, make: r => {
    const x = r.int(-9, 12), a = r.int(2, 9), b = r.int(1, 20) * r.pick([1, -1]), c = a * x + b
    return ask(`Zgjidh: ${a}x ${sign(b)} = ${n(c)}. Sa është x?`, x, `(${c}-(${b})):${a}`, `${a}x = ${n(c - b)}, prandaj x = ${n(c - b)} : ${a}, pra ${n(x)}.`)
  } },
  { id: 'funksioni', name: 'Vlera e funksionit', subject: 'matematike', topic: 'Algjebra dhe funksioni', grade: 9, make: r => {
    const a = r.int(2, 7), b = r.int(-9, 9) || 1, x = r.int(-5, 6)
    return ask(`f(x) = ${a}x ${sign(b)}. Sa është f(${n(x)})?`, a * x + b, `${a}*(${x})+(${b})`, `Vendosim ${n(x)} në vend të x: ${a} × (${n(x)}) ${sign(b)}, pra ${n(a * x + b)}.`)
  } },
  { id: 'kuadratike', name: 'Ekuacione të fuqisë së dytë', subject: 'matematike', topic: 'Algjebra dhe funksioni', grade: 10, make: r => {
    const a = r.int(-6, 5), b = r.int(a + 1, 9), s = a + b, m = a * b
    const mid = s === 0 ? '' : ` ${s > 0 ? '−' : '+'} ${Math.abs(s) === 1 ? '' : Math.abs(s)}x`, end = m === 0 ? '' : ` ${sign(m)}`
    return ask(`Cila është rrënja më e madhe e x²${mid}${end} = 0?`, b, `(${s}+√((${s})^2-4*(${m}))):2`, `Dy numra me shumë ${n(s)} dhe prodhim ${n(m)} janë ${n(a)} dhe ${n(b)}. Më i madhi është ${n(b)}.`)
  } },
  { id: 'vargu', name: 'Progresioni aritmetik', subject: 'matematike', topic: 'Algjebra dhe funksioni', grade: 11, make: r => {
    const a = r.int(-5, 12), d = r.int(2, 9), k = r.int(6, 25)
    return ask(`Vargu fillon ${n(a)}, ${n(a + d)}, ${n(a + 2 * d)}… Cila është kufiza e ${k}-të?`, a + (k - 1) * d, `(${a})+(${k}-1)*${d}`, `Shtohet ${d} çdo herë: ${n(a)} + ${k - 1} × ${d} = ${n(a + (k - 1) * d)}.`)
  } },
  { id: 'derivati', name: 'Derivati në një pikë', subject: 'matematike', topic: 'Algjebra dhe funksioni', grade: 12, make: r => {
    const a = r.int(1, 6), b = r.int(1, 9), x = r.int(1, 5)
    return ask(`f(x) = ${a === 1 ? '' : a}x² + ${b === 1 ? '' : b}x. Sa është f′(${x})?`, 2 * a * x + b, `2*${a}*${x}+${b}`, `f′(x) = ${2 * a}x + ${b}. Për x të barabartë me ${x} del ${2 * a * x + b}.`)
  } },
  { id: 'mesatarja', name: 'Mesatarja', subject: 'matematike', topic: 'Statistika dhe probabiliteti', grade: 6, make: r => {
    const m = r.int(5, 9), a = r.int(1, 3), b = r.int(1, 3), l = r.shuffle([m - a, m + a, m - b, m + b])
    return ask(`Sa është mesatarja e ${l.slice(0, 3).join(', ')} dhe ${l[3]}?`, m, `(${l.join('+')}):4`, `(${l.join(' + ')}) : 4 = ${m}.`)
  } },
  { id: 'probabiliteti', name: 'Probabiliteti', subject: 'matematike', topic: 'Statistika dhe probabiliteti', grade: 8, make: r => {
    const a = r.int(2, 9), b = r.int(2, 9), g = gcd(a, a + b)
    return ask(`Në një qese ka ${a} topa të kuq dhe ${b} blu. Sa është probabiliteti për një të kuq? Shkruaje si thyesë.`, `${a / g}/${(a + b) / g}`, `${a}/${a + b}`, `${a} raste të mira nga ${a + b} gjithsej.`)
  } },
  { id: 'dendesia', name: 'Dendësia', subject: 'fizike', topic: 'Bazat e fizikës', grade: 7, make: r => {
    const d = r.pick([0.8, 0.9, 1.2, 2.5, 2.7, 7.8, 8.9]), v = r.int(2, 20) * 10
    return ask(`Masa është ${n(d * v)} g, vëllimi ${v} cm³. Sa është dendësia?`, d, `${+(d * v).toFixed(6)}:${v}`, `${n(d * v)} : ${v} = ${n(d)}.`, 'g/cm³')
  } },
  { id: 'shpejtesia', name: 'Shpejtësia, rruga, koha', subject: 'fizike', topic: 'Kinematika', grade: 7, make: r => {
    const v = r.int(4, 24) * 5, t = r.int(2, 6), k = r.int(0, 2)
    return k === 0 ? ask(`Makina bën ${v * t} km në ${t} orë. Sa është shpejtësia mesatare?`, v, `${v * t}:${t}`, `${v * t} : ${t} = ${v}.`, 'km/h')
      : k === 1 ? ask(`Me ${v} km/h, sa km bën treni në ${t} orë?`, v * t, `${v}*${t}`, `${v} × ${t} = ${v * t}.`, 'km')
        : ask(`Sa orë duhen për ${v * t} km me ${v} km/h?`, t, `${v * t}:${v}`, `${v * t} : ${v} = ${t}.`, 'orë')
  } },
  { id: 'forca', name: 'Ligji i dytë i Njutonit', subject: 'fizike', topic: 'Dinamika', grade: 9, make: r => {
    const m = r.int(2, 20), a = r.int(2, 9)
    return r.next() < 0.5 ? ask(`Sa forcë i jep ${m} kg një nxitim ${a} m/s²?`, m * a, `${m}*${a}`, `F = m × a: ${m} × ${a} = ${m * a}.`, 'N')
      : ask(`Forca ${m * a} N vepron mbi ${m} kg. Sa është nxitimi?`, a, `${m * a}:${m}`, `a = F : m: ${m * a} : ${m} = ${a}.`, 'm/s²')
  } },
  { id: 'energjia', name: 'Energjia kinetike dhe potenciale', subject: 'fizike', topic: 'Puna dhe energjia', grade: 9, make: r => {
    const m = r.int(1, 10) * 2, v = r.int(2, 9)
    return r.next() < 0.5 ? ask(`Sa është energjia kinetike e ${m} kg me ${v} m/s?`, m * v * v / 2, `${m}*${v}^2:2`, `${m} × ${v}² : 2 = ${m * v * v / 2}.`, 'J')
      : ask(`Sa është energjia potenciale e ${m} kg në lartësi ${v} m (g = 10 N/kg)?`, m * 10 * v, `${m}*10*${v}`, `${m} × 10 × ${v} = ${m * 10 * v}.`, 'J')
  } },
  { id: 'omi', name: 'Ligji i Omit', subject: 'fizike', topic: 'Rryma elektrike', grade: 9, make: r => {
    const i = r.int(1, 8), o = r.int(2, 25)
    return r.next() < 0.5 ? ask(`U = ${i * o} V dhe R = ${o} Ω. Sa është rryma?`, i, `${i * o}:${o}`, `I = U : R: ${i * o} : ${o} = ${i}.`, 'A')
      : ask(`Rryma ${i} A kalon nëpër ${o} Ω. Sa është tensioni?`, i * o, `${i}*${o}`, `U = I × R: ${i} × ${o} = ${i * o}.`, 'V')
  } },
  { id: 'moli', name: 'Moli dhe masa', subject: 'kimi', topic: 'Barazimet dhe stekiometria', grade: 10, make: r => {
    const [f, M] = r.pick([['H₂O', 18], ['CO₂', 44], ['NaOH', 40], ['O₂', 32], ['CH₄', 16], ['CaCO₃', 100], ['NH₃', 17]] as const), k = r.pick([0.5, 2, 3, 4, 5])
    return r.next() < 0.5 ? ask(`Sa mol janë ${n(k * M)} g ${f} (M = ${M} g/mol)?`, k, `${k * M}:${M}`, `${n(k * M)} : ${M} = ${n(k)}.`, 'mol')
      : ask(`Sa gram janë ${n(k)} mol ${f} (M = ${M} g/mol)?`, k * M, `${k}*${M}`, `${n(k)} × ${M} = ${n(k * M)}.`, 'g')
  } },
  { id: 'neutronet', name: 'Protone dhe neutrone', subject: 'kimi', topic: 'Struktura e atomit', grade: 8, make: r => {
    const [e, Z, A] = r.pick([['Karboni', 6, 12], ['Natriumi', 11, 23], ['Alumini', 13, 27], ['Squfuri', 16, 32], ['Kalciumi', 20, 40], ['Hekuri', 26, 56], ['Fluori', 9, 19], ['Fosfori', 15, 31]] as const)
    return ask(`${e} ka Z = ${Z} dhe A = ${A}. Sa neutrone ka?`, A - Z, `${A}-${Z}`, `${A} − ${Z} = ${A - Z}.`)
  } },
  { id: 'binar', name: 'Nga binar në dhjetor', subject: 'teknologji', topic: 'Bazat e kompjuterit', grade: 9, make: r => {
    const v = r.int(4, 31), b = v.toString(2), parts = [...b].map((c, i) => (c === '1' ? 2 ** (b.length - 1 - i) : 0)).filter(Boolean)
    return ask(`Sa është ${b} (binar) në sistemin dhjetor?`, v, parts.join('+'), `Mblidhen vendet me 1: ${parts.join(' + ')}, pra ${v}.`)
  } },
  { id: 'zbritja', name: 'Zbritjet në dyqan', subject: 'ekonomi', topic: 'Financat dhe sipërmarrja', grade: 8, make: r => {
    const p = r.pick([10, 15, 20, 25, 30, 40, 50]), c = r.int(4, 60) * 200
    return ask(`Çmimi ${big(c)} lekë, zbritje ${p}%. Sa paguan?`, c * (100 - p) / 100, `${c}*(100-${p})/100`, `Zbritja është ${big(c * p / 100)} lekë. Mbeten ${big(c * (100 - p) / 100)}.`, 'lekë')
  } },
  { id: 'interesi', name: 'Interesi i thjeshtë', subject: 'ekonomi', topic: 'Shteti dhe paraja', grade: 10, make: r => {
    const c = r.int(2, 50) * 10000, p = r.int(2, 8), t = r.int(1, 5)
    return ask(`${big(c)} lekë me interes të thjeshtë ${p}% në vit, për ${t} ${t === 1 ? 'vit' : 'vjet'}. Sa lekë është interesi?`, c * p * t / 100, `${c}*${p}/100*${t}`, `Çdo vit ${big(c * p / 100)} lekë, ${t} herë: ${big(c * p * t / 100)}.`, 'lekë')
  } },
  { id: 'barazimi', name: 'Pika e barazimit', subject: 'biznes', topic: 'Burimet dhe paratë', grade: 10, make: r => {
    const m = r.int(2, 20) * 10, v = r.int(2, 20) * 10, q = r.int(5, 60) * 10
    return ask(`Kosto fikse ${big(m * q)} lekë, çmimi ${m + v}, kostoja variabile ${v} lekë për copë. Sa copë duhen për barazim?`, q, `${m * q}:(${m + v}-${v})`, `Marzhi është ${m + v} − ${v} = ${m}. Pastaj ${big(m * q)} : ${m} = ${q}.`, 'copë')
  } },
  { id: 'tvsh', name: 'TVSH 21% (nga 2027)', subject: 'biznes', topic: 'Burimet dhe paratë', grade: 9, make: r => {
    const c = r.int(2, 50) * 1000
    return r.next() < 0.5 ? ask(`Mall ${big(c)} lekë pa TVSH. Sa lekë është TVSH-ja 21%?`, c * 0.21, `${c}*21/100`, `${big(c)} × 0,21 = ${big(c * 0.21)}.`, 'lekë')
      : ask(`Mall ${big(c)} lekë pa TVSH. Sa kushton me TVSH 21%?`, c * 1.21, `${c}*121/100`, `${big(c)} × 1,21 = ${big(c * 1.21)}.`, 'lekë')
  } },
  // The high level: grades 11 and 12.
  { id: 'derivati-pike', name: 'Derivati në një pikë', subject: 'matematike', topic: 'Algjebra dhe funksioni', grade: 12, make: r => {
    const a = r.int(1, 5), b = r.int(-6, 6) || 2, c = r.int(1, 9), x = r.pick([-3, -2, -1, 1, 2, 3])
    return ask(`f(x) = ${a === 1 ? '' : a}x³ ${sign(b)}x² ${sign(c)}x. Sa është f′(${n(x)})?`, 3 * a * x * x + 2 * b * x + c, `3*${a}*(${x})^2+2*(${b})*(${x})+${c}`, `f′(x) = ${3 * a}x² ${sign(2 * b)}x ${sign(c)}. Zëvendëso x = ${n(x)}.`)
  } },
  { id: 'derivati-i-perbere', name: 'Rregulli zinxhir', subject: 'matematike', topic: 'Algjebra dhe funksioni', grade: 12, make: r => {
    const a = r.int(2, 5), b = r.int(-7, 7) || 1, k = r.pick([3, 4]), x = r.int(-2, 3), u = a * x + b
    return ask(`f(x) = (${a}x ${sign(b)})${k === 3 ? '³' : '⁴'}. Sa është f′(${n(x)})?`, k * a * u ** (k - 1), `${k}*${a}*(${a}*(${x})+(${b}))^${k - 1}`, `f′(x) = ${k} × (${a}x ${sign(b)})${k === 3 ? '²' : '³'} × ${a}. Kllapa te x = ${n(x)} është ${n(u)}.`)
  } },
  { id: 'integrali-i-caktuar', name: 'Integrali i caktuar', subject: 'matematike', topic: 'Algjebra dhe funksioni', grade: 12, make: r => {
    const a = 3 * r.int(1, 4), b = 2 * r.int(1, 6), lo = r.int(0, 2), hi = lo + r.int(1, 3), F = (x: number) => a / 3 * x ** 3 + b / 2 * x * x
    return ask(`Njehso integralin e f(x) = ${a}x² + ${b}x nga ${lo} te ${hi}.`, F(hi) - F(lo), `(${a}/3*${hi}^3+${b}/2*${hi}^2)-(${a}/3*${lo}^3+${b}/2*${lo}^2)`, `Primitivja F(x) = ${a === 3 ? '' : a / 3}x³ + ${b === 2 ? '' : b / 2}x². F(${hi}) − F(${lo}) = ${n(F(hi))} − ${n(F(lo))}.`)
  } },
  { id: 'limiti', name: 'Limiti 0/0', subject: 'matematike', topic: 'Algjebra dhe funksioni', grade: 12, make: r => {
    const a = r.int(1, 9), b = r.int(-9, 9)
    const s = b - a, p = -a * b, m = s === 0 ? '' : ` ${s < 0 ? '−' : '+'} ${Math.abs(s) === 1 ? '' : Math.abs(s)}x`, k = p === 0 ? '' : ` ${sign(p)}`
    return ask(`Gjej limitin e (x²${m}${k}) : (x − ${a}) kur x → ${a}.`, a + b, `${a}+(${b})`, `Numëruesi faktorizohet (x − ${a})(x ${sign(b)}). Pas thjeshtimit mbetet x ${sign(b)}, te x = ${a}.`)
  } },
  { id: 'dallori', name: 'Dallori', subject: 'matematike', topic: 'Algjebra dhe funksioni', grade: 10, make: r => {
    const a = r.int(1, 5), b = r.int(-9, 9) || 3, c = r.int(-6, 6) || 1
    return ask(`Sa është dallori i ${a === 1 ? '' : a}x² ${sign(b)}x ${sign(c)} = 0?`, b * b - 4 * a * c, `(${b})^2-4*${a}*(${c})`, `D = b² − 4ac, me a = ${a}, b = ${n(b)}, c = ${n(c)}.`)
  } },
  { id: 'logaritmi', name: 'Logaritmet', subject: 'matematike', topic: 'Numri', grade: 11, make: r => {
    const b = r.pick([2, 3, 5]), x = r.int(1, 4), y = r.int(1, b === 5 ? 2 : 4), low = '₀₁₂₃₄₅'[b]
    return ask(`Sa bën log${low}${b ** x} + log${low}${b ** y}?`, x + y, `${x}+${y}`, `log${low}${b ** x} është ${x} dhe log${low}${b ** y} është ${y}. Shuma është ${x + y}.`)
  } },
  { id: 'kombinimet', name: 'Kombinimet', subject: 'matematike', topic: 'Statistika dhe probabiliteti', grade: 11, make: r => {
    const m = r.int(4, 10), k = r.pick([2, 3]), v = k === 2 ? m * (m - 1) / 2 : m * (m - 1) * (m - 2) / 6
    return ask(`Në sa mënyra zgjidhen ${k} nxënës nga ${m}?`, v, k === 2 ? `${m}*${m - 1}:2` : `${m}*${m - 1}*${m - 2}:6`, `Radha nuk ka rëndësi: ${k === 2 ? `${m} × ${m - 1} : 2` : `${m} × ${m - 1} × ${m - 2} : 6`} = ${v}.`)
  } },
  { id: 'vektoret-prodhimi', name: 'Prodhimi numerik', subject: 'matematike', topic: 'Matja', grade: 12, make: r => {
    const [a, b, c, d] = [0, 0, 0, 0].map(() => r.int(-7, 9))
    return ask(`Gjej prodhimin numerik të vektorëve (${n(a)}; ${n(b)}) dhe (${n(c)}; ${n(d)}).`, a * c + b * d, `(${a})*(${c})+(${b})*(${d})`, `Shumëzo koordinatat përkatëse dhe mblidhi: ${n(a * c)} dhe ${n(b * d)}.`)
  } },
  { id: 'hedhja', name: 'Hedhja vertikale', subject: 'fizike', topic: 'Kinematika', grade: 11, make: r => {
    const v = 2 * r.int(4, 30)
    return ask(`Një trup hidhet lart me ${v} m/s (g = 10 m/s²). Sa është lartësia më e madhe?`, v * v / 20, `${v}^2:(2*10)`, `Në majë v = 0, prandaj h = v² : (2g) = ${v * v} : 20.`, 'm')
  } },
  { id: 'rrethore', name: 'Forca qendërsynuese', subject: 'fizike', topic: 'Dinamika', grade: 11, make: r => {
    const m = r.int(1, 8), v = r.int(2, 10), R = r.pick([1, 2, 4, 5])
    return ask(`Trupi ${m} kg lëviz me ${v} m/s në rreth me rreze ${R} m. Sa është forca qendërsynuese?`, m * v * v / R, `${m}*${v}^2:${R}`, `F = mv² : R = ${m} × ${v * v} : ${R}.`, 'N')
  } },
  { id: 'rezistencat', name: 'Rezistorët në paralel', subject: 'fizike', topic: 'Rryma elektrike', grade: 11, make: r => {
    const [a, b] = r.pick([[3, 6], [4, 12], [6, 12], [10, 15], [20, 30], [5, 20], [12, 36], [8, 24], [6, 30], [10, 40], [14, 35], [9, 18]] as const), s = r.int(1, 10)
    return ask(`Rezistorët ${a} Ω dhe ${b} Ω janë në paralel, dhe në seri me ta ka një tjetër ${s} Ω. Sa është rezistenca e plotë?`, a * b / (a + b) + s, `${a}*${b}:(${a}+${b})+${s}`, `Në paralel: ${a * b} : ${a + b} = ${n(a * b / (a + b))} Ω. Pastaj shto ${s} Ω.`, 'Ω')
  } },
  { id: 'fotoefekti', name: 'Efekti fotoelektrik', subject: 'fizike', topic: 'Fizika kuantike', grade: 12, make: r => {
    const w = r.int(20, 45), e = w + r.int(5, 60)
    return ask(`Fotoni ka energji ${n(e / 10)} eV, puna e daljes është ${n(w / 10)} eV. Sa është energjia kinetike më e madhe e elektronit?`, (e - w) / 10, `(${e}-${w}):10`, `Ek = hf − A = ${n(e / 10)} − ${n(w / 10)} = ${n((e - w) / 10)} eV.`, 'eV')
  } },
  { id: 'hesi', name: 'Entalpia e reaksionit', subject: 'kimi', topic: 'Termokimia dhe kinetika', grade: 12, make: r => {
    const p = -r.int(20, 80) * 10, q = -r.int(5, 19) * 10
    return ask(`Reaktantët kanë entalpi formimi ${n(q)} kJ gjithsej, produktet ${n(p)} kJ. Sa është ΔH?`, p - q, `${p}-(${q})`, `ΔH = produktet − reaktantët = ${n(p)} − (${n(q)}) = ${n(p - q)} kJ.`, 'kJ')
  } },
  { id: 'titullimi', name: 'Titullimi', subject: 'kimi', topic: 'Acidet, bazat dhe kripërat', grade: 11, make: r => {
    const va = r.pick([10, 20, 25, 40, 50]), cb = r.int(1, 8), vb = va * r.pick([1, 2, 3, 4]) / 2, c = cb / 10 * vb / va
    return ask(`${va} ml HCl asnjanësohen me ${n(vb)} ml NaOH ${n(cb / 10)} mol/L. Sa është përqendrimi i acidit?`, c, `${cb}/10*${vb}/${va}`, `HCl dhe NaOH veprojnë 1 me 1: c = ${n(cb / 10)} × ${n(vb)} : ${va}.`, 'mol/L')
  } },
  { id: 'renditja-kuantike', name: 'Elektronet në nivel', subject: 'kimi', topic: 'Struktura e atomit', grade: 12, make: r => {
    const z = r.int(3, 18), out = z <= 10 ? z - 2 : z - 10
    return ask(`Sa elektrone ka në shtresën e jashtme atomi me Z = ${z}?`, out, z <= 10 ? `${z}-2` : `${z}-10`, `${z <= 10 ? 'Shtresa e parë mban 2' : 'Dy shtresat e para mbajnë 10'}, mbeten ${out}.`)
  } },
  { id: 'multiplikatori', name: 'Multiplikatori', subject: 'ekonomi', topic: 'Shteti dhe paraja', grade: 12, make: r => {
    const p = r.pick([50, 60, 75, 80, 90]), g = 10 * r.int(1, 12)
    return ask(`Prirja marxhinale për konsum është ${n(p / 100)}. Shteti shpenzon ${g} miliardë lekë më shumë. Me sa miliardë rritet PBB-ja në modelin e thjeshtë?`, g * 100 / (100 - p), `${g}*100:(100-${p})`, `Multiplikatori është 1 : (1 − ${n(p / 100)}) = ${n(100 / (100 - p))}. Shumëzoje me ${g}.`)
  } },
]
const index = new Map(makers.map(m => [m.id, m]))
export const makerOf = (id: string) => index.get(id)
export const make = (id: string, seed: number) => index.get(id)?.make(random(seed))
