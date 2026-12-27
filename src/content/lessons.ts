import { mathsStart } from './maths-start'
import { parseLessons } from './parse'
import { subjects } from './subjects'

// DRAFT CONTENT: written by AI from the official topic lists. Teachers must check it before students rely on it.

const files = import.meta.glob('./lende/**/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

export const lessons = subjects.flatMap(s => {
  const own = [...(s.id === 'matematike' ? mathsStart : []), ...parseLessons(s.id, files[`./lende/${s.id}.txt`] ?? '')]
  own.push(...parseLessons(s.id, files[`./lende/thelle/${s.id}.txt`] ?? '', own, true))
  // Topics in order of first appearance, and the easier lessons first inside each topic.
  const topics = [...new Set(own.map(l => l.topic))]
  return own.sort((a, b) => topics.indexOf(a.topic) - topics.indexOf(b.topic) || a.grade - b.grade)
})

const index = new Map(lessons.map(l => [l.id, l]))
export const byId = (id: string) => index.get(id)
export const ofSubject = (id: string) => lessons.filter(l => l.subject === id)
