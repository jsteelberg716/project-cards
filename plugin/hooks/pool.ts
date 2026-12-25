// The pool: finished pieces with no project's name or colors in them, that a chat puts into its project as they are.
// parts.json lists every part. One whose files lie in pool/<id>/ is ready to be taken; what else there is to know of it is in pool/about.json.

import type { EngineInterface as Engine } from 'claude-code'

import type { Part } from './board'
import * as B from './board'
import { change, inside, json, map, text } from './files'
import { secret } from './secret'

/** when: words of a request it fits, a few to a phrase. needs: pieces that come along, put into the folder `at` if it names one. swap: the name in its files that becomes the app's own. used: where it went. */
export type About = { when?: string[]; needs?: string[]; at?: string; swap?: string; look?: string; kind?: string; used?: { project: string; name: string; into: string; at: number }[] }
type File = { v: 1; is: Record<string, About> }

const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string' && s !== '') : [])
const parse = (s: string | undefined): File => ({ v: 1, is: Object.fromEntries(Object.entries(map<About>(json(s)?.is)).filter(([, a]) => a && typeof a === 'object')) })
export async function about($: Engine, dir: string): Promise<Record<string, About>> { return parse(await text($, dir + '/pool/about.json')).is }
export const ready = (p: Part, dir: string) => { const f = strings(p.files); return f.length > 0 && f.every(x => inside(x, `${dir}/pool/${p.id}`)) }

/** They say they want none of what exists. Claude hears of the pool all the same, it just isn't pointed at a piece. */
const fresh = /\b(from scratch|something (completely |totally |entirely )?different|(completely|totally|entirely) (different|new)|(don'?t|do not|never|without) (re-?us|us)(e|ing) (the pool|old|existing|what)|nothing like|not like (the|my|our) other)/i
/** The pieces a request sounds like: every word of one phrase in one sentence. */
export function fits(parts: Part[], is: Record<string, About>, said: string): Part[] {
  if (fresh.test(said)) return []
  const l = said.slice(0, 6000).toLowerCase().split(/[.!?\n]+/).map(s => s.split(/[^\p{L}\p{N}+]+/u).filter(Boolean))
  return parts.map(p => ({ p, n: Math.max(0, ...strings(is[p.id]?.when).map(w => { const k = w.toLowerCase().split(/\s+/); return l.some(s => k.every(x => s.some(y => y === x || x.length > 3 && y.startsWith(x)))) ? k.length : 0 })) })).filter(x => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 2).map(x => x.p)
}

/** What must not go into a piece for every app: a key, or the name of the project it came from. */
export function leftover(source: string, project: string): string | undefined {
  if (secret(source)) return 'a key or a password'
  const n = project.replace(/[^\p{L}\p{N}]/gu, '')
  return n.length > 3 && new RegExp(`${n}`, 'i').test(source.replace(/[ _-]/g, '')) ? `the name ${project}` : undefined
}
/** Whether Claude's own filter for keys finds one. It takes only so much at a time. A text it can't look through counts as one that holds a key. */
async function masked($: Engine, s: string): Promise<boolean> {
  for (let i = 0; i < s.length; i += 90_000) { const t = s.slice(i, i + 90_500); if ((await $.session.redact(t).catch(() => undefined)) !== t) return true }
  return false
}
/** Keeps clean copies of the files, so the piece stays as it is when the project moves on. Answers where they are, or what is wrong. */
export async function store($: Engine, dir: string, id: string, project: string, files: string[], a: About): Promise<string[] | string> {
  const names = files.map(B.base)
  if (new Set(names).size < names.length) return 'Two of the files have the same name.'
  for (const f of files) { const s = await text($, f), w = s === undefined ? 'something that is no text' : leftover(s, project) ?? (await masked($, s) ? 'what looks like a key or a password' : undefined); if (w) return `${B.base(f)} still holds ${w}. A piece for every app has none of that: colors, type and names come from outside. Make a clean copy, then keep that one.` }
  const o: string[] = []
  for (const f of files) { const to = `${dir}/pool/${id}/${B.base(f)}`; if (f !== to) await $.fs.copy(f, to); o.push(to) }
  if ((await change($, dir + '/pool/about.json', parse, x => { x.is[id] = { ...x.is[id], ...a }; return id })) === undefined) return `It was not kept: ${dir}/pool/about.json could not be written. Tell the person.`
  return o
}

export type Taken = { put: string[]; kept: string[]; there: string[]; pieces: Part[] }
/** Puts a piece and what it needs into a folder. A file that is there already is never touched. */
export async function take($: Engine, dir: string, parts: Part[], p: Part, into: string, name: string | undefined, home: { id: string; name: string; root: string }, now: number): Promise<Taken | string> {
  const is = await about($, dir), me = is[p.id] ?? {}, whole = !!me.swap, r: Taken = { put: [], kept: [], there: [], pieces: [] }
  if (whole && !/^[A-Za-z][A-Za-z0-9]{1,40}$/.test(name ?? '')) return 'Say what the app is called in "as": letters and digits, no spaces.'
  const own = (s: string) => (me.swap && name ? s.split(me.swap).join(name) : s)
  const all: { p: Part; to: string }[] = [], seen = new Set<string>()
  const add = (x: Part, to: string) => { if (seen.has(x.id)) return; seen.add(x.id); all.push({ p: x, to }); for (const n of strings(is[x.id]?.needs)) { const q = parts.find(y => y.id === n && ready(y, dir)); if (q) add(q, whole && me.at ? `${into}/${me.at}` : into) } }
  add(p, into)
  for (const { p: x, to } of all) {
    const had = whole ? undefined : (is[x.id]?.used ?? []).find(u => u && typeof u.into === 'string' && inside(u.into, home.root) && inside(into, home.root) && u.into !== to), root = `${dir}/pool/${x.id}/`
    if (had && await $.fs.exists(`${had.into}/${x.files[0]!.slice(root.length)}`).catch(() => false)) { r.there.push(`${x.name} (${had.into})`); continue }
    for (const f of x.files) {
      const at = `${to}/${own(f.slice(root.length))}`
      if (await $.fs.exists(at).catch(() => false)) { r.kept.push(at); continue }
      const s = own(f) !== f || whole ? await text($, f) : undefined
      if (s !== undefined && own(s) !== s) await $.fs.write(at, own(s)); else await $.fs.copy(f, at)
      r.put.push(at)
    }
    r.pieces.push(x)
  }
  const ids = new Map(all.filter(x => r.pieces.includes(x.p)).map(x => [x.p.id, x.to]))
  await change($, dir + '/pool/about.json', parse, x => { for (const [i, to] of ids) { const a = x.is[i] ??= {}; a.used = [...(Array.isArray(a.used) ? a.used : []).filter(u => u?.into !== to), { project: home.id, name: whole ? name! : home.name, into: to, at: now }].slice(-30) } return 'ok' })
  return r
}
