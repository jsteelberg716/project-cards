// Chats with nothing but a title: which project they belong to, and whether several are about something new. The Projects app writes down the titles it can't place, one of the running chats asks Claude's small model, and the app reads the answer.
// Nothing but titles and project names is in the question. What a chat says stays out of it.

import type { EngineInterface as Engine } from 'claude-code'

import { json, shared, text } from './files'

type Known = { name: string; chats: string[] }
type One = { id: string; title: string; place: string; now?: string }
export type Ask = { at: number; projects: Known[]; chats: One[] }
export type Answer = { at: number; chats?: Record<string, { project: string | null }>; failed?: string }

const line = (x: unknown, n: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '')
/** The question as the app wrote it down, without anything that isn't a short title or a name. */
export function asked(x: Record<string, unknown> | undefined): Ask | undefined {
  if (!x || typeof x.at !== 'number' || !Array.isArray(x.chats)) return undefined
  const l = (v: unknown) => (Array.isArray(v) ? v.filter((y): y is Record<string, unknown> => !!y && typeof y === 'object') : [])
  const chats = l(x.chats).map(c => ({ id: line(c.id, 80), title: line(c.title, 120), place: line(c.place, 40), ...(line(c.now, 40) ? { now: line(c.now, 40) } : {}) })).filter(c => c.id && c.title).slice(0, 40)
  return chats.length ? { at: x.at, projects: l(x.projects).map(p => ({ name: line(p.name, 40), chats: (Array.isArray(p.chats) ? p.chats : []).map(t => line(t, 80)).filter(Boolean).slice(0, 6) })).filter(p => p.name).slice(0, 60), chats } : undefined
}

export const RULES = `You sort one person's Claude chats into their projects. You see titles only.

A title is often nothing but a name: of a product, a device, a robot, a game, a place. Go by what you know about that thing. Two chats named after two different robots are about one subject: robots.

For each chat under "Chats to sort" decide where it belongs:
1. An existing project, if the title is clearly about it, or about the same kind of thing as the chats in it. Use its exact name.
2. A new project, if at least two of the chats to sort are about the same subject and no existing project covers it: a kind of hardware, a product, a course, a trip, a hobby. Name it after what all of its chats share, in one or two plain words, the way the person would say it: Robots, not the name of one robot. Use the same name for all of its chats.
3. Nowhere, if it is a single question, an errand or small talk, or if the title could be about anything.

Some titles have a project in brackets already, because its name is in the title. That is nearly always right. Name another one only if the title is about a different kind of thing than that project, such as a physical device where the project is an app.
Don't guess: a chat in the wrong project is worse than a chat in none.

Answer with JSON only: {"chats":[{"n":3,"project":"Name"}]}. Leave out every chat that belongs nowhere, and every chat that stays in the project in its brackets.`

export function question(a: Ask): string {
  const known = a.projects.map(p => `- ${p.name}${p.chats.length ? `: ${p.chats.join(' | ')}` : ''}`).join('\n')
  return `Projects, with the titles of some of their chats:\n${known || '- none yet'}\n\nChats to sort:\n${a.chats.map((c, i) => `${i + 1}. ${c.title} (${c.place})${c.now ? ` [${c.now}]` : ''}`).join('\n')}`
}
const SHAPE = {
  type: 'object', additionalProperties: false, required: ['chats'],
  properties: { chats: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['n', 'project'], properties: { n: { type: 'integer' }, project: { type: 'string' } } } } },
}
/** What was said, by chat. One that was left out belongs nowhere, or stays where it is. */
export function read(said: string, a: Ask): Answer['chats'] | undefined {
  const x = json(said.slice(said.indexOf('{'), said.lastIndexOf('}') + 1))
  if (!Array.isArray(x?.chats)) return undefined
  const out: NonNullable<Answer['chats']> = Object.fromEntries(a.chats.map(c => [c.id, { project: c.now ?? null }]))
  for (const r of x.chats as Record<string, unknown>[]) {
    const c = typeof r?.n === 'number' ? a.chats[r.n - 1] : undefined, p = line(r?.project, 60)
    if (c && p) out[c.id] = { project: p }
  }
  return out
}

let busy = false
/** Looks whether a question lies there. Whoever takes the file away asks it, so of many running chats only one does. */
export async function sortOut($: Engine): Promise<void> {
  if (busy) return
  busy = true
  try {
    const dir = `${await shared($)}/sort`, path = `${dir}/ask.json`
    if ((await $.fs.stat(path).catch(() => undefined))?.kind !== 'file') return
    const a = asked(json(await text($, path)))
    try { await $.fs.remove(path) } catch { return }
    if (!a) return
    const r = await $.model.complete({ model: 'haiku', system: RULES, prompt: question(a), schema: SHAPE, maxTokens: 3000, effort: 'medium', timeoutMs: 90_000 })
    const chats = r.isAnswered ? read(r.text, a) : undefined, said: Answer = chats ? { at: a.at, chats } : { at: a.at, failed: r.isAnswered ? 'not readable' : r.reason }
    await $.fs.write(`${dir}/said.json`, JSON.stringify(said, null, 1) + '\n')
  } finally { busy = false }
}
