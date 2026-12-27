// Error and activity log for the debug screen. It never holds photos, typed text or names.

export interface LogLine { at: number; kind: 'error' | 'step' | 'ai'; text: string }
const lines: LogLine[] = []
const subs = new Set<() => void>()
let snap: readonly LogLine[] = []

export function log(kind: LogLine['kind'], text: string) {
  lines.unshift({ at: Date.now(), kind, text: text.slice(0, 300) })
  lines.length = Math.min(lines.length, 80)
  snap = [...lines]
  subs.forEach(f => f())
}
export const logSnapshot = () => snap
export const onLog = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

export function catchErrors() {
  window.addEventListener('error', e => log('error', e.message || 'Unknown error'))
  window.addEventListener('unhandledrejection', e => log('error', 'Promise: ' + String(e.reason?.message ?? e.reason)))
}
