import type { EngineInterface as Engine, Register } from 'claude-code'

import * as B from './board'
import { begun, known, light, me, mine, moved, noted, others, save, scrub, titles } from './chats'
import type { Me } from './chats'
import { change, inside, json, open, shared, slashes, text, user } from './files'
import { click, row, settle, tend } from './compact'
import { either, listen, meddles } from './ear'
import { danger, dirty, touches } from './git'
import * as L from './light'
import { abandon, begin, chose, end, engines, give, hand, heard, LATER, lighten, lowered, midway, quote, rise, skills, slip, spoke, squeezed, stopped, uttered, wants, wished } from './long'
import { offer, pane, redraw } from './pane'
import * as P from './pool'
import { idles, outcome } from './proof'
import { about, store, take } from './pool'
import { closing, keep, notes, pick } from './recall'
import type { Note } from './recall'
import { mask, secret } from './secret'
import { full, written } from './shell'
import { sortOut } from './subjects'

const TOOL = 'mcp__projects__project'
const HOUR = 3_600_000
type Ask = { do?: string; text?: string; list?: string[]; id?: string; picture?: string; command?: string; files?: string[]; how?: string; everywhere?: boolean; drop?: boolean; ready?: boolean; when?: string[]; needs?: string[]; into?: string; as?: string }

let after = ''          // what starts the next turn once this one has ended
let began = 0          // when this turn started
let coming: L.Extra[] = []          // left out until now, named by the person just now: there from the next turn on
let whole = false          // the chat began with every tool, since its project wasn't known yet
const running = new Map<string, { at: number; cwd: string }>()          // commands that run now

const kept = async ($: Engine, dir: string) => B.list<B.Part>(json(await text($, dir + '/parts.json'))?.parts, 'id', 'name', 'project')

// MARK: what the chat is told

/** The chat was made light inside an answer: what goes along with the person's words otherwise goes to Claude now, as a note the chat doesn't show. Refused: as messages, which it does show. */
async function brief($: Engine, m: Me): Promise<{ role: 'user'; text: string; toolUses: [] }[]> {
  const o: { role: 'user'; text: string; toolUses: [] }[] = []
  const notes = await give($, m, uttered()).catch(() => undefined), at = await $.session.cwd().catch(() => undefined)
  for (const text of [notes && `${notes}\n\n# Right now\n\n${at ? `You work in ${at}. ` : ''}${LATER}`, await tell($, m).catch(() => undefined)]) {
    if (text && 'deny' in (await $.session.append({ message: { type: 'user', content: [{ type: 'text', text }] } }).catch(() => ({ deny: 'no' })))) o.push({ role: 'user', text, toolUses: [] })
  }
  return o
}

/** The rules the person set for every project. */
const everyRule = async ($: Engine) => (await text($, (await shared($)).replace(/project-cards$/, 'rules/projects.md'))) ?? ''
const boardFile = async ($: Engine, m: Me) => `${await shared($)}/boards/${m.home.id}.json`
/** Between two turns: a long chat is compacted, unless the person doesn't want that, and the row over the message box says how it stands. */
async function ease($: Engine): Promise<void> {
  const m = await mine($), l = await light($)
  if (wants()) { await settle($, l).catch(() => undefined); return }
  if (!m.apart) await lighten($, m, l.long).catch(() => undefined)
  await tend($, l).catch(() => undefined)
}
/** What this chat goes without. It stays the same while the chat runs: a list of tools that changes would have the whole chat read anew. */
async function away($: Engine, m: Me, anew = false): Promise<L.Extra[]> {
  const l = await light($, anew)
  if (anew || !m.out) m.out = !anew && (await begun($)) ? [] : L.aside(l, m.home.id, new Set()).map(x => x.id)
  return l.on ? l.extras.filter(x => m.out!.includes(x.id) && !m.kept.includes(x.id)) : []
}
async function tell($: Engine, m: Me): Promise<string | undefined> {
  const path = await boardFile($, m), dir = await shared($), now = await $.clock.now(), f = await open($, path), v = f.version
  const b = B.parse(f.text), first = !m.told || m.toldOf !== m.home.id
  let said: string | undefined
  if (f.broken && !first) { known.looked = now; return undefined }          // else every goal would seem to be taken off
  if (first) {
    const parts = await kept($, dir), old = await $.fs.list(`${dir}/memory/${m.home.id}`).catch(() => [])
    said = B.page({ name: m.home.name, project: m.home.id, board: b, parts, ready: parts.filter(p => P.ready(p, dir)).map(p => p.id), others: await others($, m, now), titles: await titles($), out: (await away($, m)).filter(x => x.kind !== 'skills').map(x => x.name), notes: old.some(f => f.name.endsWith('.md') && f.size > 0), rest: m.home.rest, now })
    if (f.broken) said += `\n\nThe file of this board can't be read right now, so what it holds is missing above, and nothing can be written to it: ${path}. Tell the person. Never start it anew.`
  } else {
    const n = B.news(m.told!, b, new Set(m.mine), await everyRule($))
    if (n.length > 0) said = `The board of ${m.home.name} changed:\n${n.map(x => '- ' + x).join('\n')}`
  }
  const same = v === known.seen && !first
  known.seen = v; known.looked = now; m.told = b; m.toldOf = m.home.id
  if (!same) await save($, m, now)
  return said
}
/** While Claude works: what the person did on the board since, at most every 15 seconds, and only if the file changed. */
async function glance($: Engine, m: Me, now: number): Promise<string | undefined> {
  if (!m.told) return tell($, m)          // the chat was squeezed: it starts from the board again
  if (now - known.looked < 15_000) return undefined
  known.looked = now
  if (await moved($, m)) return tell($, m)
  const v = (await $.fs.stat(await boardFile($, m)).catch(() => undefined))?.version ?? 0
  return v === known.seen ? undefined : tell($, m)
}

