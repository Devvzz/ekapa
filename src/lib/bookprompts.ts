// What the AI is asked to make from the student's own book, one request for each learning technique. Also used by the server.
import type { Level } from './book'
import { box, level, STYLE } from './sample'

type Grade = number | null
interface Said { me: string; ai: string }

const STATUS = `Choose "status":
- "ok": there is school material to learn from.
- "unclear": it is too blurry, dark or cut off to read safely.
- "none": there is nothing to learn from.
- "danger": the student writes that they are in danger, being hurt, or thinking of hurting themselves.`
const BASE = 'Use the material as the source. Explain in your own words and do not copy long sentences. If the material is wrong somewhere, teach the correct fact and say so. If it is in another language, write in Albanian and add the key terms of the original in brackets.'
const QUESTIONS = 'Choice questions have one "right" answer and exactly three "wrong" ones. The wrong ones are believable mistakes, clearly wrong, of about the same length and form as the right one. The right one must not be the longest more often than by chance. "why" explains the answer in one or two sentences.'
const depth: Record<Level, string> = {
  lehte: 'Explain very simply, as to a ten-year-old: everyday words, one small idea at a time, a comparison from daily life in each part.',
  klase: 'Explain as a good teacher does in class, at the level of the grade, with an example in each part.',
  thelle: 'Explain in depth: the reasons and proofs behind the rules, exceptions, links to other topics, and what a hard exam would ask.',
}
const task = (grade: Grade, what: string, format: string, text: string) => `${STYLE}

${level(grade)}
${what}
${BASE}

Format: ${format}

${box('material', text)}`

export function pagesPrompt(p: { grade: Grade; text: string | null; count: number; part: number; parts: number }) {
  return `${STYLE}

${level(p.grade)}
Task: read ${p.text === null ? `the ${p.count === 1 ? 'photo of a page' : p.count + ' photos of pages'} from the student's own textbook, in the order given${p.parts > 1 ? ` (part ${p.part} of ${p.parts})` : ''}` : 'the text below, from the student\'s own book or notes'}, so that other tasks can later teach it without seeing ${p.text === null ? 'the photos' : 'the layout'}.
- "title": the topic, at most 6 words.
- "about": what the student will learn here, in 1 or 2 sentences.
- "topics": 2 to 6 short topic names.
${p.text === null ? `- "text": complete study notes of everything the pages teach, in the order of the pages, in your own words. Keep every definition, rule, formula, date, name, number and worked example exact, and describe what each important figure, table or map shows with its values. Leave out page numbers and decoration. Never guess something that you cannot read; write "[nuk lexohet]" there.\n` : ''}- "exercises": the exercises and questions the ${p.text === null ? 'pages give' : 'text gives'} the student to do, each complete with all its numbers; an empty list if there are none.

${STATUS}

