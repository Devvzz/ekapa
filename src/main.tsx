import { Component, useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { byId } from './content/lessons'
import { catchErrors, log } from './lib/log'
import { startWeb } from './lib/install'
import { hello } from './lib/server'
import { planToday } from './lib/study'
import { get, today, update, useDebug, useStore } from './lib/store'
import { subjectOf } from './content/subjects'
import { examOf } from './lib/exam'
import { Essay } from './screens/Essay'
import { ExamList, ExamPage } from './screens/Exams'
import { BookPage, Books } from './screens/Book'
import { LessonList, LessonPage, SubjectPage } from './screens/Lessons'
import { CardsPage, OwnCards } from './screens/Cards'
import { Pairs, Sprint, Timeline } from './screens/Games'
import { Challenge, ClassTest, Focus, FocusChip, Formulas } from './screens/Extra'
import { Privacy } from './screens/Online'
import { DebugScreen, Home, Progress, Settings } from './screens/Other'
import { Daily, Practice } from './screens/Practice'
import { PhotoHelper } from './screens/Photo'
import { Hub, Mistakes, Plan, QuizMaker, SetPage, Summary } from './screens/Study'
import { Icon } from './ui/bits'
import './style.css'

declare module 'react' { namespace JSX { interface IntrinsicElements { 'claude-share': { hidden?: boolean }; 'claude-comment': { hidden?: boolean } } } }

class Guard extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  componentDidCatch(e: Error) { log('error', 'Screen crashed: ' + e.message) }
  render() {
    return this.state.bad ? <div className="page narrow"><h1>Diçka shkoi keq</h1><p>Përparimi yt është i ruajtur.</p><button className="main" onClick={() => { location.hash = ''; this.setState({ bad: false }) }}>Kthehu në fillim</button></div> : this.props.children
  }
}

const tabs = [['', 'Fillimi', 'home'], ['mesimet', 'Mësimet', 'book'], ['perserit', 'Përsërit', 'cards'], ['foto', 'Foto', 'camera'], ['provimet', 'Provimet', 'pen']] as const
/** The study tools; each is one page. */
const tools: Record<string, () => ReactNode> = { perserit: Hub, 'kuizi-im': () => <QuizMaker />, gabimet: Mistakes, libri: Books, 'nga-shenimet': Books, plani: Plan, 'kartelat-e-mia': OwnCards, shpejt: Sprint, ciftet: Pairs, 'vija-e-kohes': Timeline, 'pikat-e-dobeta': () => <QuizMaker weak />,
  sfida: () => <Challenge />, 'test-per-klasen': ClassTest, perqendrim: Focus, formula: Formulas }
const here = () => location.hash.slice(1)

function App() {
  const [at, setAt] = useState(here), { size, plan } = useStore(), [, tick] = useState(0), day = (useDebug(), today())
  // An app left open overnight must show the new day when the student looks at it again.
  useEffect(() => {
    const f = () => tick(n => n + 1), t = setInterval(f, 60_000)
    document.addEventListener('visibilitychange', f); return () => { clearInterval(t); document.removeEventListener('visibilitychange', f) }
  }, [])
  // The plan's lessons are fixed in the morning, so they can also be finished.
  useEffect(() => { if (planToday(get(), day) !== get().plan) update(s => ({ ...s, plan: planToday(s, day) })) }, [day, plan])
  useEffect(() => {
    const f = () => { setAt(here()); window.scrollTo(0, 0); log('step', 'opened ' + (here() || 'home')) }
    addEventListener('hashchange', f); return () => removeEventListener('hashchange', f)
  }, [])
  useEffect(() => { document.documentElement.dataset.size = String(size) }, [size])
  const lesson = byId(at)
  const subject = at.startsWith('lenda-') ? subjectOf(at.slice(6)) : undefined, exam = at.startsWith('provim-') ? examOf(at.slice(7)) : undefined
  const after = (p: string) => (at.startsWith(p) ? at.slice(p.length) : ''), sheet = subjectOf(after('permbledhje-')), Tool = tools[at]
  const study = after('kartela-') ? <CardsPage key={at} name={after('kartela-')} /> : after('libri-') ? <BookPage key={at} at={after('libri-')} /> : after('sfida-') ? <Challenge key={at} code={after('sfida-')} /> : after('set-') ? <SetPage key={at} id={after('set-')} /> : sheet ? <Summary key={at} s={sheet} /> : Tool ? <Tool key={at} /> : null
  const tab = study ? 'perserit' : lesson || subject ? 'mesimet' : exam || at === 'ushtrime' || at === 'ese' ? 'provimet' : at === 'kuizi-i-dites' ? '' : at
  // The photo helper stays alive while hidden, so looking at a lesson never loses an explanation.
  const [photo, setPhoto] = useState(at === 'foto')
  useEffect(() => { if (at === 'foto') setPhoto(true) }, [at])
  return <>
    <header><a href="#" className="logo">Ekapa</a>
      <nav aria-label="Menyja kryesore">{tabs.map(([id, name, icon]) => <a key={id} href={'#' + id} aria-current={tab === id ? 'page' : undefined}><Icon n={icon} /><span>{name}</span></a>)}</nav>
      <span className="tools"><FocusChip /><a className="gear" href="#perparimi" aria-label="Përparimi" aria-current={at === 'perparimi' ? 'page' : undefined}><Icon n="chart" /></a><a className="gear" href="#cilesimet" aria-label="Cilësimet" aria-current={at === 'cilesimet' ? 'page' : undefined}><Icon n="gear" /></a><claude-comment /><claude-share /></span></header>
    <main><Guard key={at}>
      {study ? study : lesson ? <LessonPage key={at} l={lesson} /> : subject ? <SubjectPage key={at} s={subject} /> : exam ? <ExamPage key={at} e={exam} /> : at === 'mesimet' ? <LessonList /> : at === 'provimet' ? <ExamList /> : at === 'ushtrime' ? <Practice /> : at === 'kuizi-i-dites' ? <Daily /> : at === 'ese' ? <Essay /> : at === 'perparimi' ? <Progress /> : at === 'cilesimet' ? <Settings /> : at === 'te-dhenat' ? <Privacy /> : at === 'debug' ? <DebugScreen /> : at === 'foto' ? null : <Home />}
    </Guard>{photo && <div hidden={at !== 'foto'}><Guard><PhotoHelper /></Guard></div>}</main>
  </>
}

catchErrors()
startWeb()
void hello()
createRoot(document.getElementById('root')!).render(<App />)
