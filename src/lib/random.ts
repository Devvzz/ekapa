/** Random numbers that come out the same for the same seed, so a test can be rebuilt after a reload. */
export function random(seed: number) {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    /** A whole number from a to b, both included. */
    int: (a: number, b: number) => a + Math.floor(next() * (b - a + 1)),
    pick: <T>(l: readonly T[]) => l[Math.floor(next() * l.length)],
    shuffle: <T>(l: readonly T[]) => {
      const r = [...l]
      for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [r[i], r[j]] = [r[j], r[i]] }
      return r
    },
  }
}
export type Rng = ReturnType<typeof random>
export const seedOf = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
export const newSeed = () => Math.floor(Math.random() * 2 ** 31)
