// Long chats. Every answer reads the whole chat again, so each step of a long one costs more. This keeps it the same chat and compacts it: what was said becomes a page of notes, the last exchanges stay word for word, and all of it is kept as text to look things up in. None of it asks Claude.

import type { EngineInterface as Engine, SessionMessage } from 'claude-code'

import * as B from './board'
import { save } from './chats'
import type { Me } from './chats'
import { json, shared, text, user } from './files'
import { closing, pick, plain, veil, words as parted } from './recall'
import { hide } from './secret'

/** What was said in one turn: the person's words, first and while Claude worked, and the reply it ended with. at 0: before this was written down. */
export type Turn = { at: number; you: string[]; claude: string }

const MIN = 60_000
/** Above warm a chat is made light when a turn has ended. Above cold it is once the next answer would have to read all of it anew anyway: what Claude keeps ready of a chat goes about an hour after the last answer. Worked out on nine days of real chats, and once more on a week of them: warm, anything from 230,000 to 420,000 comes within a twentieth of the best. Earlier costs more, because a compacted chat has to be read in anew once. */
export const limit = (window: number, cold: boolean) => (cold ? Math.min(150_000, window * 0.4) : Math.min(300_000, window * 0.6))
export const due = (size: number, window: number, cold: boolean) => size > limit(window, cold)
/** What a person sees of it where Claude never shortens a chat by itself. Everywhere else it happens inside an answer, and the chat says nothing. */
export const NOTE = 'This chat got long, so it goes on lighter from here. Everything above stays here to read, and Claude can look up all of it. Nothing to do.'

// MARK: what was said, as text

const two = (n: number) => String(n).padStart(2, '0')
export const day = (at: number) => { const d = new Date(at); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}` }
const stamp = (at: number) => (at ? `${day(at)} ${two(new Date(at).getHours())}:${two(new Date(at).getMinutes())}` : 'earlier')
const HEAD = /^## (earlier|\d{4}-\d\d-\d\d \d\d:\d\d) · (you|you, while Claude worked|Claude)$/
export const write = (t: Turn) => [...t.you.map((y, i) => `## ${stamp(t.at)} · you${i > 0 ? ', while Claude worked' : ''}\n\n${y}\n`), `## ${stamp(t.at)} · Claude\n\n${t.claude || '(no reply)'}\n`].join('\n') + '\n'
export function read(s: string): Turn[] {
  const o: Turn[] = []
  let who = '', l: string[] = []
  const put = () => {
    const t = l.join('\n').trim(), last = o[o.length - 1]
    if (who && last && t) { if (who === 'Claude') last.claude = t; else last.you.push(t) }
    l = []
  }
  for (const x of s.split('\n')) {
    const h = HEAD.exec(x)
    if (!h) { l.push(x); continue }
    put()
    const is = h[2]!, at = h[1] === 'earlier' ? 0 : Date.parse(h[1]!.replace(' ', 'T'))
    if (is === 'you' || is === 'Claude' && (who === 'Claude' || who === '')) o.push({ at, you: [], claude: '' })
    who = is
  }
  put()
  return o
}

