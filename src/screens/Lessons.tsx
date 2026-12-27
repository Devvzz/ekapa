import { useState } from 'react'
import { lessons, ofSubject } from '../content/lessons'
import { groups, subjectOf, subjects, type Subject } from '../content/subjects'
import type { Example, Lesson } from '../content/types'
import { lessonCards } from '../lib/cards'
import { exams } from '../lib/exam'
import { searchFacts } from '../lib/extras'
import { makers } from '../lib/practice'
import { hardId, isPassed, NOTE_MAX, stars } from '../lib/progress'
import { searchLessons } from '../lib/search'
import { memory, update, useStore } from '../lib/store'
import { many, Rich, Stars, Title } from '../ui/bits'
import { Widget } from '../ui/widgets'
import { Quiz } from './Quiz'
import { aboutLesson, Tutor } from './Tutor'

function Worked({ e }: { e: Example }) {
  const [shown, setShown] = useState(1)
  return <><p className="task"><Rich t={e.task} /></p>
    <ol className="steps">{e.steps.slice(0, shown).map((s, i) => <li key={i}><h3><Rich t={s.title} /></h3><p><Rich t={s.text} /></p></li>)}</ol>
    {shown >= e.steps.length ? <p className="answer"><Rich t={e.answer} /></p> : <button onClick={() => setShown(shown + 1)}>Hapi tjetër</button>}</>
}

export function LessonRow({ l, subject }: { l: Lesson; subject?: boolean }) {
  const r = useStore().lessons[l.id]
  return <a className="lesson" href={'#' + l.id}>
    <span><b>{l.title}</b><small>{subject && subjectOf(l.subject)?.name + ' · '}Klasa {l.grade} · {l.minutes} minuta{l.high ? ' · Niveli i lartë' : ''}</small></span>
    {r ? <Stars n={stars(r.best, r.total)} /> : <small className="new">Fillo</small>}
  </a>
}

export function Tile({ s }: { s: Subject }) {
  const st = useStore(), ls = ofSubject(s.id), done = ls.filter(l => isPassed(st, l.id)).length
  return <a className="tile" href={'#lenda-' + s.id}><i className={'sign ' + s.group} aria-hidden="true">{s.sign}</i>
    <span><b>{s.name}</b><small>{done ? `${done} nga ${ls.length} mësime` : many(ls.length, 'mësim')}</small></span></a>
}

export function LessonList() {
  const [q, setQ] = useState('')
  const found = searchLessons(q), facts = q.trim().length > 1 ? searchFacts(q) : []
  return <div className="page">
    <Title>Të gjitha lëndët</Title>
    <label htmlFor="search">Kërko në {lessons.length} mësime</label>
    <input id="search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="p.sh. përqindja, Skënderbeu, Python" autoComplete="off" />
    {q.trim() ? <section aria-live="polite">{facts.length > 0 && <><h2>Fakte</h2><ul className="facts">{facts.slice(0, 5).map(c => <li key={c.id}><b><Rich t={c.front} /></b><span><Rich t={c.back} /></span></li>)}</ul><h2>Mësime</h2></>}{found.length ? found.slice(0, 30).map(l => <LessonRow key={l.id} l={l} subject />) : <p>Nuk gjetëm asnjë mësim për “{q}”. Provo një fjalë tjetër ose <a href="#foto">pyet me foto</a>.</p>}
      {found.length > 30 && <p className="note">Po tregojmë 30 nga {found.length}. Shkruaj një fjalë më të saktë.</p>}</section>
      : groups.map(g => <section key={g.id}><h2>{g.name}</h2><div className="tiles">{subjects.filter(s => s.group === g.id).map(s => <Tile key={s.id} s={s} />)}</div></section>)}
  </div>
}

export const Out = ({ s }: { s: { name: string; url: string } }) => <a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a>

export function SubjectPage({ s }: { s: Subject }) {
  const all = ofSubject(s.id), grades = [...new Set(all.map(l => l.grade))].sort((a, b) => a - b)
  const [g, setG] = useState<number | null>(null)
  const show = g === null ? all : all.filter(l => l.grade === g), topics = [...new Set(show.map(l => l.topic))]
  const tests = exams.filter(e => e.subject === s.id || (s.id === 'letersi' && e.id === 'matura-gjuhe-shqipe')), endless = makers.some(m => m.subject === s.id)
  return <div className="page">
    <a className="quiet" href="#mesimet">Të gjitha lëndët</a>
    <Title>{s.name}</Title>
    <p>{s.about}.</p>
    <div className="row"><a className="button" href={'#permbledhje-' + s.id}>Më e rëndësishmja</a><a className="button" href={'#kartela-s-' + s.id}>Kartela</a>
      {tests.map(e => <a className="button" key={e.id} href={'#provim-' + e.id}>{e.kind === 'pkab' ? 'Provim prove, klasa 9' : 'Provim prove, Matura'}</a>)}
      {endless && <a className="button" href="#ushtrime">Ushtrime pa fund</a>}</div>
    {grades.length > 1 && <div className="row grades" role="radiogroup" aria-label="Klasa">{[null, ...grades].map(k => <button key={k ?? 0} role="radio" aria-checked={g === k} className="pill" onClick={() => setG(k)}>{k === null ? 'Të gjitha' : `Klasa ${k}`}</button>)}</div>}
    <div className="topics">{topics.map(t => <section key={t}><h2>{t}</h2>{show.filter(l => l.topic === t).map(l => <LessonRow key={l.id} l={l} />)}</section>)}</div>
    <p className="note">Temat ndjekin: <Out s={s.source} />. Shpjegimet, shembujt dhe pyetjet i kemi shkruar vetë, më thjeshtë. Klasat janë të përafërta.</p>
  </div>
}

