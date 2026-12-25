// The person's answers from the Projects app: a click there is said here as their own words. The app puts it into a file for this one chat; nothing else may write there.

import type { EngineInterface as Engine } from 'claude-code'

import { json, map, shared, text } from './files'

type Said = { id?: unknown; text?: unknown; asked?: unknown; answers?: unknown }
type Window = { questions: readonly { question: string }[]; give: (a: Record<string, string>) => void }
/** What this chat is doing: whether it works, and when it was last spoken to. */
export type Now = () => { working: boolean; began: number }

let window: Window | undefined          // Claude's own question window, while it is open
let chat = ''          // the chat that listens now
let looking = false

/** Looks every second or so whether an answer lies there, as long as this chat runs. */
export async function listen($: Engine, now: Now): Promise<void> {
  await look($, now)
  $.clock.every(1200, () => { void look($, now).catch(() => { looking = false }) })
}
async function look($: Engine, now: Now): Promise<void> {
  if (looking) return
  looking = true
  try {
    const id = await $.session.id(), dir = await shared($)
    if (id !== chat) { chat = id; await $.fs.write(`${dir}/ears/${id}.json`, JSON.stringify({ at: await $.clock.now() }) + '\n') }          // the app sees by this that it can answer here
    const path = `${dir}/answers/${id}.json`, at = await $.fs.stat(path).catch(() => undefined)
    if (at?.kind !== 'file') return
    const said = json(await text($, path)) as Said | undefined
    try { await $.fs.remove(path) } catch { return }          // the app took it back
    if (typeof said?.id !== 'string') return
    const why = await say($, said, now())
    await $.fs.write(`${dir}/answers/${id}.got.json`, JSON.stringify({ id: said.id, ok: !why, ...(why ? { why } : {}) }) + '\n')
  } finally { looking = false }
}
/** Says it, or tells why not: a question that is over is not answered any more. */
async function say($: Engine, s: Said, now: ReturnType<Now>): Promise<string | undefined> {
  const words = typeof s.text === 'string' ? s.text.trim().slice(0, 20_000) : '', asked = typeof s.asked === 'number' ? s.asked : 0
  if (s.answers) {
    const a = map<unknown>(s.answers), w = window
    if (!w) return 'closed'
    const l = w.questions.map(q => a[q.question])
    if (!l.every((x): x is string => typeof x === 'string' && x.length > 0)) return 'other question'
    w.give(Object.fromEntries(w.questions.map((q, i) => [q.question, l[i] as string])))
    return undefined
  }
  if (!words) return 'empty'
  if (window || now.working) return 'busy'
  if (now.began > asked + 3000) return 'over'
  void $.prompt.submit({ text: words, asUser: true }).catch(() => undefined)
  return undefined
}

/** While Claude's own question window is open: whoever answers first counts, the person in the window or the person in the app. */
export async function either<R>(questions: readonly { question: string }[], shown: Promise<R>, made: (answers: Record<string, string>) => R): Promise<R> {
  let mine: Window | undefined
  const given = new Promise<R>(done => { mine = { questions, give: a => done(made(a)) }; window = mine })
  try { return await Promise.race([shown, given]) } finally { if (window === mine) window = undefined }
}

/** Whether a tool call touches the place where only the person's answers lie. */
export const meddles = (call: unknown) => /project-cards[\s\S]{0,400}\b(answers|ears)\b/.test(JSON.stringify(call ?? ''))
