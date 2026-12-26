// The person's answers from the Projects app: a click there is said here as their own words. The app puts it into a file for this one chat; nothing else may write there.

import type { EngineInterface as Engine } from 'claude-code'

import { inside, json, map, shared, text } from './files'
import { full } from './shell'

/** A wish of the person's that isn't words: compact this chat. fresh: it was left for this chat while it wasn't running. */
export type Wish = (fresh: boolean) => Promise<Record<string, unknown>>
type Said = { id?: unknown; text?: unknown; asked?: unknown; answers?: unknown }
type Window = { questions: readonly { question: string }[]; give: (a: Record<string, string>) => void }
/** What this chat is doing: whether it works, and when it was last spoken to. */
export type Now = () => { working: boolean; began: number }

let window: Window | undefined          // Claude's own question window, while it is open
let chat = ''          // the chat that listens now
let looking = false

/** Looks every second or so whether an answer lies there, as long as this chat runs. */
export async function listen($: Engine, now: Now, compact: Wish): Promise<void> {
  await look($, now, compact, true)
  $.clock.every(1200, () => { void look($, now, compact).catch(() => { looking = false }) })
}
async function look($: Engine, now: Now, compact: Wish, fresh = false): Promise<void> {
  if (looking) return
  looking = true
  try {
    const id = await $.session.id(), dir = await shared($)
    if (id !== chat) { chat = id; await $.fs.write(`${dir}/ears/${id}.json`, JSON.stringify({ at: await $.clock.now(), can: ['compact'] }) + '\n') }          // the app sees by this that it can answer here, and what else a click can do
    await wish($, `${dir}/answers/${id}.compact`, compact, fresh)
    const path = `${dir}/answers/${id}.json`, at = await $.fs.stat(path).catch(() => undefined)
    if (at?.kind !== 'file') return
    const said = json(await text($, path)) as Said | undefined
    try { await $.fs.remove(path) } catch { return }          // the app took it back
    if (typeof said?.id !== 'string') return
    const why = await say($, said, now())
    await $.fs.write(`${dir}/answers/${id}.got.json`, JSON.stringify({ id: said.id, ok: !why, ...(why ? { why } : {}) }) + '\n')
  } finally { looking = false }
}
/** The person clicked "Compact" in the app, just now or while this chat wasn't running. */
async function wish($: Engine, path: string, compact: Wish, fresh: boolean): Promise<void> {
  if ((await $.fs.stat(`${path}.json`).catch(() => undefined))?.kind !== 'file') return
  const id = json(await text($, `${path}.json`))?.id
  try { await $.fs.remove(`${path}.json`) } catch { return }
  if (typeof id === 'string') await $.fs.write(`${path}.got.json`, JSON.stringify({ id, ...await compact(fresh) }) + '\n')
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

const spot = /project-cards["']?[\\/]+(?:\.[\\/]+)*["']?(?:\{[^}\s]*)?(?:answers|ears)\b/, named = /[$%][\w{}():-]+["'%]*[\\/]+["']?(?:\{[^}\s]*)?(?:answers|ears)\b/, bare = /(?:^|[\s"'`=(<>/\\])(?:answers|ears)(?=$|[\s"'`)/\\;&|])/
/** What a call runs, whatever the tool is called: a shell, a terminal, a helper that starts programs. says: the fields that hold a command. */
const runs = (x: unknown, says: RegExp, k = ''): string[] => (typeof x === 'string' ? (says.test(k) ? [x] : []) : Array.isArray(x) ? x.flatMap(y => runs(y, says, k)) : x && typeof x === 'object' ? Object.entries(x).flatMap(([n, y]) => runs(y, says, n)) : [])
/** Whether a tool call touches the place where only the person's answers lie. Only where it goes counts, not what it writes: a text about that place is fine. A shell can hide a path in more ways than can be read here, so this keeps honest work out of there and is no lock. */
export function meddles(call: Record<string, unknown>, cwd: string, home: string, dir: string): boolean {
  const tool = String(call.tool ?? ''), own = full(dir, cwd, home), here = full('.', cwd, home), there = (p: string) => ['answers', 'ears'].some(x => inside(p, `${own}/${x}`))
  if (tool === 'Read' || tool === 'Grep' || tool === 'Glob') return false
  if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(tool)) { const p = call.file_path ?? call.notebook_path; return typeof p === 'string' && there(full(p, cwd, home)) }
  const shell = (said: string) => {
    const c = said.replace(/\$\{?HOME\}?|\$env:USERPROFILE/g, '~')
    if (spot.test(c) || c.includes(own.slice(own.lastIndexOf('/') + 1)) && named.test(c)) return true
    // from inside the folder the short name is enough, whether the shell stands there already or goes there first
    const at = [here]
    for (const m of c.matchAll(/(?:^|[\s;&|(])(?:cd|pushd|Set-Location|sl)\s+("[^"\n]+"|'[^'\n]+'|[^\s;&|)'"]+)/g)) at.push(full(m[1]!.replace(/^["']|["']$/g, ''), at[at.length - 1]!, home))
    return at.some(there) || at.includes(own) && bare.test(c)
  }
  if (runs(call, tool.startsWith('mcp__') ? /^(command|cmd|script|code|input|stdin|args|arguments)$/i : /^(command|cmd|script|code|input|stdin)$/i).some(shell)) return true
  const paths = (x: unknown): string[] => (typeof x === 'string' ? (x.length < 1000 && /^(file:|[~./\\]|[A-Za-z]:[\\/])\S/.test(x) && !x.includes('\n') ? [x] : []) : x && typeof x === 'object' ? Object.values(x).flatMap(paths) : [])
  return paths(call).some(p => there(full(p.replace(/^file:\/\//, ''), cwd, home)))
}
