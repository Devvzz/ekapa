// Uses the installed test app on a connected phone or emulator. Build and install it first (see LAUNCH.md).
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { _android } from 'playwright-core'
const adb = (...a) => execFileSync(join(process.env.ANDROID_HOME ?? join(process.env.LOCALAPPDATA, 'Android/Sdk'), 'platform-tools/adb'), a, { encoding: 'utf8' }).trim()
const app = 'xyz.ekapa.meso', ok = (a, m) => { if (!a) throw new Error(m); console.log('ok   ', m) }, wait = ms => new Promise(r => setTimeout(r, ms))
adb('shell', 'am', 'start', '-n', app + '/.MainActivity'); await wait(1500)
const [phone] = await _android.devices(), view = await phone.webView({ pkg: app }), p = await view.page(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.setDefaultTimeout(10_000)
const go = async h => { await p.evaluate(x => { location.hash = x }, h); await wait(400) }, h1 = () => p.locator('main h1').first().innerText()
await go(''); await go('mesimet'); const list = await h1(); await go('ekuacionet'); const lesson = await h1(); ok(list && lesson !== list, 'opens a lesson: ' + lesson)
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); await wait(800); ok(await h1() === list, 'the back button goes one page back')
const top = await p.evaluate(() => ({ top: document.querySelector('header').getBoundingClientRect().top, inset: getComputedStyle(document.documentElement).getPropertyValue('--safe-area-inset-top'), wide: document.documentElement.scrollWidth > innerWidth })); ok(!top.wide, 'not too wide ' + JSON.stringify(top))
adb('shell', 'pm', 'grant', app, 'android.permission.POST_NOTIFICATIONS'); await go('cilesimet'); await p.locator('#remind').fill('17:30'); await p.locator('section', { has: p.locator('#remind') }).getByRole('button', { name: 'Ruaje' }).click(); await p.getByText('Çdo ditë në orën 17:30').waitFor(); ok(adb('shell', 'dumpsys', 'alarm').includes(app), 'the phone has the reminder')
await p.getByRole('button', { name: 'Hiqe' }).click(); await p.getByText('U hoq.').waitFor(); ok(true, 'the reminder can be removed')
await go(''); ok(errors.length === 0, 'no errors ' + errors.join()); await phone.close()
