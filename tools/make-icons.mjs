// Draws the icons once: node tools/make-icons.mjs
import { readFileSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
const font = readFileSync('node_modules/@fontsource-variable/rubik/files/rubik-latin-wght-normal.woff2').toString('base64')
let b; for (const channel of ['msedge', 'chrome']) try { b = await chromium.launch({ channel }); break } catch { /* next */ }
const p = await b.newPage()
// k: how much of the square the letter fills. Masked icons are cut round by the phone, so theirs is smaller.
async function icon(path, size, k, round, back = true) {
  await p.setViewportSize({ width: size, height: size })
  await p.setContent(`<style>@font-face{font-family:R;src:url(data:font/woff2;base64,${font});font-weight:300 900}body{margin:0}div{width:${size}px;height:${size}px;display:grid;place-items:center;border-radius:${round * 100}%;${back ? `background:linear-gradient(#ffffff2e ${size / 96}px,transparent 0) 0 0/${size / 8}px ${size / 8}px,linear-gradient(90deg,#ffffff2e ${size / 96}px,transparent 0) 0 0/${size / 8}px ${size / 8}px,#d6321d` : ''}}span{font:700 ${size * k}px/1 R;color:#fff;transform:translateY(-${size * k * 0.03}px)}</style><div><span>ë</span></div>`)
  await p.evaluate(() => document.fonts.ready)
  await p.screenshot({ path, omitBackground: true })
}
await icon('web/icon-192.png', 192, 0.86, 0.2); await icon('web/icon-512.png', 512, 0.86, 0.2); await icon('web/icon-mask.png', 512, 0.62, 0); await icon('web/icon-180.png', 180, 0.8, 0)
const res = 'android/app/src/main/res/'
if (process.argv[2] === 'android') for (const [d, n] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
  mkdirSync(`${res}mipmap-${d}`, { recursive: true })
  await icon(`${res}mipmap-${d}/ic_launcher.png`, n, 0.86, 0.2); await icon(`${res}mipmap-${d}/ic_launcher_round.png`, n, 0.7, 0.5); await icon(`${res}mipmap-${d}/ic_launcher_foreground.png`, n * 2.25, 0.5, 0, false)
}
await b.close()