export function LessonPage({ l }: { l: Lesson }) {
  const [quiz, setQuiz] = useState<'' | 'easy' | 'hard'>(''), st = useStore(), top = st.lessons[hardId(l.id)], cards = lessonCards(l).length
  const own = ofSubject(l.subject), next = own[own.indexOf(l) + 1], s = subjectOf(l.subject)
  const paused = (id: string) => memory.paused.get(id)?.i ?? 0, at = paused(l.id), hardAt = paused(hardId(l.id)), kept = st.saved.includes(l.id)
  const open = (v: typeof quiz) => { setQuiz(v); window.scrollTo(0, 0) }
  if (quiz) return <div className="page narrow"><button className="quiet" onClick={() => open('')}>Kthehu te mësimi</button><h1>{quiz === 'hard' && 'Sfida: '}{l.title}</h1><Quiz key={quiz} lesson={l} hard={quiz === 'hard'} nextId={next?.id} onExit={() => open('')} /></div>
  return <article className="page narrow">
    <a className="quiet" href={'#lenda-' + l.subject}>{s?.name}</a>
    <Title>{l.title}</Title>
    <button className="quiet keep" aria-pressed={kept} onClick={() => update(s => ({ ...s, saved: kept ? s.saved.filter(x => x !== l.id) : [l.id, ...s.saved] }))}>{kept ? '★ E ruajtur' : '☆ Ruaje për më vonë'}</button>
    <div className="intro">{l.intro.map(t => <p key={t}><Rich t={t} /></p>)}</div>
    <section className="rule"><h2>{['matematike', 'fizike', 'kimi', 'gjuhe-shqipe', 'anglisht'].includes(l.subject) ? 'Rregulli' : 'Mbaje mend'}</h2><p><Rich t={l.rule} /></p></section>
    {l.widget && <section><h2>Provoje vetë</h2><p>{l.widgetText}</p><Widget name={l.widget} /></section>}
    <section><h2>Shembull</h2><Worked e={l.example} /></section>
    <section className="careful"><h2>Kujdes</h2><p><Rich t={l.mistake} /></p></section>
    <button className="main big" onClick={() => open('easy')}>{at ? `Vazhdo kuizin (${at + 1} nga ${l.quiz.length})` : `Fillo kuizin (${l.quiz.length} pyetje)`}</button>
    {at > 0 && <button className="quiet" onClick={() => { memory.paused.delete(l.id); open('easy') }}>Filloje nga e para</button>}
    <div className="row">{cards > 3 && <a className="button" href={'#kartela-l-' + l.id}>{cards} kartela</a>}<a className="quiet" href={'#permbledhje-' + l.subject}>Më e rëndësishmja e lëndës</a></div>
    {l.deep.length > 0 && <section className="deep"><h2>Më thellë</h2>{l.deep.map(d => <div key={d.title}><h3><Rich t={d.title} /></h3><p><Rich t={d.text} /></p></div>)}</section>}
    {l.more.map((e, i) => <section key={i}><h2>Shembull i vështirë{l.more.length > 1 ? ` ${i + 1}` : ''}</h2><Worked e={e} /></section>)}
    {l.hard.length > 0 && <section className="challenge"><h2>Sfida</h2><p>{l.hard.length} pyetje të nivelit të lartë. Merr letër dhe laps.</p>{top && <Stars n={stars(top.best, top.total)} />}<button className="main" onClick={() => open('hard')}>{hardAt ? `Vazhdo sfidën (${hardAt + 1} nga ${l.hard.length})` : 'Fillo sfidën'}</button></section>}
    <Tutor about={aboutLesson(l)} label="Pyet ndihmësin për këtë mësim" />
    <section className="mynote"><label htmlFor="mynote">Shënimi im</label><textarea id="mynote" rows={3} maxLength={NOTE_MAX} value={st.notes[l.id] ?? ''} onChange={e => { const v = e.target.value; update(s => { const { [l.id]: _, ...rest } = s.notes; return { ...s, notes: v ? { ...rest, [l.id]: v } : rest } }) }} placeholder="Shkruaje me fjalët e tua. Ruhet vetë." /></section>
    {l.source && <p className="note source">Lexo më shumë te burimi zyrtar: <Out s={l.source} /></p>}
  </article>
}
