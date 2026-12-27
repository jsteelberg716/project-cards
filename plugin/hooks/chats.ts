// Which project a chat belongs to, what this chat is about, and who else is at work.

import type { EngineInterface as Engine } from 'claude-code'

import * as B from './board'
import { change, inside, json, map, open, shared, slashes, text, user } from './files'
import { parse } from './light'
import type { Light } from './light'
import type { Short } from './long'
import { full, meant, places } from './place'
import { idles, tells } from './proof'
import { hide, mask } from './secret'
import type { Card } from './place'

const HOUR = 3_600_000
/** looked: when the board was read last. saved: when this chat was written down last. seen: the version of the board it knows. light: what is left out where. */
export const known: { looked: number; saved: number; seen: number; light?: { at: number; is: Light } } = { looked: 0, saved: 0, seen: -1 }
export let me: Me | undefined
/** rest: the place for chats about nothing in particular. */
export type Home = { id: string; name: string; folder: string; rest: boolean }
/** weak: it ended well, and proves nothing all the same. */
export type Run = { cmd: string; at: number; ok: boolean; tail: string; weak?: 'idle' | 'hidden' }
/** This chat, as the others see it, and what it was told last. out: what it goes without, decided when it begins and after a squeeze. kept: what of that it got back. size: what the last answer read. ends: until when Claude keeps that ready. page: the notes the chat goes on with, until they were handed over. lit: when it was compacted. short: what is written down for its next message, see long.ts. hid: how much a reply took when the person put the hint about it away. apart: the person wrote "(without Projects)", so it is left as Claude makes it. */
export type Me = B.Busy & { apart?: boolean; home: Home; told?: B.Board; toldOf?: string; mine: string[]; kept: string[]; out?: string[]; runs: Run[]; warned: string[]; fresh?: boolean; size?: number; ends?: number; page?: string; lit?: number[]; short?: Short; hid?: number; sum?: number; from?: number }

async function cardsOf($: Engine, dir: string): Promise<Card[]> { return B.list<Card>(json(await text($, dir + '/projects.json')), 'id', 'name', 'folder') }
const homeOf = (c: Card, home: string): Home => ({ id: c.id, name: c.name || c.id, folder: full(c.folder, home), rest: c.id === 'everything-else' })
/** Where the Mac app has put this chat. "Everything else" counts only if the person put it there: else the app just doesn't know yet. */
async function placed($: Engine, dir: string, chat: string, cards: Card[]): Promise<Card | undefined> {
  const w = map<{ p?: string; by?: string }>(json(await text($, dir + '/who.json'))?.chats)[chat], c = cards.find(c => c.id === w?.p)
  return c && (c.id !== 'everything-else' || w?.by === 'you') ? c : undefined
}
/** Whether the Mac app has put this chat elsewhere since, by its title, its work or the person's own hand. */
export async function moved($: Engine, m: Me): Promise<boolean> {
  const dir = await shared($), c = await placed($, dir, m.chat, await cardsOf($, dir))
  if (!c || c.id === m.home.id) return false
  m.home = homeOf(c, await user($)); m.project = c.id
  return true
}
/** said: the first words of the chat. was: where it stood before, once these were read. */
async function find($: Engine, dir: string, chat: string, cwd: string, said: string, was?: Home): Promise<Home> {
  const home = await user($), cards = await cardsOf($, dir), made = (c: Card) => homeOf(c, home)
  const repo = await $.session.repo().catch(() => null), root = repo?.root ?? cwd
  if (cards.length > 0) {
    const own = await placed($, dir, chat, cards)
    if (own) return made(own)
    for (const at of new Set([cwd, root])) {
      const l = cards.flatMap(c => places(c, home).map(f => ({ c, f }))).filter(x => x.f !== home && inside(at, x.f))
      if (l.length === 0) continue
      const most = Math.max(...l.map(x => x.f.length)), near = [...new Set(l.filter(x => x.f.length === most).map(x => x.c))]
      if (near.length === 1 && near[0]!.id !== 'everything-else') return made(near[0]!)
      // the folder all chats start from: the words tell which project it is about, whichever that is
      const rest = near.find(c => c.id === 'everything-else'), about = meant(rest ? cards : near, said, home, l.find(x => x.f.length === most)!.f)
      return about ? made(about) : was ?? made(rest ?? near[0]!)
    }
  }
  if (root === home || root === '/' || !root) {
    const about = meant(cards, said, home, home)
    return about ? made(about) : was ?? { id: 'everything-else', name: 'Everything else', folder: root, rest: true }
  }
  // no card for it: the repository, or the folder, is the project
  const path = dir + '/folders.json', had = map<string>(json(await text($, path))), name = B.base(root)
  if (had[root]) return { id: had[root]!, name, folder: root, rest: false }
  let id = B.slug(name)
  const taken = new Set([...Object.values(had), ...cards.map(c => c.id)])
  for (let n = 2; taken.has(id); n++) id = `${B.slug(name)}-${n}`
  await change($, path, s => map<string>(json(s)), x => { x[root] = id; return id })
  return { id, name, folder: root, rest: false }
}
const apart = /\(without projects\)/i

