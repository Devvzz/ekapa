import { lessons } from '../content/lessons'
import { subjectOf } from '../content/subjects'
import { fold } from './answers'

export function searchLessons(q: string) {
  const parts = fold(q).split(' ').filter(Boolean)
  return lessons
    .map(l => {
      const title = fold(l.title), all = fold([l.title, l.topic, l.words, subjectOf(l.subject)?.name ?? '', ...l.intro, ...l.deep.map(d => d.title)].join(' '))
      return { l, hit: parts.every(p => all.includes(p)), score: parts.filter(p => title.includes(p)).length }
    })
    .filter(x => x.hit).sort((a, b) => b.score - a.score).map(x => x.l)
}