/** Commands that only turn a switch of Claude's, or show something. */
const OWN = /^\s*\/(compact|clear|model|config|settings|fast|effort|context|usage|cost|status|permissions|mcp|plugins?|login|logout|help|resume|rename|board|hooks|memory|agents|tasks|exit|quit)\s*$/gm
/** The person's own words, without what the engine and the hooks put around them. What another chat wrote says so. The Mac app does the same with old logs, in Said.swift. */
export function clean(s: string): string {
  return s.replace(/<(system-reminder|task-notification|local-command-[a-z]+|command-message|command-args|side-sessions-event|ci-monitor-event)\b[^>]*>[\s\S]*?<\/\1>/g, '')
    .replace(/(?:Another Claude session sent a message:\s*)?<cross-session-message\b[^>]*from-name="([^"]*)"[^>]*>\s*/g, '(from another chat, $1) ').replace(/(?:Another Claude session sent a message:\s*)?<cross-session-message\b[^>]*>\s*/g, '(from another chat) ')
    .replace(/<\/cross-session-message>(?:\s*This came from another Claude session[\s\S]*$)?/g, '')
    .replace(/<command-name>([\s\S]*?)<\/command-name>/g, '$1').replace(/^\[Image: [^\]\n]*\]$/gm, '').replace(/^\[Request interrupted by user[^\]]*\]$/gm, '').replace(/^Caveat: The messages below[^\n]*$/gm, '').replace(/^\s*Tool loaded\.\s*$/, '').replace(OWN, '').replace(/\n{3,}/g, '\n\n').trim()
}
/** What a message asks for. The app puts notes in front of the person's words, such as which chats are linked. '' when there is nothing else, or only news of the app: then nobody asked for anything. */
export function wished(s: string): string {
  const t = s.replace(/^\s*(?:<system-reminder>[\s\S]*?<\/system-reminder>\s*)+/, '')
  return /^\s*<(task-notification|system-reminder|side-sessions-event|ci-monitor-event)\b/.test(t) ? '' : t.trim()
}
/** Claude's own summary of what came before. A line of the engine can stand in front of it. */
const CARRIED = /^(?:<[a-z-]+\/>|<system-reminder>[\s\S]*?<\/system-reminder>|The summarized conversation included[^\n]*|\s)*This session is being continued from a previous conversation/
type Said = Pick<SessionMessage, 'role' | 'toolResults'> & { toolUses: readonly Pick<SessionMessage['toolUses'][number], 'tool_use_id'>[] }
/** Where the messages begin that Claude hasn't answered yet: the newest words, and all that came right before them. The length of the list: none of them is in it. */
export function unanswered(l: readonly Said[]): number {
  let i = l.length
  while (i > 0 && l[i - 1]!.role === 'user' && !l[i - 1]!.toolResults?.length) i--
  return i
}
/** What stays when a chat is made light inside an answer: from here on. A message the person didn't write themself, such as one of another chat, isn't in the list. It hangs on to what was said before it, so that stays too: Claude's last answer, and never what a tool said without the call it belongs to. -1: nothing can stay. */
export function stays(l: readonly Said[], unseen: boolean): number {
  const n = unanswered(l), calls = new Set<string>()
  if (n < l.length && !unseen) return n
  for (let i = n - 1; i >= 0; i--) {
    for (const r of l[i]!.toolResults ?? []) calls.add(r.tool_use_id)
    for (const t of l[i]!.toolUses) calls.delete(t.tool_use_id)
    if (l[i]!.role === 'assistant' && calls.size === 0) return i
  }
  return -1
}
/** The turns in what Claude has before it now, and its own summary of what came before. */
export function turns(l: readonly Pick<SessionMessage, 'role' | 'text'>[]): { turns: Turn[]; summary: string } {
  const o: Turn[] = []
  let summary = ''
  for (const m of l) {
    if (m.role === 'assistant') { if (m.text.trim()) { if (o.length === 0) o.push({ at: 0, you: [], claude: '' }); o[o.length - 1]!.claude = m.text.trim() } continue }
    if (CARRIED.test(m.text)) { summary = m.text; continue }
    const s = clean(m.text)
    if (s && s !== NOTE) o.push({ at: 0, you: [s], claude: '' })
  }
  return { turns: o, summary }
}

// MARK: the page