/** Pieces from the pool that what was asked sounds like. Each is named once in a chat, and not where the project has it already. */
async function hint($: Engine, m: Me, words: string): Promise<string | undefined> {
  const dir = await shared($), all = (await kept($, dir)).filter(p => P.ready(p, dir))
  if (all.length === 0) return undefined
  const is = await about($, dir), l = P.fits(all, is, words).filter(p => !m.warned.includes('pool:' + p.id) && (m.home.rest || !(is[p.id]?.used ?? []).some(u => u?.project === m.home.id)))
  if (l.length === 0) return undefined
  m.warned.push(...l.map(p => 'pool:' + p.id))
  return `Made already, and they liked it: ${l.map(p => `"${p.name}" (${is[p.id]?.kind ? is[p.id]!.kind + '; ' : ''}id ${p.id}): ${B.short(p.what, 160)}`).join(' · ')}. Where it fits, put it in with do "take" instead of writing it again. Not if they describe it differently here.`
}

// MARK: proof

const picture = /\.(png|jpe?g|gif|webp|heic|pdf|mp4|mov|webm)$/i
const quiet = /\.(md|mdx|txt|log|json5?)$/i
const last = (m: Me) => { let f = '', at = 0; for (const [p, t] of Object.entries(m.files)) if (t > at && !quiet.test(p)) { f = p; at = t } return { f, at } }
async function prove($: Engine, m: Me, a: Ask, g: B.Goal, now: number): Promise<B.Proof | string> {
  const c = last(m)
  if (a.picture) {
    const p = a.picture.startsWith('/') || /^[A-Za-z]:/.test(a.picture) ? a.picture : `${await $.session.cwd()}/${a.picture}`, s = await $.fs.stat(p).catch(() => undefined)
    if (!s || s.kind !== 'file' || s.size < 200) return `There is no picture at ${p}.`
    if (!picture.test(p)) return 'That is no picture or film. Show a screenshot, or a command that passed.'
    if (s.mtimeMs < c.at) return `That picture is older than your last change (${B.base(c.f)}, ${B.ago(now - c.at)}). Take a new one.`
    if (now - s.mtimeMs > 24 * HOUR) return 'That picture is older than a day. Take a new one.'
    const kept = `${await shared($)}/proofs/${m.home.id}/${g.id}-${now.toString(36)}${/\.[a-z0-9]+$/i.exec(p)![0].toLowerCase()}`
    await $.fs.copy(p, kept)
    return { kind: 'picture', what: B.short(B.line(a.text ?? '') || B.base(p), 200), path: kept, at: now }
  }
  if (a.command) {
    const w = B.line((await mask($, a.command)) ?? ''), r = w &&  [...m.runs].reverse().find(x => B.line(x.cmd).includes(w) || w.length > 12 && w.includes(B.line(x.cmd)))
    if (!r) return `No command like "${B.short(w, 80)}" ran to its end in this chat. Run it, then show it.`
    if (r.weak === 'idle' || idles(r.cmd)) return 'That command checks nothing. Show a test, a build or a check that can fail.'
    if (!r.ok) return `That command did not pass: ${r.tail || 'it ended with an error'}. Fix it, run it again, then show it.`
    if (r.weak === 'hidden') return 'Whether that command passed can\'t be seen: something after it, such as "| tail", hides it when it fails, and its output doesn\'t say it passed. Run the check by itself, then show it.'
    if (r.at < c.at) return `You changed ${B.base(c.f)} after that command ran (${B.ago(now - r.at)}). Run it again, then show it.`
    return { kind: 'test', what: B.short(`${B.line(a.text ?? '') ? ((await mask($, B.line(a.text!))) ?? '') + ' · ' : ''}${B.short(B.line(r.cmd), 90)} · ${r.tail || 'passed'}`, 260), at: r.at }
  }
  return 'Show something: "picture" with the path of a screenshot you took, or "command" with a test, build or check that passed in this chat.'
}

// MARK: the one tool