// MARK: keys and passwords

/** A command that ran, as it is written down: without its keys and passwords. One that could not be looked through is not written down, only that something ran. */
export async function noted($: Engine, cmd: string, how: Omit<Run, 'cmd'>): Promise<Run> {
  const c = await mask($, cmd), t = how.tail && await mask($, how.tail)
  return { ...how, cmd: c === undefined ? '(left out)' : B.short(c, 400), tail: B.short(t ?? '', 160) }
}
/** What an older version wrote down of a chat or a board, without the keys and passwords in it. Whether there were any. */
async function wash($: Engine, x: Record<string, unknown>): Promise<boolean> {
  let hit = false
  const clean = async (o: unknown, k: string) => { const r = map<unknown>(o), s = r[k]; if (typeof s !== 'string' || !s) return; const t = (await mask($, s)) ?? hide(s); if (t !== s) { r[k] = t; hit = true } }
  const runs = B.list<Run>(x.runs, 'cmd')
  for (const r of runs) if (r.tail && (idles(r.cmd) || !tells(r.tail))) { r.tail = ''; hit = true }
  const goals = [...B.list<B.Goal>(x.goals, 'id'), ...B.list<B.Goal>(map<unknown>(x.told).goals, 'id')]
  await Promise.all([clean(x, 'about'), ...runs.flatMap(r => [clean(r, 'cmd'), clean(r, 'tail')]), ...goals.map(g => clean(g.proof, 'what'))])
  return hit
}
/** Takes keys and passwords out of what older versions wrote down. Looks only at what changed since it last did. */
export async function scrub($: Engine): Promise<void> {
  const dir = await shared($), mark = dir + '/washed.json', since = Number(json(await text($, mark))?.at) || 0, now = await $.clock.now()
  let all = true
  for (const d of ['busy', 'boards']) for (const f of await $.fs.list(`${dir}/${d}`).catch(() => [])) {
    if (!f.name.endsWith('.json') || f.mtimeMs < since - 60_000) continue
    const path = `${dir}/${d}/${f.name}`
    let done = false
    for (let i = 0; i < 4 && !done; i++) {
      const o = await open($, path), x = json(o.text)
      if (!o.there) { done = true; break }
      if (!x) break          // damaged, or locked just now: it stays as it is, and is looked at again next time
      done = !(await wash($, x)) || await $.fs.write(path, (d === 'boards' ? JSON.stringify(x, null, 1) : JSON.stringify(x)) + '\n', { ifVersion: o.version }).then(r => r.isSet, () => false)
    }
    all &&= done
  }
  if (all) await $.fs.write(mark, JSON.stringify({ at: now }) + '\n')
}
/** Whether git keeps this folder, or one around it. Asked without git itself: on a Mac that has no developer tools, the mere call makes macOS offer to install them, in every new chat. */
export async function tracked($: Engine, dir: string): Promise<boolean> {
  for (let d = slashes(dir).replace(/\/+$/, ''), n = 0; d && n < 40; d = d.slice(0, d.lastIndexOf('/')), n++) if (await $.fs.exists(`${d}/.git`).catch(() => false)) return true
  return false
}
export async function mine($: Engine, said = ''): Promise<Me> {
  const chat = await $.session.id()
  if (me?.chat === chat && !said) return me
  const dir = await shared($), cwd = await $.session.cwd()
  if (me?.chat !== chat) {
    const old = json(await text($, `${dir}/busy/${chat}.json`)) as Partial<Me> | undefined, _ = old && await wash($, old as Record<string, unknown>), top = !(await tracked($, cwd)) ? '' : await $.process.run(['git', 'rev-parse', '--show-toplevel'], { cwd, timeoutMs: 4000 }).then(r => (r.exitCode === 0 ? r.stdout.trim() : ''), () => '')
    const home = old?.home ?? (await find($, dir, chat, cwd, said))
    me = { chat, project: home.id, root: slashes(top || cwd), about: old?.about ?? '', at: old?.at ?? 0, working: false, files: old?.files ?? {}, home, told: old?.told ? B.parse(JSON.stringify(old.told)) : undefined, toldOf: old?.toldOf, mine: old?.mine ?? [], kept: old?.kept ?? [], out: Array.isArray(old?.out) ? old.out : undefined, runs: old?.runs ?? [], warned: old?.warned ?? [], size: old?.size, ends: old?.ends, page: old?.page, lit: old?.lit, short: old?.short, hid: old?.hid, sum: old?.sum, from: old?.from }
    me.apart = old ? old.apart === true : apart.test(await $.session.messages().then(l => l.find(x => x.role === 'user')?.text ?? '', () => ''))
    known.looked = 0; known.saved = 0; known.seen = -1
  }
  if (said) {
    if (apart.test(said)) me.apart = true
    else if (/\(with projects\)/i.test(said)) me.apart = false
    const home = await find($, dir, chat, cwd, me.about ? '' : said, me.about ? me.home : undefined)
    if (home.id !== me.home.id) { me.home = home; me.project = home.id; known.light = undefined; if (!(await begun($))) { me.out = undefined; $.ui.invalidate('tool.list') } }
    if (!me.about) me.about = B.short((await mask($, B.line(said))) ?? '', 90)
  }
  return me
}
export async function save($: Engine, m: Me, now: number): Promise<void> {
  known.saved = now; m.at = now
  const files = Object.fromEntries(Object.entries(m.files).filter(([, t]) => now - t < 24 * HOUR).sort((a, b) => b[1] - a[1]).slice(0, 80))
  m.files = files; m.runs = m.runs.slice(-40); m.mine = m.mine.slice(-60); m.warned = m.warned.slice(-60)
  await $.fs.write(`${await shared($)}/busy/${m.chat}.json`, JSON.stringify(m) + '\n')
}
/** The other chats that work in the same project or folder now. */
export async function others($: Engine, m: Me, now: number): Promise<B.Busy[]> {
  const dir = (await shared($)) + '/busy', l = await $.fs.list(dir).catch(() => []), o: B.Busy[] = []
  for (const f of l) {
    if (!f.name.endsWith('.json') || f.name === m.chat + '.json') continue
    if (now - f.mtimeMs > 30 * 24 * HOUR) {          // the chat may be picked up again: what it still needs then stays
      const b = json(await text($, `${dir}/${f.name}`)) as Partial<Me> | undefined
      if (b && !b.page && !b.apart) await $.fs.remove(`${dir}/${f.name}`).catch(() => undefined)
      continue
    }
    if (now - f.mtimeMs > 3 * HOUR) continue
    const b = json(await text($, `${dir}/${f.name}`)) as B.Busy | undefined
    if (b && typeof b.chat === 'string' && typeof b.at === 'number' && b.files && typeof b.files === 'object' && now - b.at <= 3 * HOUR && (b.project === m.project && !m.home.rest || b.root === m.root)) o.push({ ...b, working: b.working && now - b.at < HOUR / 2 })
  }
  return o.sort((a, b) => b.at - a.at)
}
export async function titles($: Engine): Promise<Record<string, string>> {
  const w = map<{ t?: string }>(json(await text($, (await shared($)) + '/who.json'))?.chats)
  return Object.fromEntries(Object.entries(w).flatMap(([k, v]) => (typeof v?.t === 'string' && v.t ? [[k, B.short(v.t, 60)]] : [])))
}

/** What the Mac app set: what a chat goes without, and whether long ones are compacted by themselves. Read again once a minute. */
export async function light($: Engine, anew = false): Promise<Light> {
  const now = await $.clock.now()
  if (anew || !known.light || now - known.light.at > 60_000) known.light = { at: now, is: parse(await text($, (await shared($)) + '/light.json')) }
  return known.light.is
}
/** Whether Claude has answered in this chat yet. */
export function begun($: Engine): Promise<boolean> { return $.session.messages().then(l => l.some(x => x.role === 'assistant'), () => false) }
