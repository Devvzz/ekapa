// What only the real website and the phone app show: the plan, installing, the reminder and the privacy page.
import { useState } from 'react'
import { canInstall, install, isInstalled, isIphone, remind, reminder } from '../lib/install'
import { contact, forgetMe, hasServer, isApp, isStatic, isWeb, me, useCode } from '../lib/server'
import { useStore } from '../lib/store'
import { Title } from '../ui/bits'

const says = { ok: 'Premium u hap në këtë pajisje.', wrong: 'Ky kod nuk është i saktë. Kontrolloje dhe provo përsëri.', full: 'Ky kod është përdorur në të gjitha pajisjet e lejuara.', old: 'Ky kod ka skaduar.', down: 'Serveri nuk u përgjigj. Provo përsëri pas pak.' }
const date = (d: string) => { const [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x).toLocaleDateString('sq') }

function Premium() {
  useStore()
  const [code, setCode] = useState(''), [say, setSay] = useState(''), [busy, setBusy] = useState(false)
  if (!hasServer) return null
  return <section><h2>{me?.plan === 'premium' ? 'Premium' : 'Versioni falas'}</h2>
    <p>{me ? <>Çdo ditë ke <b>{me.photos}</b> shpjegime dhe <b>{me.followups}</b> pyetje për ndihmësin{me.until ? `, deri më ${date(me.until)}` : ''}. Mësimet, kuizet dhe provimet janë pa kufi dhe falas.</> : 'Nuk u lidhëm me serverin. Mësimet punojnë edhe pa të.'}</p>
    {me && !me.ai && <p className="note">Ndihmësi pushon për momentin.</p>}
    {me?.plan !== 'premium' && <form onSubmit={async e => { e.preventDefault(); if (busy || !code.trim()) return; setBusy(true); const r = await useCode(code); setSay(says[r]); if (r === 'ok') setCode(''); setBusy(false) }}><label htmlFor="premium">Ke një kod Premium?</label><input id="premium" value={code} onChange={e => { setCode(e.target.value); setSay('') }} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} placeholder="XXXX-XXXX-XXXX" /><div className="row"><button disabled={!code.trim() || busy}>Hape Premium</button></div></form>}
    <p role="status">{say}</p></section>
}
function Install() {
  useStore()
  if (!isWeb || isInstalled()) return null
  return <section><h2>Vendose në telefon</h2>{canInstall() ? <><p>Hapet si aplikacion dhe mësimet punojnë edhe pa internet.</p><button onClick={() => void install()}>Instaloje</button></>
    : <p>{isIphone() ? 'Në Safari shtyp butonin “Share”, pastaj “Add to Home Screen”.' : 'Hape menynë e shfletuesit dhe zgjidh “Install app” ose “Add to Home screen”.'} Mësimet punojnë pastaj edhe pa internet.</p>}</section>
}
function Remind() {
  const [on, setOn] = useState(reminder), [time, setTime] = useState(on || '17:00'), [say, setSay] = useState('')
  if (!isApp) return null
  return <section><h2>Kujtesa e përditshme</h2><p>{on ? `Çdo ditë në orën ${on} të vjen një kujtesë.` : 'Një kujtesë në ditë, në orën që zgjedh ti.'}</p><label htmlFor="remind">Ora</label><input id="remind" type="time" value={time} onChange={e => setTime(e.target.value)} />
    <div className="row"><button disabled={!time} onClick={async () => { const ok = await remind(time); setOn(ok ? time : ''); setSay(ok ? 'U ruajt.' : 'Telefoni nuk i lejon njoftimet. Lejoji te cilësimet e telefonit.') }}>Ruaje</button>{on && <button className="quiet" onClick={async () => { await remind(''); setOn(''); setSay('U hoq.') }}>Hiqe</button>}</div><p role="status">{say}</p></section>
}
export const OnlineSettings = () => <><Premium /><Install /><Remind /></>

/** DRAFT. A person who knows the law must read it before the website opens to everyone. */
export function Privacy() {
  const [sure, setSure] = useState(false), [say, setSay] = useState('')
  return <div className="page narrow"><a className="quiet" href="#cilesimet">Cilësimet</a><Title>Privatësia</Title>
    <p className="lead">Nuk duam emrin tënd, numrin apo e-mailin. Nuk ka llogari dhe nuk ka reklama.</p>
    <section><h2>Çfarë mbetet në pajisjen tënde</h2><p>Përparimi, kartelat, shënimet, eseja dhe materialet nga libri ruhen vetëm në këtë pajisje. Fotot dhe PDF-të nuk ruhen.</p></section>
    {hasServer ? <>
      <section><h2>Çfarë dërgohet kur përdor ndihmësin</h2><p>Vetëm kur shtyp një buton të ndihmësit, serveri ynë merr atë që dërgon: foton, ushtrimin, esenë ose pyetjen, bashkë me klasën. Ia kalon Anthropic-ut, kompanisë që bën ndihmësin Claude. Serveri ynë nuk e ruan përmbajtjen. Sa kohë e mban Anthropic, e thonë rregullat e saj.</p></section>
      <section><h2>Çfarë ruan serveri</h2><ul><li>Një numër të rastësishëm për pajisjen dhe sa herë e përdore ndihmësin. Numërimet fshihen pas dy ditësh.</li><li>Një shenjë të fshehur të adresës së internetit, që ndryshon çdo ditë, kundër abuzimit. Fshihet pas dy ditësh.</li><li>Nëse fut një kod Premium: që kjo pajisje e përdor atë.</li><li>Nëse shtyp “Kjo është gabim”: ushtrimin dhe përgjigjen, pa emër, deri në 90 ditë.</li></ul></section>
      <section><h2>Fshije</h2><p>Kjo fshin lidhjen e kësaj pajisjeje me serverin. Premium-i mbyllet dhe kodin duhet ta futësh përsëri. Numërimi i sotëm fshihet vetë pas dy ditësh.</p>
        {sure ? <div className="row"><button className="main" onClick={async () => { const ok = await forgetMe(); setSay(ok ? 'U fshi nga serveri.' : 'Serveri nuk u përgjigj. Provo përsëri.'); setSure(false) }}>Po, fshije</button><button onClick={() => setSure(false)}>Jo</button></div> : <button onClick={() => { setSure(true); setSay('') }}>Fshi të dhënat në server</button>}<p role="status">{say}</p></section></>
      : isStatic ? <section><h2>Kjo faqe nuk dërgon asgjë</h2><p>Ndihmësi me inteligjencë artificiale nuk është i lidhur këtu, prandaj ushtrimet dhe shënimet e tua nuk dërgohen askund. Kompania që mban faqen (Vercel) sheh adresën e internetit, si çdo faqe që hap.</p></section>
      : <section><h2>Ndihmësi me inteligjencë artificiale</h2><p>Vetëm kur shtyp një buton të ndihmësit, ajo që dërgon lexohet nga Claude, ndihmësi i Anthropic-ut, përmes faqes ku je tani.</p></section>}
    <section><h2>Fëmijët dhe prindërit</h2><p>Nëse je nën 16 vjeç, pyet një prind para se të përdorësh ndihmësin. Mos dërgo kurrë emra, fytyra, adresa ose numra telefoni. Premium-in le ta blejë një i rritur.</p></section>
    {contact && <section><h2>Na shkruaj</h2><p><a href={'mailto:' + contact}>{contact}</a></p></section>}
  </div>
}