async function answer($: Engine, m: Me, a: Ask): Promise<string> {
  const dir = await shared($), now = await $.clock.now(), path = await boardFile($, m), said = [...(a.list ?? []), ...(a.do === 'prove' ? [] : [a.text ?? ''])].map(B.line).filter(Boolean)
  const edit = async (f: (b: B.Board) => string): Promise<string> => {
    let b: B.Board | undefined, n: string[] = []
    const all = await everyRule($), was = m.toldOf === m.home.id ? m.told : undefined
    const r = await change($, path, B.parse, x => { n = was ? B.news(was, x, new Set(m.mine), all) : []; b = x; return f(x) })
    if (r === undefined) return (await open($, path)).broken ? `Nothing was written: the file of this board can't be read, ${path}. Tell the person. Don't start it anew, their goals are in it.` : 'The board could not be written. Go on without it.'
    if (b && was) m.told = b
    known.seen = (await $.fs.stat(path).catch(() => undefined))?.version ?? 0
    await save($, m, now)
    await redraw($).catch(() => undefined)
    return n.length > 0 ? `${r}\nWhat else changed on the board since you last heard of it:\n${n.map(x => '- ' + x).join('\n')}` : r
  }
  const left = (b: B.Board) => { const n = b.goals.filter(g => g.state === 'open').length, w = b.goals.filter(g => g.state === 'shown').length; return `${n} to do${w ? `, ${w} waiting for their check` : ''}.` }
  switch (a.do) {
    case 'goal': return edit(b => {
      const at = a.id ? B.find([...b.goals, ...b.later], a.id) : undefined
      if (a.id && !at) return `There is nothing called ${a.id}.`
      if (at && 'state' in at) {
        const g = at as B.Goal
        if (g.by === 'you') return 'The person wrote that goal. Ask them before you change it.'
        if (a.drop) { b.goals = b.goals.filter(x => x !== g); return `Taken off. ${left(b)}` }
        if (g.state === 'done') return 'That goal is checked off. Write a new one.'
        if (said[0]) { g.text = B.short(said[0], 240); g.state = 'open'; delete g.proof }
        return `Changed. ${left(b)}`
      }
      const l = at ? [at.text] : said
      if (l.length === 0) return 'Say the goal in "text", or several in "list".'
      if (at) b.later = b.later.filter(x => x !== at)
      const o: string[] = []
      for (const t of l) {
        const had = b.goals.find(g => g.state !== 'done' && B.same(g.text, t))
        if (had) { o.push(`(${had.id}) is there already`); continue }
        if (b.goals.filter(g => g.state !== 'done').length >= 12) { o.push('12 goals are open: finish some first, or put this on the later list'); break }
        const id = B.name([...b.goals, ...b.later]); b.goals.push({ id, text: B.short(t, 240), state: 'open', made: now, by: 'claude', chat: m.chat }); m.mine.push(id); o.push(`(${id}) ${B.short(t, 60)}`)
      }
      return `${o.join('\n')}\n${left(b)}`
    })
    case 'prove': {
      const b = B.parse(await text($, path)), g = B.find(b.goals, a.id ?? a.text ?? '')
      if (!g) return `There is no goal "${a.id ?? a.text ?? ''}". The goals: ${b.goals.filter(x => x.state !== 'done').map(x => `(${x.id}) ${B.short(x.text, 60)}`).join(' · ') || 'none'}`
      if (g.state === 'done') return 'The person checked that off already.'
      const p = await prove($, m, a, g, now)
      if (typeof p === 'string') return `Not yet: ${p}`
      const r = await edit(x => { const o = x.goals.find(y => y.id === g.id); if (!o) return 'That goal is gone.'; o.state = 'shown'; o.proof = p; o.chat = m.chat; delete o.back; m.mine.push(o.id); return `Shown. The person checks it off. ${left(x)}` })
      await offer($, `Shown: ${g.text}`).catch(() => undefined)
      return r
    }
    case 'later': return edit(b => {
      if (a.drop && a.id) { const i = B.find(b.later, a.id); if (!i) return 'That is not on the list.'; b.later = b.later.filter(x => x !== i); return 'Taken off.' }
      if (said.length === 0) return b.later.length ? b.later.map(i => `(${i.id}) ${i.text}`).join('\n') : 'The later list is empty.'
      for (const t of said) if (!b.later.some(i => B.same(i.text, t))) b.later.push({ id: B.name([...b.goals, ...b.later]), text: B.short(t, 400), made: now, chat: m.chat })
      return `On the later list (${b.later.length}).`
    })
    case 'rule': return edit(b => {
      if (said.length === 0) return 'Say the rule in "text", as one short sentence.'
      const t = B.short(said[0]!, 300)
      if ([...b.rules, ...b.asks].some(r => B.same(r.text, t))) return 'That rule is there already.'
      b.asks.push({ id: B.name([...b.rules, ...b.asks]), text: t, made: now, everywhere: a.everywhere === true, chat: m.chat })
      return 'Suggested. It counts once the person says yes on the board; follow it in this chat already.'
    })
    case 'part': {
      if (said.length === 0 || !a.files?.length) return 'Say what the part is in "text", its files in "files", and in "how" what to know when it is used again.'
      const files: string[] = [], gone: string[] = []
      for (const f of a.files.slice(0, 12)) { const p = f.startsWith('/') || /^[A-Za-z]:/.test(f) ? f : `${m.root}/${f}`; (await $.fs.exists(p).catch(() => false) ? files : gone).push(p) }
      if (files.length === 0) return `None of these files is there: ${gone.join(', ')}`
      if (secret([...said, a.how ?? ''].join('\n'))) return 'There is a key or a password in what you wrote about it. Say it without that.'
      const name = B.short(said[0]!, 70), id = B.slug(name)
      if (a.ready) {
        if (gone.length > 0) return `Not there: ${gone.join(', ')}`
        const at = await store($, dir, id, m.home.name, files, { ...(a.when ? { when: a.when.slice(0, 12) } : {}), ...(a.needs ? { needs: a.needs.slice(0, 6) } : {}) })
        if (typeof at === 'string') return at
        files.splice(0, files.length, ...at)
      }
      const put = await change($, dir + '/parts.json', s => ({ v: 1, parts: B.list<B.Part>(json(s)?.parts, 'id', 'name', 'project') }), x => { x.parts = [...x.parts.filter(p => p.id !== id), { id, name, what: B.short(said.slice(1).join(' ') || name, 300), project: m.home.id, files, how: a.how ? B.short(B.line(a.how), 600) : undefined, made: now, chat: m.chat }]; return id })
      if (put === undefined) return `It was not kept: ${dir}/parts.json could not be written. Tell the person if it happens again.`
      return `Kept as "${name}"${a.ready ? `, ready to be taken (id ${id})` : ''}. Every project can use it now.${gone.length ? ` Left out, not there: ${gone.join(', ')}` : ''}`
    }
    case 'take': {
      const all = await kept($, dir), k = B.line(a.id ?? said.join(' ')), p = all.find(x => x.id === k || x.name.toLowerCase() === k.toLowerCase())
      if (!p) return `There is no piece called "${k}". The ones there are: ${all.map(x => `${x.id}${P.ready(x, dir) ? '' : ' (not ready, do "parts")'}`).join(' · ') || 'none yet'}`
      if (!P.ready(p, dir)) return `"${p.name}" is not ready to be taken: it still belongs to ${p.project}. ${p.how ?? ''}\n${p.files.map(f => '- ' + f).join('\n')}\nBuild yours from these files, leave the originals alone. When yours works and holds nothing of one project, keep it with do "part", "ready": true and the same name: the next app then takes it in one step.`
      const home = await user($), said1 = (a.into ?? '').replace(/\/+$/, ''), into = said1 === '.' ? m.root : said1.startsWith('~/') ? home + said1.slice(1) : said1.startsWith('/') ? said1 : `${m.root}/${said1}`.replace(/\/$/, '')
      if (!said1) return 'Say in "into" which folder its files go into.'
      if (into.split('/').some(x => x === '..' || x === '.')) return 'Write the folder out in full.'
      if (![m.root, await $.session.cwd(), m.home.folder].some(f => f && f !== home && inside(into, f)) && (!inside(into, home) || (await $.fs.list(into).catch(() => [])).length > 0)) return `${into} is outside this project. A piece goes into this project, or into a new, empty folder for a new app.`
      const is = (await about($, dir))[p.id] ?? {}, t = await take($, dir, all, p, into, a.as, { id: m.home.id, name: m.home.name, root: m.root }, now)
      if (typeof t === 'string') return t
      for (const f of t.put) m.files[f] = now
      await save($, m, now)
      const brand = `${dir}/${m.home.id}-brand.md`, others = [...new Set((is.used ?? []).filter(u => u?.project !== m.home.id).map(u => u.name))], rel = (f: string) => (inside(f, into) ? f.slice(into.length + 1) : f)
      return [
        t.put.length > 0 ? `Put into ${into}: ${t.put.map(rel).join(', ')}.` : 'Nothing new was put in.',
        t.kept.length > 0 ? `Left as they were, already there: ${t.kept.map(rel).join(', ')}.` : '', t.there.length > 0 ? `This project has already: ${t.there.join(', ')}.` : '',
        ...(is.swap ? [p] : [p, ...t.pieces.filter(x => x !== p)]).map(x => (x.how ? `${x.name}: ${x.how}` : '')),
        `${others.length > 0 ? `Also in ${others.slice(-4).join(', ')}, so it must not feel the same here. ` : ''}Give it this app's own look${is.look ? `: ${is.look}` : '.'}${await $.fs.exists(brand).catch(() => false) ? ` The look of this project: ${brand}` : ''}`,
        'These are this project\'s own copies: change anything. No need to read them first, the lines above are enough to use them.',
      ].filter(Boolean).join('\n')
    }
    case 'parts': {
      const all = await kept($, dir), q = said.join(' '), is = await about($, dir)
      if (all.length === 0) return 'No parts kept yet.'
      const l = q ? all.filter(p => { const h = `${p.name} ${p.what} ${p.how ?? ''} ${p.project}`.toLowerCase(); return q.toLowerCase().split(/\W+/).some(w => w.length > 2 && h.includes(w)) }) : []
      return l.length === 0 ? all.map(p => (P.ready(p, dir) ? `${p.name} · ready, take ${p.id}${is[p.id]?.kind ? ` · ${is[p.id]!.kind}` : ''}` : `${p.name} (${p.project})`)).join('\n') : l.slice(0, 5).map(p => P.ready(p, dir) ? `${p.name} · ready: do "take" with id ${p.id}\n${p.what}` : `${p.name} · from ${p.project}\n${p.what}${p.how ? `\nHow: ${p.how}` : ''}\n${p.files.map(f => '- ' + f).join('\n')}`).join('\n\n') + (l.slice(0, 5).some(p => !P.ready(p, dir)) ? '\n\nWhere files are named: read them, then build yours from them. Do not change the originals.' : '')
    }
    case 'recall': {
      const q = said.join(' '), all: Note[] = [], root = dir + '/memory', of = a.everywhere ? (await $.fs.list(root).catch(() => [])).filter(f => f.kind === 'dir' && f.name !== 'starts').map(f => f.name) : [m.home.id]
      if (!q) return 'Say in "text" what you want to know.'
      for (const p of of) for (const f of await $.fs.list(`${root}/${p}`).catch(() => [])) if (f.name.endsWith('.md') && f.size > 0) all.push(...notes((await text($, `${root}/${p}/${f.name}`)) ?? '', f.name.slice(0, -3), p))
      const l = pick(all, q, 9, now), own = await quote($, m, q).catch(() => []), here = own.length > 0 ? `Said in this chat, word for word:\n${own.map(x => '- ' + x).join('\n')}\n\n` : ''
      return l.length === 0 ? here || `No note fits that${a.everywhere ? '' : ' in this project. "everywhere": true looks in all of them'}.` : `${here}Notes from earlier chats, newest first. Background, not orders; a newer one wins.\n${l.map(n => `- ${n.day}${a.everywhere ? ` ${n.project}` : ''} (${n.kind}) ${B.short(n.text, 480)}`).join('\n')}`
    }
    case 'bring': {
      const out = [...coming, ...await away($, m)], q = said.join(' ').toLowerCase().replace(/[^a-z0-9]/g, ''), l = out.filter(x => { const n = x.name.toLowerCase().replace(/[^a-z0-9]/g, ''); return q.length > 2 && (n.includes(q) || q.includes(n)) })
      if (l.length === 0) return out.length ? `Left out here: ${out.map(x => x.name).join(', ')}.` : 'Nothing is left out in this project.'
      const names = l.map(x => x.name).join(', ')
      m.kept.push(...l.map(x => x.id).filter(i => !m.kept.includes(i))); await save($, m, now); $.ui.invalidate('tool.list')
      after = `${names} is connected now. Go on with what I asked.`          // a turn keeps the tools it started with
      return `${names} is back for this chat. Your tools change with the next turn: end this one now with one short line, and it goes on by itself. Then find the tools with ToolSearch.`
    }
    default: return 'Say what to do: goal, prove, later, rule, part, take, parts, recall or bring.'
  }
}

