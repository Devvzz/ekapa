import { useSyncExternalStore } from 'react'
import { countToday, dayKey, fresh, repair, type State } from './progress'

const KEY = 'meso.v1'
const DEBUG_KEY = 'meso.debug'

export interface Debug {
  practice: boolean; offline: boolean; down: boolean; limit: boolean; cut: boolean; blurry: boolean; slow: boolean
  dayOffset: number
}
const noDebug: Debug = { practice: false, offline: false, down: false, limit: false, cut: false, blurry: false, slow: false, dayOffset: 0 }

export let storageWorks = true
function read(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null }
}
function write(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)); storageWorks = true } catch { storageWorks = false }
}

let state: State = repair(read(KEY))
let debug: Debug = { ...noDebug, ...((read(DEBUG_KEY) as Partial<Debug> | null) ?? {}) }
const subs = new Set<() => void>()
const tell = () => subs.forEach(f => f())
/** Draws every screen again after something outside the saved progress changed. */
export function refresh() { state = { ...state }; tell() }
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

/** Kept only while the app is open: where a quiz was left, and notes not sent yet. */
export const memory = {
  paused: new Map<string, { i: number; wrong: number[] }>(), notes: '',
  /** Pages chosen for "Nga libri im" but not read yet. */
  pages: [] as { id: number; blob: Blob; url: string; name: string }[],
  /** Texts not sent yet and tests that are running, by the book and the technique. */
  texts: new Map<string, string>(), tests: new Map<string, { end: number; answers: string[] }>(),
  talks: new Map<string, { me: string; ai: string }[]>(),
  /** The focus timer, see screens/Extra. */
  focus: null as { end: number; rest: boolean; over: boolean; work: number; rounds: number } | null,
}
const forget = () => { memory.paused.clear(); memory.notes = ''; memory.pages = []; memory.texts.clear(); memory.tests.clear(); memory.talks.clear() }

export const get = () => state
export function update(f: (s: State) => State) { state = countToday(state, f(state), today()); write(KEY, state); tell() }
/** Puts a saved copy in the place of everything here. */
export function replace(s: State) { state = s; forget(); write(KEY, state); tell() }
export function wipe() {
  state = fresh(); forget()
  try { localStorage.removeItem(KEY) } catch { storageWorks = false }
  tell()
}
export const useStore = () => useSyncExternalStore(subscribe, get)

export const getDebug = () => debug
export function setDebug(p: Partial<Debug>) { debug = { ...debug, ...p }; write(DEBUG_KEY, debug); tell() }
export const resetDebug = () => setDebug(noDebug)
export const useDebug = () => useSyncExternalStore(subscribe, getDebug)

// Another tab saved something: take it over, so two tabs never undo each other's work.
if (typeof window !== 'undefined') window.addEventListener('storage', e => {
  if (e.key === KEY) { state = repair(read(KEY)); tell() }
})

export const today = () => {
  const d = new Date()
  d.setDate(d.getDate() + debug.dayOffset)
  return dayKey(d)
}
