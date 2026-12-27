// Things only an installed app or the website can do: work offline, be installed, remind once a day.
import { log } from './log'
import { isApp, isWeb } from './server'
import { refresh } from './store'

interface InstallEvent extends Event { prompt: () => Promise<void> }
let offer: InstallEvent | null = null
export const canInstall = () => offer !== null
export async function install() { const o = offer; offer = null; refresh(); await o?.prompt() }
export const isInstalled = () => isApp || matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
export const isIphone = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export function startWeb() {
  if (isWeb) {
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e as InstallEvent; refresh() })
    addEventListener('appinstalled', () => { offer = null; refresh() })
    navigator.serviceWorker?.register('/sw.js').catch(e => log('error', 'Offline copy: ' + e?.message))
  }
  if (isApp) void import('@capacitor/app').then(({ App }) => App.addListener('backButton', () => { if (location.hash.length > 1 && history.length > 1) history.back(); else void App.exitApp() })).catch(e => log('error', 'Back button: ' + e?.message))
}

// ---- the daily reminder, only in the phone app ----
const KEY = 'meso.remind', ID = 1
export const reminder = () => { try { return localStorage.getItem(KEY) ?? '' } catch { return '' } }
/** `time` is "17:30", or empty to stop. Says whether the phone allowed it. */
export async function remind(time: string): Promise<boolean> {
  if (!isApp) return false
  try {
    const { LocalNotifications: N } = await import('@capacitor/local-notifications')
    await N.cancel({ notifications: [{ id: ID }] })
    if (!time) { localStorage.removeItem(KEY); return true }
    if ((await N.requestPermissions()).display !== 'granted') { localStorage.removeItem(KEY); return false }
    const [hour, minute] = time.split(':').map(Number)
    await N.schedule({ notifications: [{ id: ID, title: 'Ekapa', body: 'Pesë pyetje për sot? Mjaftojnë pak minuta.', isExactNotification: false, schedule: { on: { hour, minute }, allowWhileIdle: true } }] })
    localStorage.setItem(KEY, time); return true
  } catch (e) { log('error', 'Reminder: ' + (e as Error)?.message); return false }
}