const cut = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + ' …')
const stands = /\b(never|always|don'?t|do not|must|only|make sure|from now on|remember|no more|stop|instead)\b/i
/** A message in one line. A long one keeps its beginning, and every sentence that sounds like a rule. */
export function gist(s: string, n: number): string {
  const l = plain(s)
  if (l.length <= n) return l
  const head = cut(l, Math.round(n * 0.6)), o: string[] = []
  let left = n - head.length
  for (const x of l.slice(head.length - 2).split(/(?<=[.!?])\s+/)) if (stands.test(x) && x.length < left) { o.push(x); left -= x.length + 1 }
  return [head, ...o].join(' ')
}
function asked(l: Turn[], room: number): string[] {
  const all = l.flatMap(t => t.you.map(y => ({ at: t.at, y }))), first = all[0], o: string[] = []
  if (!first) return []
  const line = (x: { at: number; y: string }, n: number) => `- ${x.at ? stamp(x.at) + ': ' : ''}${gist(x.y, n)}`
  let left = room - 600
  for (let i = all.length - 1; i > 0; i--) {
    const s = line(all[i]!, o.length < 8 ? 700 : o.length < 30 ? 320 : 170)
    if (s.length > left) break
    o.push(s); left -= s.length + 1
  }
  const out = all.length - 1 - o.length
  return [line(first, 600), ...(out > 0 ? [`- (${out} more in between, to be found with "recall")`] : []), ...o.reverse()]
}
function done(l: Turn[], room: number): string[] {
  const o: string[] = [], had = new Set<string>()
  let left = room, n = 0
  for (const t of [...l].reverse()) {
    n += 1
    for (const x of closing(t.claude)) {
      if (had.has(x) || n > 2 && x.startsWith('Still open then')) continue
      const s = `- ${t.at ? day(t.at) + ': ' : ''}${cut(x, n < 12 ? 320 : 180)}`
      if (s.length > left) return o.reverse()
      had.add(x); o.push(s); left -= s.length + 1
    }
  }
  return o.reverse()
}
/** The parts of Claude's own summary, and how much of the room each gets where it can't stay whole. */
const parts: [RegExp, number][] = [[/primary request/i, 0.32], [/pending|optional next|next step/i, 0.12], [/current work/i, 0.1], [/key technical|constraints|decisions/i, 0.13], [/files and code/i, 0.13], [/errors/i, 0.07], [/problem solving/i, 0.07], [/all user messages/i, 0.16]]
const passing = /current work|next step/i, words = /all user messages/i
/** What the engine puts around a summary, for the one who reads it next. */
const frame = /^(This session is being continued from|The summarized conversation included|<[a-z-]+\/>$|Summary:$|If you need specific details from before compaction|Of the tools listed above|The messages after this summary|Continue the conversation from where|Resume directly|Recent messages are preserved)/
type Section = { name: string; n: number; l: string[] }
export function sections(summary: string): Section[] {
  const o: Section[] = [{ name: '', n: 0, l: [] }]
  for (const s of summary.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').split('\n')) {
    if (frame.test(s.trim())) continue
    // its parts are numbered. A list inside a part is too, so a part has to have a known name and a higher number
    const h = /^(?:#{1,4}\s*)?\**\s*(\d{1,2})[.)]\s+\**([A-Z][^:*]{3,60}?)\s*(?:\*\*|:|$)(.*)$/.exec(s), n = Number(h?.[1] ?? 0), last = o[o.length - 1]!
    if (h && n > last.n && n < 16 && parts.some(p => p[0].test(h[2]!))) o.push({ name: h[2]!, n, l: h[3]!.replace(/^[\s*:]+/, '') ? [h[3]!.replace(/^[\s*:]+/, '')] : [] }); else last.l.push(s)
  }
  return o.map(x => ({ ...x, l: x.l.join('\n').trim().split('\n') })).filter(x => x.l.some(s => s.trim()))
}
/** As much of these lines as there is room for, in their order. What sounds like a rule goes first: a forgotten rule is worse than a forgotten detail. */
export function most(l: string[], room: number): string[] {
  if (l.reduce((n, s) => n + s.length + 1, 0) <= room) return l
  const short = l.map(s => (s.trim() ? /^\s*/.exec(s)![0].slice(0, 4) + gist(s, stands.test(s) ? 900 : 420) : '')), keep = new Set<number>()
  let left = room - 40
  for (const first of [true, false]) short.forEach((s, i) => { if (s && !keep.has(i) && stands.test(l[i]!) === first && s.length < (first ? left - room * 0.35 : left)) { keep.add(i); left -= s.length + 1 } })
  return [...short.filter((_, i) => keep.has(i)), `(${l.filter(s => s.trim()).length - keep.size} lines left out here)`]
}
/** Claude's own summary: whole where there is room. since: the turns that came after it. What was "current" then is over after a few. */
export function carry(summary: string, room: number, since = 0): string {
  const l = sections(summary).filter(x => since < 3 || !passing.test(x.name)), size = (x: Section) => x.l.reduce((n, s) => n + s.length + 1, 0), all = l.reduce((n, x) => n + size(x), 0)
  const name = (x: Section) => (x.name ? [`## ${x.name}${since >= 3 && /pending/i.test(x.name) ? ' (then)' : ''}`] : [])
  if (all <= room) return l.map(x => [...name(x), ...x.l].join('\n')).join('\n')
  if (l.length < 3) return most(l.flatMap(x => x.l), room).join('\n')
  // what a part doesn't need goes to the others. The words said are kept as text anyway, so they give way first
  const share = (x: Section) => parts.find(p => p[0].test(x.name))?.[1] ?? 0.05, has = new Map(l.map(x => [x, 0]))
  let left = room, open = l.filter(x => !words.test(x.name) || all - size(x) < room)
  while (open.length > 0) {
    const sum = open.reduce((n, x) => n + share(x), 0), done = open.filter(x => size(x) <= left * share(x) / sum)
    if (done.length === 0) { for (const x of open) has.set(x, left * share(x) / sum); break }
    for (const x of done) { has.set(x, size(x)); left -= size(x) }
    open = open.filter(x => !done.includes(x))
  }
  return l.filter(x => has.get(x)! > 200).map(x => [...name(x), ...most(x.l, has.get(x)!)].join('\n')).join('\n')
}

/** What Claude did since the person last wrote, step by step, in a few words each. */
export function steps(l: readonly Pick<SessionMessage, 'role' | 'text' | 'toolUses'>[]): string[] {
  const from = l.findLastIndex(m => m.role === 'user' && !!clean(m.text) && !CARRIED.test(m.text)), o: string[] = []
  for (const m of l.slice(from + 1)) for (const u of m.toolUses) {
    const i = u.input as { description?: string; command?: string; file_path?: string; notebook_path?: string; query?: string; prompt?: string }, f = i.file_path ?? i.notebook_path ?? '', bad = u.isError ? ' (failed)' : ''
    const s = u.tool === 'Bash' ? cut(plain(hide((i.description || (i.command ?? '').split('\n')[0]!).slice(0, 2000))), 140) + bad : /^(Edit|Write|MultiEdit|NotebookEdit)$/.test(u.tool) ? `Changed ${B.base(f)}${bad}` : /^(Agent|Task)$/.test(u.tool) ? `Helper: ${cut(plain(i.description ?? i.prompt ?? ''), 140)}` : u.tool === 'WebSearch' ? `Searched the web: ${cut(plain(i.query ?? ''), 120)}` : ''
    if (s && s !== o[o.length - 1]) o.push(s)
  }
  let left = 3000
  return o.slice(-45).reverse().filter(s => (left -= s.length + 3) > 0).reverse()
}
type Task = { content: string; status: string }
/** The task list as it stood, if something on it is still open. */
export function tasks(l: readonly Pick<SessionMessage, 'toolUses'>[]): string[] {
  let t: Task[] = []
  for (const m of l) for (const u of m.toolUses) {
    const i = u.input as { items?: Task[]; todos?: Task[]; advance?: boolean; done?: number[]; start?: number }
    if (u.tool === 'TodoWrite' && Array.isArray(i.todos)) t = i.todos.map(x => ({ ...x }))
    if (!u.tool.endsWith('__update_plan')) continue
    if (Array.isArray(i.items)) t = i.items.map(x => ({ ...x }))
    if (i.advance) { for (const x of t) if (x.status === 'in_progress') x.status = 'completed'; const n = t.find(x => x.status === 'pending'); if (n) n.status = 'in_progress' }
    for (const n of i.done ?? []) if (t[n - 1]) t[n - 1]!.status = 'completed'
    if (i.start && t[i.start - 1]) { for (const x of t) if (x.status === 'in_progress') x.status = 'completed'; t[i.start - 1]!.status = 'in_progress' }
  }
  // the last step closes by itself when the turn ends
  return t.some(x => x.status === 'pending') ? t.map(x => `- ${x.status === 'completed' ? 'done' : x.status === 'pending' ? 'open' : 'begun'}: ${cut(plain(String(x.content)), 160)}`) : []
}

/** since: the turns after the summary. runs: commands Claude left running. */
export type Page = { turns: Turn[]; summary: string; since?: number; steps?: string[]; tasks?: string[]; runs?: string[]; files: string[]; folder: string; log: string }
/** The words of one turn, the newest whole for as long as there is room, the ones before that in a line each. */
function spoken(l: string[], room: number, each: number): string[] {
  let left = room
  const o: string[] = []
  for (const y of [...l].reverse()) {
    if (left < -1800) { o.push(`(${l.length - o.length} earlier ones of this turn, to be found with "recall")`); break }
    const s = left > 300 ? cut(y, Math.min(each, left)) : gist(y, 160)
    o.push(s); left -= s.length
  }
  return o.reverse()
}
/** The engine hands over at most 100,000 letters of such notes. More than that, and Claude would see only the first lines. */
const MOST = 72_000
export function page(p: Page): string {
  const real = p.turns.filter(t => t.you.length > 0 || t.claude), last = real.slice(-4), before = real.slice(0, -4), since = p.since ?? 0, o: string[] = []
  const said = asked(before, 12_000), did = done(before, 6500)
  if (said.length > 0) o.push('# What the person said, oldest first', said.join('\n'))
  if (did.length > 0) o.push('# What was done', did.join('\n'))
  if (p.files.length > 0) o.push('# Files you changed, newest first', p.files.slice(0, 25).map(f => '- ' + cut(f, 120)).join('\n'))
  if (last.length > 0) {
    o.push('# The last exchanges, word for word')
    last.forEach((t, i) => {
      const n = i === last.length - 1
      for (const y of spoken(t.you, n ? 10_000 : 2500, n ? 7000 : 2500)) o.push(`## The person${t.at ? `, ${stamp(t.at)}` : ''}`, y)
      if (n && p.steps && p.steps.length > 0) o.push('## Your steps then', p.steps.map(x => '- ' + x).join('\n'))
      if (t.claude) o.push('## You', cut(t.claude, n ? 8000 : 2000))
    })
  }
  if (p.tasks && p.tasks.length > 0) o.push('# Your task list as it stood', p.tasks.join('\n'))
  if (p.runs && p.runs.length > 0) o.push('# Still running in the background', p.runs.map(x => '- ' + x).join('\n'))
  o.push('# To look things up', `do "recall" (the tool mcp__projects__project) finds what was said in this chat, word for word, and the notes of earlier ones. As text: ${p.folder}. Every command and result: ${p.log}`)
  // Claude's own summary gets the room that is left
  const old = p.summary ? carry(p.summary, Math.min(since < 3 ? 45_000 : since < 12 ? 30_000 : 18_000, Math.max(12_000, MOST - 700 - o.join('\n\n').length)), since) : ''
  return ['This is still the same chat. To keep each answer small, everything up to here was set aside, and these notes stand in for it. Go on from them as if nothing had happened, without a word about it. Files and results you had read are no longer before you: read again what you need. What the person asked for, and every limit they set, still holds.',
    ...(old ? [`# From your own summary of the time before${since > 0 ? ` (${since} turn${since > 1 ? 's' : ''} ago)` : ''}`, old] : []), ...o].join('\n\n')
}

/** What was said about these words, word for word. */
export function fits(l: Turn[], words: string, most: number, now: number, room = 700): string[] {
  // most turns hold none of these words. Those needn't be taken apart
  const q = [...parted(words)], all = l.flatMap((t, i) => { const s = `${t.you.join('\n')}\n${t.claude}`, low = s.toLowerCase(); return q.some(w => low.includes(w)) ? [{ text: s, day: day(t.at || now - 90 * 86_400_000), kind: String(i), project: '' }] : [] })
  return pick(all, words, most, now).map(n => { const t = l[Number(n.kind)]!, w = t.you.join(' / '); return `${stamp(t.at)}${w ? ` · the person: ${around(w, words, room / 2)}` : ''}${t.claude ? ` · you: ${around(t.claude, words, room)}` : ''}` })
}
/** The place in a text where most of the words stand. */
export function around(s: string, words: string, n: number): string {
  const t = plain(s)
  if (t.length <= n) return t
  const w = [...new Set(words.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(x => x.length > 3))], low = t.toLowerCase()
  let at = 0, best = -1
  for (let i = 0; i < t.length; i += Math.round(n / 3)) { const c = low.slice(i, i + n), v = w.filter(x => c.includes(x)).length; if (v > best) { best = v; at = i } }
  return (at > 0 ? '… ' : '') + cut(t.slice(at).replace(at > 0 ? /^\S*\s/ : /^/, ''), n)
}

/** The skills a chat used once come back whole after every squeeze. The long ones are only named from then on. */
export function skills(s: string): string {
  const [head = '', ...l] = s.split(/^(?=### Skill: )/m), gone: string[] = [], kept: string[] = []
  for (const x of l) if (x.length > 5000) gone.push(x.slice(11, x.indexOf('\n')).trim()); else kept.push(x)
  if (gone.length === 0) return s
  return [kept.length > 0 ? (head + kept.join('')).trim() : '', `Skills used earlier in this chat: ${[...new Set(gone)].join(', ')}. Their texts are left out to keep the chat small. Load one again with the Skill tool before you do more of what it is for, without repeating set-up steps it had you do once.`].filter(Boolean).join('\n\n')
}

// MARK: in a chat

let open: Turn | undefined          // the turn that runs now
let going = false          // this file is making the chat light just now, by a command of its own
let low = false          // Claude's own limit for a chat stands at its lowest: it shortens this one before the answer that comes now
let stood: string | undefined          // where the limit stood
let armed = false          // it was put there for the turn that runs, and Claude hasn't shortened anything since
let unseen = false          // the message this turn began with isn't in the list of messages
let fixed = false          // it can't be moved here, or moving it does nothing
let wanted = false          // the person asked for this chat to be compacted
let line: Promise<unknown> = Promise.resolve()          // the notes are written by one at a time
let given = false          // the notes went along with this turn
let also: string[] = []          // what Claude said to something the person added while it worked
let asks = false          // and its next words are that
const servers = new Set<string>()          // commands left running since an earlier turn: nobody waits for them
let runs: string[] = []          // all that still runs, for the notes
let waits = false          // something Claude started still runs, and will wake it

async function folder($: Engine, m: Me): Promise<string> { return `${await shared($)}/said/${m.chat}` }
/** Without what looks like a key or a password. Claude's own filter takes only so much at a time. */
async function safe($: Engine, s: string): Promise<string> { const t = veil(s.length > 60_000 ? s.slice(0, 60_000) + ' …' : s); return $.session.redact(t).catch(() => t) }
/** The same for a long text, piece by piece. */
async function whole($: Engine, s: string): Promise<string> { const o: string[] = []; for (let i = 0; i < Math.min(s.length, 400_000); i += 50_000) o.push(await safe($, s.slice(i, i + 50_000))); return o.join('') }
async function history($: Engine, m: Me): Promise<Turn[]> {
  const dir = await folder($, m), l = (await $.fs.list(dir).catch(() => [])).map(f => f.name).filter(n => /^(earlier|\d{4}-\d\d-\d\d)\.md$/.test(n)).sort((a, b) => (a.startsWith('e') ? -1 : b.startsWith('e') ? 1 : a < b ? -1 : 1))
  return (await Promise.all(l.map(async n => read((await text($, `${dir}/${n}`)) ?? '')))).flat()
}

/** A turn begins with these words, or with none: something else woke Claude. */
export function begin(at: number, words: string): void { also = []; asks = false; open = { at, you: words ? [clean(words)].filter(Boolean) : [], claude: '' } }
/** The words this turn was to begin with never went in: there is no turn. */
export async function abandon($: Engine): Promise<void> { open = undefined; given = armed = asks = false; also = []; await rise($) }
/** Whether a turn runs: words that come now were said while Claude works. */
export const midway = () => open !== undefined
/** What the person added while Claude worked. It comes twice, as they wrote it and as Claude is told it. */
export function heard(s: string): void {
  const m = /^The user sent a new message while you were working:\n([\s\S]*?)(?:\n\nThis is how Claude Code surfaces|$)/.exec(s), w = clean(m?.[1] ?? s)
  if (w && open && !open.you.includes(w)) { open.you.push(w); asks = true }
}
/** Claude said something in the middle of its work. */
export function spoke(s: string): void { if (asks && open && s.trim()) { also.push(s.trim()); asks = false } }
/** What the person picked when Claude asked them in a window of its own. */
export function chose(answers: unknown): void {
  if (open && answers && typeof answers === 'object') for (const [q, a] of Object.entries(answers)) if (typeof a === 'string' && a) open.you.push(`${a}\n(picked, to the question: ${cut(q.replace(/\s+/g, ' '), 400)})`)
}
export function stopped(tasks: readonly { id: string; type: string; status: string; description?: string; command?: string }[]): void {
  const l = tasks.filter(t => t.status === 'running' || t.status === 'pending')
  waits = l.some(t => !(t.type === 'shell' && servers.has(t.id)))
  for (const t of l) servers.add(t.id)
  runs = l.slice(0, 12).map(t => `${t.id} (${t.type}): ${cut(plain(hide((t.description || t.command || '').slice(0, 2000))), 160)}`)
}
/** The turn is over: what was said is written down. asked: whether Claude was asked at all. */
export async function end($: Engine, m: Me, answer: string, aborted: boolean, asked: boolean): Promise<void> {
  const t = open
  if (!t) return
  const u = await $.session.usage().catch(() => undefined)
  open = undefined
  await rise($)
  if (armed && asked && !aborted && (m.short || (await ripe($, m)))) fixed = true
  armed = false
  if (fixed && m.short) { m.short = undefined; wanted = true }          // Claude read all of it after all: a command does it once this turn is over
  if (given && asked) m.page = undefined          // a command that never reaches Claude would lose them
  given = false
  if (asked) { m.size = u?.context.tokens ?? m.size; m.ends = u?.promptCache?.expiresAt }
  if (t.you.length === 0 && !answer.trim()) return
  const path = `${await folder($, m)}/${day(t.at)}.md`, was = (await text($, path)) ?? '', you: string[] = []
  for (const y of t.you) you.push(await safe($, y))
  const between = also.filter(s => s !== answer.trim()).map(s => '- ' + cut(s, 1500).replace(/\n/g, '\n  '))
  const all = was + write({ at: t.at, you, claude: `${(await safe($, answer.trim())) || (aborted ? '(stopped by the person)' : '')}${between.length > 0 ? '\n\nSaid while it worked:\n' + (await safe($, between.join('\n'))) : ''}` })
  if (all.length < 3_900_000) { await $.fs.write(path, all); m.from ??= t.at }
}

/** Whether it is time to make this chat light. */
async function ripe($: Engine, m: Me): Promise<boolean> {
  const u = await $.session.usage().catch(() => undefined), window = u?.context.window ?? 200_000, now = await $.clock.now(), cold = now > (u?.promptCache?.expiresAt ?? m.ends ?? 0) - 3 * MIN
  let size = u?.context.tokens ?? m.size ?? 0
  if (!size) size = (await $.session.messages().catch(() => [])).reduce((n, x) => n + x.text.length + x.toolUses.reduce((k, t) => k + (t.text?.length ?? 0) + 200, 0), 0) / 3.6 + 30_000
  return due(size, window, cold) && (!waits || cold)
}
/** Whether Claude shortens long chats by itself here. Then this can happen inside its next answer, without a word about it in the chat. */
async function quietly($: Engine): Promise<boolean> { return !fixed && (await $.session.usage({ breakdown: 'summary' }).catch(() => undefined))?.context.breakdown?.isAutoCompactEnabled === true }
/** What is written down for the next message of a chat that got long: from then on Claude reads only that. It counts from the moment it lies there, since no reply takes more any more. How many tokens it was, and is. */
export type Short = { at: number; from: number; to: number }
/** The person asked for it while Claude works: it is done once this reply is there. */
export const wants = (on?: boolean): boolean => (on === undefined ? wanted : (wanted = on))
/** Compacts this chat without asking Claude: all of it is written down now, and `slip` leaves only that with the next message. Undefined: nothing was said yet, or a turn began meanwhile. */
export async function shorten($: Engine, m: Me): Promise<Short | undefined> {
  if (m.short) return m.short
  const u = (await $.session.usage({ breakdown: 'summary' }).catch(() => undefined))?.context, from = u?.tokens ?? m.size ?? 0, now = await $.clock.now()
  const all = await $.session.messages().catch(() => []), s = await alone(() => compose($, m, all, now))
  if (!s) { wanted = false; return undefined }
  if (open) { wanted = true; return undefined }
  // what Claude has before it in every chat here: its own rules, tools and lists
  const own = (u?.breakdown?.categories ?? []).reduce((n, c) => n + (c.kind === 'used' && c.id !== 'messages' ? c.tokens : 0), 0) || Math.min(45_000, from)
  wanted = false
  m.short = { at: now, from, to: Math.min(from, Math.round(own + s.length / 3.6 + 3000)) }
  await save($, m, m.at)
  return m.short
}
/** Nothing runs in this chat just now. If it is time, or the person wants it, it is compacted. Where Claude never shortens a chat itself that is a command of its own, after this returns: the chat may not be held while it does. command: it is that. */
export async function lighten($: Engine, m: Me, auto: boolean): Promise<Short | 'command' | undefined> {
  if (going || m.working || open || m.page || m.short) return m.short
  if (!wanted && !(auto && (await ripe($, m)))) return undefined
  if (!m.apart && (await quietly($))) return shorten($, m)
  going = !m.apart          // in a chat without Projects it is Claude's own summary
  wanted = false
  void $.command.run({ command: 'compact', args: '' }).catch(() => undefined).then(() => { $.clock.after(5000, () => { going = false }) })
  return 'command'
}
/** A message comes. If it is time, Claude's own limit goes down to its lowest for this one answer: it then shortens the chat before it reads it, and `hand` says what stays. */
export async function slip($: Engine, m: Me, auto: boolean, hidden = false): Promise<void> {
  if (going || low || m.page || !(m.short || wanted || auto && (await ripe($, m))) || !(await quietly($))) return
  stood = await $.env.get('CLAUDE_CODE_AUTO_COMPACT_WINDOW')
  const r = await $.env.set('CLAUDE_CODE_AUTO_COMPACT_WINDOW', '100000')
  if (r.deny) { fixed = true; return }
  low = armed = true
  unseen = hidden
  $.clock.after(2 * MIN, () => { void rise($) })
}
/** The limit goes back to where it stood. */
export async function rise($: Engine): Promise<void> {
  if (!low) return
  low = false
  await $.env.set('CLAUDE_CODE_AUTO_COMPACT_WINDOW', stood)
}
/** A message Claude Code answers itself. `/context` would show the lowered limit. */
export const engines = (s: string) => s.search(OWN) >= 0
/** Inside an answer, Claude names its tools again only with the step after it. */
export const LATER = 'The lists of your further tools, skills, agents and connected services are not before you at this moment. They come again right after your next tool call, and all of them are still there. If you need one of them before that, look it up with ToolSearch instead of saying you do not have it.'
/** Whether the limit is down just now. That is meant for the chat itself, not for a helper that works for it. */
export const lowered = () => low
/** What the person said in the turn that runs now. */
export const uttered = () => (open?.you ?? []).join('\n')
/** All that was said in this chat before a moment, written down by the Mac app, if it is there and can. */
async function past($: Engine, m: Me, to: string, before: number): Promise<boolean> {
  const can = json(await text($, (await shared($)) + '/who.json'))?.can, log = (await $.session.info().catch(() => undefined))?.transcriptPath, home = await user($)
  if (!Array.isArray(can) || !can.includes('said') || !log) return false
  for (const app of [`${home}/Applications`, '/Applications']) {
    const run = `${app}/Projects.app/Contents/MacOS/Projects`
    if (!(await $.fs.exists(run).catch(() => false))) continue
    await $.fs.write(to + '.new', '')          // its folder has to be there
    const r = await $.process.run([run, '-said', log, to + '.new', String(before / 1000)], { timeoutMs: 25_000 }).catch(() => undefined), s = r?.exitCode === 0 ? await text($, to + '.new') : undefined
    await $.fs.remove(to + '.new').catch(() => undefined)
    if (!s) return false
    await $.fs.write(to, s)
    return true
  }
  return false
}
/** One after the other: two at once would write into the same files. */
function alone<T>(f: () => Promise<T>): Promise<T> { const r = line.then(f, f); line = r.catch(() => undefined); return r }
/** All that was said is written down, and what the chat goes on with comes back as one page. '': nothing was said yet. */
async function compose($: Engine, m: Me, messages: readonly SessionMessage[], now: number): Promise<string> {
  const dir = await folder($, m), here = turns(messages)
  let l = await history($, m)
  if (here.summary) { await $.fs.write(`${dir}/summary.md`, await whole($, here.summary).catch(() => '')); m.sum = now }
  // a chat older than this: all that was said in it is written down too, once. The Mac app reads it from the log in a second or two. Without it, what Claude still has before it has to do
  if (!(await $.fs.exists(`${dir}/earlier.md`).catch(() => true)) && await past($, m, `${dir}/earlier.md`, m.from ?? now)) l = await history($, m)
  if (!(await $.fs.exists(`${dir}/earlier.md`).catch(() => true))) {
    const known = new Set(l.flatMap(t => t.you)), old = here.turns.filter(t => !t.you.some(y => known.has(y)) && !l.some(x => x.claude && x.claude === t.claude)), o: Turn[] = []
    for (const t of old) o.push({ at: 0, you: await Promise.all(t.you.map(y => safe($, y))), claude: await safe($, t.claude) })
    await $.fs.write(`${dir}/earlier.md`, o.map(write).join('').slice(0, 3_900_000))
    l = [...o, ...l]
  }
  if (l.length === 0) return ''
  const files = Object.entries(m.files).sort((a, b) => b[1] - a[1]).map(([f]) => (f.startsWith(m.root + '/') ? f.slice(m.root.length + 1) : f))
  return page({ turns: l, summary: (await text($, `${dir}/summary.md`)) ?? '', since: here.summary ? here.turns.length : l.filter(t => t.at > (m.sum ?? now)).length, steps: await Promise.all(steps(messages).map(s => safe($, s))), tasks: await Promise.all(tasks(messages).map(s => safe($, s))), runs: await Promise.all(runs.map(s => safe($, s))), files, folder: dir, log: (await $.session.info().catch(() => undefined))?.transcriptPath ?? 'not kept' })
}
/** The squeeze this file asked for: the notes are written, and all that stays is what Claude hasn't answered yet, or one line. Undefined: this one is not ours. */
export async function hand($: Engine, m: Me, all: readonly SessionMessage[], trigger: string): Promise<{ messages: SessionMessage[] } | { skip: string } | undefined> {
  if (trigger === 'precompute') return low ? { skip: 'not now' } : undefined          // Claude getting a summary ready ahead of time: nothing to do with this
  const inside = low && trigger === 'auto', from = inside ? stays(all, unseen) : all.length
  await rise($)
  if (!inside && !(going && trigger === 'manual') || from < 0) return undefined
  going = armed = false
  const now = await $.clock.now(), to = `${await folder($, m)}/page.md`, s = await alone(() => compose($, m, all.slice(0, inside ? unanswered(all) : from), now))
  if (!s) return { skip: 'nothing was said yet' }
  await $.fs.write(to, s)
  wanted = false
  m.page = to; m.short = undefined; m.hid = undefined; m.lit = [...(m.lit ?? []), now].slice(-40)
  await save($, m, now)
  return { messages: inside ? all.slice(from) : [{ role: 'user', text: NOTE, toolUses: [] }] }
}
/** Claude squeezed the chat itself: its summary is worth more to the next page than the messages it stands for. */
export async function squeezed($: Engine, m: Me, l: readonly SessionMessage[]): Promise<void> {
  const s = l.find(x => x.role === 'user' && CARRIED.test(x.text))
  if (s) { await $.fs.write(`${await folder($, m)}/summary.md`, await whole($, s.text)); m.sum = await $.clock.now() }
  m.page = m.short = m.hid = undefined
  wanted = false
}
/** The notes, with the first words after the chat was made light, and what was said earlier about these. */
export async function give($: Engine, m: Me, words: string): Promise<string | undefined> {
  if (!m.page || given) return undefined
  const s = await text($, m.page), now = await $.clock.now()
  if (!s) return undefined
  given = true
  const l = words ? fits((await history($, m)).slice(0, -4), words, 3, now) : []
  return l.length > 0 ? `${s}\n\n# Said earlier about what they ask now\n\n${l.map(x => '- ' + x).join('\n')}` : s
}
/** For "recall": this chat's own words. */
export async function quote($: Engine, m: Me, words: string): Promise<string[]> { return fits(await history($, m), words, 4, await $.clock.now(), 900) }
