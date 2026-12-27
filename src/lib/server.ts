// The connection to our own server. Used only by the real website and the phone app; the claude.ai page never needs it.
import { AiError, type AiCode } from './errors'
import type { JobName } from './jobs'
import { limits } from './progress'
import { refresh } from './store'

const mode = import.meta.env.MODE
/** The website without our server, for hosts that only keep files. The AI is off there. */
export const isStatic = mode === 'static'
export const isWeb = mode === 'web' || isStatic, isApp = mode === 'app'
/** The website asks its own address. The phone app needs the full address when it is built. */
const API = isApp ? String(import.meta.env.VITE_API ?? '').replace(/\/$/, '') : ''
export const site = isWeb ? location.origin : API
export const contact = String(import.meta.env.VITE_CONTACT ?? '')
export const hasServer = mode === 'web' || (isApp && API !== '')

export interface Me { plan: 'free' | 'premium'; until: string | null; photos: number; followups: number; ai: boolean }
export let me: Me | null = null

const read = (k: string) => { try { return localStorage.getItem(k) ?? '' } catch { return '' } }
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* works until the app is closed */ } }
let ticket = read('meso.device'), agreed = read('meso.ai-ok') === '1'
export const agree = () => { agreed = true; keep('meso.ai-ok', '1') }

const codes: AiCode[] = ['down', 'busy', 'cut', 'quota', 'off', 'refused']
async function post(path: string, body: object, signal?: AbortSignal): Promise<any> {
  const send = () => fetch(API + '/api/' + path, { method: 'POST', signal, headers: { 'content-type': 'application/json', ...(ticket ? { authorization: 'Bearer ' + ticket } : {}) }, body: JSON.stringify(body) })
  const reply = async (r: Response) => { try { return await r.json() } catch { throw new AiError(signal?.aborted ? 'stopped' : 'down') } }
  let r = await send()
  // No ticket yet, or the server no longer knows it: get a new one, once.
  if (r.status === 401 && path !== 'device') { ticket = String((await post('device', {}, signal)).ticket ?? ''); keep('meso.device', ticket); r = await send() }
  const o = await reply(r)
  if (o?.error) throw new AiError(codes.includes(o.error) ? o.error : 'down')
  return o
}

const base64 = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = () => no(new AiError('down')); r.readAsDataURL(b) })

export async function askServer(job: JobName, params: object, images: Blob[], _long: boolean, signal: AbortSignal): Promise<string> {
  if (!agreed) throw new AiError('consent')
  const o = await post('ask', { job, params, images: await Promise.all(images.map(base64)) }, signal)
  if (typeof o?.text !== 'string') throw new AiError('down')
  return o.text
}

function take(o: Me) { me = o; limits.photos = o.photos; limits.followups = o.followups; refresh() }
/** What this device may do today. Without a connection the free numbers stay. */
export async function hello() {
  if (!hasServer) return
  try { take(await post('me', {})) } catch { /* lessons need no server */ }
}
export async function useCode(code: string): Promise<'ok' | 'wrong' | 'full' | 'old' | 'down'> {
  try { const o = await post('code', { code }); if (o.result === 'ok') take(o.me); return o.result } catch { return 'down' }
}
export async function sendReport(r: { exercise: string; answer: string; version: string }): Promise<boolean> {
  try { await post('report', r); return true } catch { return false }
}
/** Deletes what the server knows about this device. */
export async function forgetMe(): Promise<boolean> {
  if (!hasServer || !ticket) return true
  try { await post('forget', {}) } catch { return false }
  ticket = ''; agreed = false; me = null; try { localStorage.removeItem('meso.device'); localStorage.removeItem('meso.ai-ok') } catch { /* nothing was kept */ }
  return true
}
