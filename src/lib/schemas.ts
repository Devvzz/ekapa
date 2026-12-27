// The exact form of an answer. On our own server the AI cannot leave it, so a quotation mark in the wrong place no longer breaks a reply.
// Only for the jobs where a student waits for one short answer; the long ones are checked in lib/book.
import type { JobName } from './jobs'

type Schema = Record<string, unknown>
const text = { type: 'string' }
const many = (items: Schema) => ({ type: 'array', items })
/** Every part is required: this model family may skip an optional one. */
const obj = (properties: Record<string, Schema>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
const read = obj({ status: { type: 'string', enum: ['ok', 'unclear', 'none', 'danger'] }, exercises: many(text), work: text, unsure: many(text) })

export const schemas: Partial<Record<JobName, Schema>> = {
  'read photo': read, 'read text': read,
  // In the order in which a person would work: first the idea and the steps, the result after them.
  solve: obj({ idea: text, hint: text, steps: many(obj({ title: text, text })), answer: text, verdict: { type: 'string', enum: ['right', 'wrong', 'unfinished', 'none'] }, proof: text, trap: text, ask: obj({ q: text, a: text }), checks: many(obj({ expression: text, value: text })) }),
  'simpler step': obj({ text }),
  similar: obj({ exercises: many(obj({ q: text, answer: text, why: text })) }),
  essay: obj({ good: text, better: many(text), language: many(text) }),
  tutor: obj({ status: { type: 'string', enum: ['ok', 'danger'] }, text }),
}