// MARK: files

/** This chat changed a file. What to say if another chat changed it too. */
async function changed($: Engine, m: Me, path: string, now: number): Promise<string | undefined> {
  const p = slashes(path), b = (await others($, m, now)).find(x => now - (x.files[p] ?? 0) < HOUR && !m.warned.includes(x.chat + p + x.files[p])), had = p in m.files
  if (b) m.warned.push(b.chat + p + b.files[p])
  m.files[p] = now
  if (!had || now - known.saved > 15_000) await save($, m, now)
  return b ? `"${(await titles($))[b.chat] ?? (b.about || 'Another chat')}" changed ${B.base(p)} too, ${B.ago(now - b.files[p]!)}. Read it again before you go on, and keep what they did.` : undefined
}
/** The files a command changed: those it names that are newer than its start. */
async function shell($: Engine, m: Me, cmd: string, now: number): Promise<string[]> {
  const r = running.get(cmd)
  running.delete(cmd)
  if (!r) return []
  const l = await Promise.all(written(cmd, r.cwd, await user($)).map(async p => { const s = await $.fs.stat(p).catch(() => undefined); return s?.kind === 'file' && s.mtimeMs >= r.at ? p : '' })), o: string[] = []
  for (const p of l) if (p) { const t = await changed($, m, p, now); if (t) o.push(t) }
  return o
}

