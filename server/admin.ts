// For the owner, npm run admin. With DATABASE_URL in .env it reaches the database of the website on Vercel
import { config } from './config'
import { month, openDb, today } from './db'

const [cmd = '', ...rest] = process.argv.slice(2), c = config(process.env), db = await openDb(c.db)
const help = `npm run admin -- status                     money, requests, devices
npm run admin -- code "Klasa 9A" 30 2027-06-30   premium code for 30 devices until that day
npm run admin -- codes                      all codes and how many places are used
npm run admin -- end 1a2b3c4d               ends a code (id from "codes")
npm run admin -- reports                    answers that students marked as wrong
npm run admin -- off | on                   switches the AI off or on; lessons keep working`
const usd = (n: number) => '$' + n.toFixed(n < 1 ? 4 : 2)
if (cmd === 'status') {
  const m = await db.spent(month()), d = await db.spent(today())
  console.log(`AI: ${await db.aiOn() ? 'on' : 'OFF'}, ${c.model}
This month: ${usd(m.usd)} of ${usd(c.capMonth)} (${Math.round(100 * m.usd / c.capMonth)}%), ${m.asks} requests, ${m.failed} failed
Today: ${usd(d.usd)} of ${usd(c.capDay)}, ${d.asks} requests, ${await db.devicesToday()} devices${m.asks ? `\nOne request costs about ${usd(m.usd / m.asks)}` : ''}`)
} else if (cmd === 'code') {
  const [label, places, until] = rest, n = Number(places)
  if (!label || !Number.isInteger(n) || n < 1 || n > 5000 || !/^\d{4}-\d\d-\d\d$/.test(until ?? '') || Number.isNaN(Date.parse(until)) || until < today()) { console.error(help); process.exitCode = 1 }
  else console.log(`${await db.newCode(label, n, until)}\nWrite it down now: it is stored only as a fingerprint and cannot be shown again.`)
} else if (cmd === 'codes') console.table(await db.codes())
else if (cmd === 'end') console.log(await db.endCode(rest[0] ?? '') ? 'Ended.' : 'No code with this id.')
else if (cmd === 'reports') for (const r of await db.reports()) console.log(`#${r.id}  ${r.day}  v${r.version}\n  ${r.exercise.replace(/\n/g, '\n  ')}\n  => ${r.answer.replace(/\n/g, '\n  ')}\n`)
else if (cmd === 'off' || cmd === 'on') { await db.switchAi(cmd === 'on'); console.log(`The AI is ${cmd}.`) }
else console.log(help)
await db.close()