Format: {"status":"ok","title":"...","about":"...","topics":["..."],${p.text === null ? '"text":"...",' : ''}"exercises":["..."]}${p.text === null ? '' : '\n\n' + box('material', p.text)}`
}
export const explainPrompt = (p: { text: string; grade: Grade; level: Level }) => task(p.grade, `Task: teach the material below in 3 to 8 parts, in an order that builds up. ${depth[p.level]}
Each part has a short "title", a "text" of 3 to 8 sentences (new paragraph with \\n), and "ask": one question that shows whether the student understood that part. ${QUESTIONS}`,
'{"parts":[{"title":"...","text":"...","ask":{"q":"...","right":"...","wrong":["...","...","..."],"why":"..."}}]}', p.text)
export const mapPrompt = (p: { text: string; grade: Grade }) => task(p.grade, 'Task: make a mind map of the material below. "center" is the topic. 3 to 7 branches, each with a "name" of at most 4 words and 2 to 5 short "items" of at most 10 words that say something, not only a keyword.',
  '{"center":"...","branches":[{"name":"...","items":["..."]}]}', p.text)
export const notesPrompt = (p: { text: string; grade: Grade }) => task(p.grade, 'Task: make Cornell notes of the material below. 5 to 12 rows. "cue" is a question or keyword for the left side, "note" the short answer for the right side, which the student will cover. "summary" is the whole topic in 2 to 4 sentences.',
  '{"rows":[{"cue":"...","note":"..."}],"summary":"..."}', p.text)
export const tricksPrompt = (p: { text: string; grade: Grade }) => task(p.grade, 'Task: invent 4 to 8 memory tricks for the things in the material below that are hardest to remember (lists, dates, formulas, terms). Use sentences from first letters, rhymes, funny pictures in the mind, or comparisons, and they must work in Albanian. "what" is the fact to remember, complete and exact; "trick" the trick itself; "how" says in one sentence how the trick leads back to the fact. Check that every letter and number of a trick really matches the fact.',
  '{"tricks":[{"what":"...","trick":"...","how":"..."}]}', p.text)
export const testPrompt = (p: { text: string; grade: Grade; count: number; hard: boolean; exam: boolean; not: string[] }) => task(p.grade, `Task: write ${p.exam ? 'a written test' : 'a quiz'} of exactly ${p.count} questions about the material below. ${p.hard ? 'Make it hard: the student must connect ideas, use rules on new cases and explain causes.' : 'Go from easy to harder, and cover all the topics.'} ${QUESTIONS}
${p.exam ? 'About one third of the questions are typed instead: "answer" is one number without a unit or one to three words, and "also" lists other correct spellings or synonyms. Ask them so that only that answer fits.' : ''}
Work out every calculation yourself before you write its answer.${p.not.length ? `\nDo not repeat these questions: ${p.not.map(q => q.replaceAll('<', '‹').slice(0, 160)).join(' | ')}` : ''}`,
`{"questions":[{"q":"...","right":"...","wrong":["...","...","..."],"why":"..."}${p.exam ? ',{"q":"...","answer":"...","also":["..."],"why":"..."}' : ''}]}`, p.text)
export const feedbackPrompt = (p: { text: string; grade: Grade; mine: string; how: 'kujto' | 'mesues' }) => `${task(p.grade, `Task: ${p.how === 'kujto' ? 'the student closed the book and wrote down everything they remember. Compare it with the material.' : 'the student explains the topic in their own words, as if to a younger child. Check whether they understood it, not whether they use the words of the book.'} Judge only what is in "student_text"; spelling does not matter.
- "covered": the ideas of the material that they have right, each in one short sentence.
- "missing": the important ideas they left out, most important first, at most 6, each in one short sentence.
- "wrong": statements that are not correct, with "said" (what they wrote) and "right" (the correction and why). Empty if there are none.
- "tip": one kind sentence about what to do next.
"status" is "danger" when the student writes that they are in danger, being hurt, or thinking of hurting themselves; otherwise "ok".`,
'{"status":"ok","covered":["..."],"missing":["..."],"wrong":[{"said":"...","right":"..."}],"tip":"..."}', p.text)}
${box('student_text', p.mine)}`
export const talkPrompt = (p: { text: string; grade: Grade; talk: Said[]; answer: string }) => `${task(p.grade, `Task: teach the material below with the Socratic method. You ask, the student thinks. Never give the answer straight away.
${p.talk.length || p.answer ? 'Read the last answer. Say in one short sentence what is right about it. If it is wrong or "nuk e di", give a small hint or an easier question. If it is right, go one step further. When the main ideas are covered (about 8 good answers), sum up in 3 sentences and set "done" to true.' : 'Begin: say in one sentence what you will find out together, then ask a first easy question.'}
Write at most 4 short sentences and end with exactly one question, unless "done" is true.
"status" is "danger" when the student writes that they are in danger, being hurt, or thinking of hurting themselves; otherwise "ok".`,
'{"status":"ok","text":"...","done":false}', p.text)}${p.talk.slice(-10).map(t => (t.me ? '\n' + box('student', t.me) : '') + '\n' + box('you', t.ai)).join('')}${p.answer ? '\n' + box('student', p.answer) : ''}`