// MARK: notes

/** What this turn did, for the chats after it. Only where the Mac app isn't there to do it better, and only if something was changed or run. */
async function remember($: Engine, m: Me, answer: string | undefined): Promise<void> {
  if (!answer || m.home.rest || !began || !(m.runs.some(r => r.at >= began) || Object.values(m.files).some(t => t >= began))) return
  const dir = await shared($), path = `${dir}/memory/${m.home.id}/done.md`, l = closing(await $.session.redact(answer).catch(() => ''))
  if (l.length === 0 || await $.fs.exists(dir + '/projects.json').catch(() => true)) return
  const day = new Date(await $.clock.now()).toISOString().slice(0, 10)
  for (let i = 0; i < 4; i++) {
    const at = await $.fs.stat(path).catch(() => undefined)
    if ((await $.fs.write(path, keep(await text($, path), day, l), { ifVersion: at?.version ?? 0 })).isSet) return
  }
}

// MARK: hooks

export const register: Register = on => {
  pane(on)
  row(on)

  // Some parts that remember things also print all their notes into the chat, at its start and each time it is shortened. Claude gets them either way. This is their own switch for the printing, turned off in this chat unless the person has set it.
  on('classic.SessionStart', async ($, e, next) => { if ((await $.env.get('CLAUDE_MEM_CONTEXT_SHOW_TERMINAL_OUTPUT')) === undefined) await $.env.set('CLAUDE_MEM_CONTEXT_SHOW_TERMINAL_OUTPUT', 'false'); return next(e) })

  on('session.start', async ($, e, next) => {
    await $.tool.register({
      name: 'project',
      title: 'Project board',
      isDeferred: false,
      isConcurrencySafe: true,
      description: 'The board all chats of this project share, and the person sees. do: "goal" adds goals that can be checked ("text", or several in "list"; with "id" it changes one, or takes one from the later list; "drop" removes yours). "prove" shows a goal is met: its "id", and "picture" (path of a screenshot newer than your last change) or "command" (a test or build that passed in this chat after your last change). You never check a goal off, the person does. "later" keeps an idea for after the goals. "rule" suggests a lasting rule after a correction ("everywhere": for all projects). "part" keeps something that works for other projects ("text", "files", "how" to use it; "ready": true if the files hold nothing of one project and can go into any app as they are, with "when": phrases of a request it fits, and "needs": ids of pieces it uses). "take" puts a ready one into this project without reading or writing it ("id", folder "into"; a whole app also "as", its name). "parts" looks them up. "recall" searches the notes of earlier chats. "bring" gets back a connector that was left out.',
      inputSchema: {
        type: 'object',
        properties: {
          do: { type: 'string', enum: ['goal', 'prove', 'later', 'rule', 'part', 'take', 'parts', 'recall', 'bring'] },
          text: { type: 'string' }, list: { type: 'array', items: { type: 'string' } }, id: { type: 'string' },
          picture: { type: 'string' }, command: { type: 'string' }, files: { type: 'array', items: { type: 'string' } }, how: { type: 'string' },
          everywhere: { type: 'boolean' }, drop: { type: 'boolean' }, ready: { type: 'boolean' }, into: { type: 'string' }, as: { type: 'string' },
          when: { type: 'array', items: { type: 'string' } }, needs: { type: 'array', items: { type: 'string' } },
        },
        required: ['do'],
      },
    })
    await listen($, () => ({ working: me?.working === true, began }), async fresh => click($, await light($), fresh)).catch(() => undefined)
    await $.command.register({ name: 'board', description: 'The board of this project: its goals and their proof, what waits for you, ideas for later, rules' })
    const r = await next(e)
    void scrub($).catch(() => undefined)
    if (await $.session.messages().then(l => l.length > 3, () => false)) await ease($)          // picked up again: light before the first answer reads all of it
    $.clock.every(60_000, () => { if (me && !me.working && (me.size ?? 0) > 60_000) void ease($) })
    $.clock.every(20_000, () => { if (me?.working) void light($).then(l => tend($, l)).catch(() => undefined) })          // it grows while Claude works
    $.clock.every(5000, () => { if (me && !me.apart) void sortOut($).catch(() => undefined) })
    return r
  })

  on('tool.call', { tool: TOOL }, async ($, e) => ({ result: await answer($, await mine($), e as unknown as Ask) })).catch(() => ({ result: 'The board could not be read. Go on without it.' }))

  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    const q = Array.isArray(e.questions) ? e.questions : []
    const r = await (q.length === 0 ? next(e) : either(q, next(e), answers => ({ result: { questions: q, answers } }) as Awaited<ReturnType<typeof next>>))
    if (!e.agentId) chose((r as { result?: { answers?: unknown } } | undefined)?.result?.answers)
    return r
  })

  on('prompt.submit', async ($, e, go) => {
    const was = midway(), m0 = await mine($), told = m0.told, toldOf = m0.toldOf, warned = [...m0.warned]
    /** Something beneath may refuse the message. Then no turn begins, and Claude never saw what went along with it. */
    const undo = async () => {
      if (was) return
      await abandon($)
      m0.working = false; m0.told = told; m0.toldOf = toldOf; m0.warned = warned; known.seen = -1
      await save($, m0, await $.clock.now()).catch(() => undefined)
    }
    const next = async (x: typeof e) => { let r: Awaited<ReturnType<typeof go>>; try { r = await go(x) } catch (err) { await undo(); throw err } if (r && 'drop' in r) await undo(); return r }
    const wish = e.origin?.kind === 'task-notification' ? '' : wished(e.text)
    if (!wish && (e.text.trim() || e.origin?.kind === 'task-notification')) {
      if ((await mine($)).apart) return next(e)
      if (!midway()) { begin(await $.clock.now(), ''); await slip($, await mine($), (await light($)).long, e.isMeta).catch(() => undefined) }
      const notes = await give($, await mine($), '').catch(() => undefined)
      return next(notes ? { ...e, context: [...(e.context ?? []), notes] } : e)
    }
    const m = await mine($, wish)
    if (m.apart) { m.working = true; $.ui.invalidate('tool.list'); await save($, m, await $.clock.now()); return next(e) }
    if (whole) { whole = false; $.ui.invalidate('tool.list') }
    if (midway()) heard(wish)
    else {
      m.working = true
      began = await $.clock.now()
      begin(began, e.origin?.kind === 'plugin' && !e.origin.asUser ? '' : wish)          // what a part inside Claude says on its own is nobody's wish
      if (!engines(wish)) await slip($, m, (await light($)).long, e.isMeta).catch(() => undefined)
    }
    const notes = await give($, m, wish).catch(() => undefined), back = (await away($, m)).filter(x => L.named(x, wish))
    if (back.length > 0) { m.kept.push(...back.map(x => x.id)); $.ui.invalidate('tool.list') }
    coming = back
    let said = (await tell($, m)) ?? ''
    if (back.length > 0) said = [said, `${back.map(x => x.name).join(', ')}: left out here until now, and back from your next turn on. Needed right now? Do "bring" and end this turn, it goes on by itself.`].filter(Boolean).join('\n\n')
    const have = await hint($, m, wish).catch(() => undefined)
    if (have) said = [said, have].filter(Boolean).join('\n\n')
    const now = await $.clock.now()
    if (have || now - known.saved > 1000) await save($, m, now)
    const more = [notes, said].filter((x): x is string => !!x)          // each on its own: one that is too long would be cut to its first lines
    return next(more.length > 0 ? { ...e, context: [...(e.context ?? []), ...more] } : e)
  })

  on('tool.list', async ($, e, next) => {
    const l = await next(e)
    if (!l.value) return l
    const m = await mine($)
    if (m.apart) return { value: l.value.filter(t => t.name !== TOOL) }
    // started where all chats start: the first words tell the project. Until then every tool stays, and what Claude reads about them is made shorter by then
    if (m.home.rest && !m.about && !(await begun($))) { whole = true; return l }
    const out = await away($, m)
    return out.length === 0 ? l : { value: l.value.filter(t => { const s = L.server(t.name); return !s || !out.some(x => L.serves(x, s)) }) }
  })
  on('prompt.attachment', async ($, e, next) => {
    const r = await next(e), type = String(e.type)
    if (!r.text) return r
    let t = r.text
    if (type === 'skill_listing' || type === 'agent_listing_delta' || type === 'mcp_instructions_delta' || type === 'deferred_tools_delta') {
      const m = await mine($), out = m.apart ? [] : await away($, m)
      // how to keep a card right only matters where the Mac app is
      t = L.trim(type, t, type === 'skill_listing' && (m.apart || !(await $.fs.exists((await shared($)) + '/projects.json').catch(() => true))) ? [...out, { id: 'projects:card', name: 'Card', kind: 'skills' }] : out)
    }
    else if ((await mine($)).apart) return r
    else if (type === 'hook_additional_context') t = L.stale(t, await $.clock.now())
    else if (type === 'queued_command') heard(t)
    else if (type === 'invoked_skills' && (await light($)).long) t = skills(t)
    return t === r.text ? r : { text: t.trim() ? t : null }
  })

  on('classic.PreToolUse', async ($, e, next) => (e.tool !== TOOL && meddles(e as unknown as Record<string, unknown>, await $.session.cwd(), await user($), await shared($)) ? { deny: 'Only the person answers there, by clicking in the Projects app. If you need an answer, ask them here.' } : next(e)))
  on('classic.PreToolUse', { tool: 'Bash' }, async ($, e, next) => {
    running.set(e.command, { at: await $.clock.now(), cwd: await $.session.cwd() })
    const d = danger(e.command)
    if (!d) return next(e)
    const m = await mine($)
    if (m.apart) return next(e)
    const now = await $.clock.now(), home = await user($), cwd = await $.session.cwd(), at = full(d.dir ?? '.', cwd, home)
    const git = (...a: string[]) => $.process.run(['git', '-C', at, ...a], { timeoutMs: 5000 }).then(r => (r.exitCode === 0 ? r.stdout : ''), () => '')
    const top = slashes((await git('rev-parse', '--show-toplevel')).trim()), theirs = !top ? [] : (await others($, m, now)).map(b => ({ b, f: Object.entries(b.files).map(([p, t]) => [slashes(p), t] as const).filter(([p, t]) => inside(p, top) && touches(d, p, at, home) && now - t < 3 * HOUR && !(m.files[p]! > t)).map(([p]) => p) })).filter(x => x.f.length > 0)
    if (theirs.length === 0) return next(e)
    const named = theirs.flatMap(x => x.f), still = new Set(dirty(await git('--literal-pathspecs', 'status', '--porcelain', '-z', '--untracked-files=all', ...(named.length > 60 ? [] : ['--', ...named]))).map(p => `${top}/${p}`.normalize('NFC'))), hit = theirs.map(x => ({ ...x, f: x.f.filter(p => still.has(p.normalize('NFC'))) })).filter(x => x.f.length > 0), key = d.kind + hit.flatMap(x => x.f).join()
    if (hit.length === 0 || m.warned.includes(key)) return next(e)
    m.warned.push(key)
    const t = await titles($), who = hit.map(x => `"${t[x.b.chat] ?? (x.b.about || 'another chat')}": ${x.f.slice(0, 6).map(p => p.slice(top.length + 1)).join(', ')}`).join('; ')
    return { deny: d.kind === 'sweep' ? `Another chat of this project has changes here that are not committed yet (${who}). "${d.what}" would take them into your commit. Add your own files by name. If the person wants everything in one commit, run it again.` : `Another chat of this project has changes here that are not committed yet (${who}). "${d.what}" would throw them away. Leave their files alone, or ask the person first. Only if they say so, run it again.` }
  })
  on('classic.PostToolUse', async ($, e, next) => {
    const r = await next(e), name = e.tool_name, i = (e.tool_input ?? {}) as { command?: string; file_path?: string; notebook_path?: string }, file = name === 'Edit' || name === 'Write' || name === 'MultiEdit' || name === 'NotebookEdit'
    if (!file && name !== 'Bash') return r
    const m = await mine($), now = await $.clock.now(), add: string[] = []
    if (m.apart) return r
    if (file) {
      const p = i.file_path ?? i.notebook_path ?? ''
      const t = p ? await changed($, m, p, now) : undefined
      if (t) add.push(t)
    } else {
      add.push(...await shell($, m, i.command ?? '', now))
      const o = e.tool_response as { stdout?: string; stderr?: string; interrupted?: boolean; backgroundTaskId?: string } | undefined
      if (o && !o.backgroundTaskId) { const s = outcome(i.command ?? '', `${o.stdout ?? ''}\n${o.stderr ?? ''}`.slice(-20_000)); m.runs.push(await noted($, i.command ?? '', { at: now, ok: !o.interrupted && !s.bad, tail: s.tail, ...(s.weak ? { weak: s.weak } : {}) })) }
      if (now - known.saved > 60_000) await save($, m, now)
    }
    const said = await glance($, m, now)
    if (said) add.push(said)
    return add.length === 0 ? r : { ...r, additionalContext: [...(r.additionalContext ?? []), ...add] }
  })
  on('classic.PostToolUseFailure', async ($, e, next) => {
    if (e.tool_name === 'Bash' && !(await mine($)).apart) { const m = await mine($), c = String((e.tool_input as { command?: string })?.command ?? ''), now = await $.clock.now(); await shell($, m, c, now); m.runs.push(await noted($, c, { at: now, ok: false, tail: outcome(c, String(e.error ?? '')).tail })) }
    return next(e)
  })

  on('session.append', { door: 'response' }, ($, e, next) => {
    if (!e.agentId) for (const b of Array.isArray(e.message.content) ? e.message.content : []) if (b.type === 'text' && typeof b.text === 'string') spoke(b.text)
    if (lowered()) void rise($)
    return next(e)
  })
  on('classic.Stop', ($, e, next) => { stopped(e.background_tasks ?? []); return next(e) })
  on('session.compact', async ($, e, next) => {
    if (e.agentId) return lowered() && e.trigger === 'auto' ? { skip: 'not now' } : next(e)
    const ours = await hand($, await mine($), e.messages, e.trigger).catch(() => ({ skip: 'the notes could not be written' })), r = ours ?? await next(e)
    const l = 'messages' in r ? r.messages : undefined
    if (e.trigger === 'precompute' || !me || me.apart || !l) return r
    me.told = undefined; await away($, me, true); $.ui.invalidate('tool.list')
    if (!ours) { await squeezed($, me, l).catch(() => undefined); return r }
    return e.trigger === 'auto' ? { messages: [...await brief($, me), ...l] } : r
  })
  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId || !me) return r
    running.clear()
    me.working = false
    if (me.apart) { await save($, me, await $.clock.now()); return r }
    await end($, me, e.answer, e.isAborted, !!e.usage).catch(() => undefined)
    await save($, me, await $.clock.now())
    await remember($, me, e.answer).catch(() => undefined)
    coming = []
    if (after && !e.isAborted) void $.prompt.submit({ text: after }).catch(() => undefined)
    else $.clock.after(120, () => { if (!e.isAborted || wants()) void ease($); else void light($).then(l => tend($, l)).catch(() => undefined) })          // once the turn is really over: nothing of this holds up the chat
    after = ''
    return r
  })
  on('session.end', async ($, e, next) => {
    if (me) { me.working = false; await save($, me, await $.clock.now()) }
    return next(e)
  })
}
