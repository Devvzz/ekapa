// Puts several screenshots side by side for a quick look.
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'msedge' }).catch(() => chromium.launch({ channel: 'chrome' }))
const sheets = { s1: ['320-light-home', '320-light-mesimet', '320-light-provimet', '320-light-lenda-kimi', '375-dark-home'], s2: ['exam', 'result', '320-light-provim-pkab-matematike', '375-dark-kuizi-i-dites', '375-dark-skenderbeu'], s3: ['1366-light-home', '1366-dark-mesimet'], s4: ['1366-light-provimet', '1366-dark-perparimi'], s5: ['1366-light-lenda-kimi', '1366-dark-ese'] }
if (process.argv[2]) { for (const k in sheets) delete sheets[k]; sheets.pick = process.argv.slice(2) }
await Promise.all(Object.entries(sheets).map(async ([n, l]) => {
  const p = await b.newPage({ viewport: { width: 1500, height: 1500 } })
  await p.setContent(`<body style="margin:0;display:flex;gap:8px;background:#777;align-items:flex-start">${l.map(f => `<img style="flex:1;min-width:0" src="data:image/png;base64,${readFileSync(`e2e/shots/${f}.png`, 'base64')}">`).join('')}`)
  await p.screenshot({ path: `e2e/shots/_${n}.png` })
}))
await b.close()
