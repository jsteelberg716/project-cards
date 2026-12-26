// Which connectors, plugins and skills a project does without, so that its chats start lighter.

/** in: the projects that use it. always: the person wants it everywhere. */
export type Extra = { id: string; name: string; kind: 'connector' | 'server' | 'plugin' | 'skills' | 'app'; tokens?: number; in?: string[]; always?: boolean; words?: string[] }
/** What a reply takes: begins, the size of a new chat. each, for a token read again. rest, for everything a reply takes besides. Counted by the Mac app from the person's own week. */
export type Takes = { begins: number; each: number; rest: number }
/** long: whether long chats are compacted by themselves. */
export type Light = { v: 1; on: boolean; long: boolean; extras: Extra[]; takes?: Takes }
export function parse(text: string | undefined): Light {
  try {
    const j = (JSON.parse(text ?? '') ?? {}) as Partial<Light>
    const t = j.takes
    return { v: 1, on: j.on !== false, long: j.long !== false, ...(t && [t.begins, t.each, t.rest].every(n => typeof n === 'number' && n > 0 && n < 1e9) ? { takes: t } : {}), extras: (Array.isArray(j.extras) ? j.extras : []).filter(e => e && typeof e.id === 'string' && typeof e.name === 'string') }
  } catch {
    return { v: 1, on: false, long: true, extras: [] }
  }
}
/** What this project goes without. kept: what this one chat got back. */
export const aside = (l: Light, project: string, kept: Set<string>) => (l.on ? l.extras.filter(e => !e.always && !kept.has(e.id) && !(e.in ?? []).includes(project)) : [])
const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
/** Whether a server, by the name in its tools (mcp__<server>__…), is this one. */
export function serves(e: Extra, server: string): boolean {
  if (e.kind === 'plugin') return server.startsWith(`plugin_${e.id}_`) || server.startsWith(`plugin:${e.id}:`)
  return e.kind !== 'skills' && (server === e.id || flat(server) === flat(e.id))
}
export const server = (tool: string) => (tool.startsWith('mcp__') ? tool.slice(5, tool.indexOf('__', 5) < 0 ? undefined : tool.indexOf('__', 5)) : '')
/** Whether a skill or helper in the list Claude gets belongs to this one. */
export function owns(e: Extra, skill: string): boolean {
  const s = skill.toLowerCase(), i = e.id.toLowerCase()
  return e.kind === 'skills' ? s === i || s.startsWith(i + '-') || s.startsWith(i + ':') : s.startsWith(i + ':')
}
const known: Record<string, string> = {
  gmail: 'e-?mails?|mails?|inbox|gmail', googlecalendar: 'calendar|appointments?|meetings?', googledrive: 'drive|google docs?|google sheets?|spreadsheets?', alltrails: 'trails?|hikes?|hiking',
  slack: 'slack', linear: 'linear', notion: 'notion', figma: 'figma', vercel: 'vercel|deploy(ed|ing|ment|s)?', stripe: 'stripe', claudedocs: 'claude docs?|a doc', playwright: 'playwright|browser test', higgsfield: 'higgsfield|generate (a |an )?(video|image|picture|clip|3d)',
}
/** Whether the person's words ask for it. */
export function named(e: Extra, text: string): boolean {
  const w = [...(e.words ?? []), e.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), known[flat(e.name)] ?? ''].filter(Boolean)
  try { return new RegExp(`(^|[^\\p{L}\\p{N}/._-])(${w.join('|')})(?![\\p{L}\\p{N}/_-])`, 'iu').test(text) } catch { return text.toLowerCase().includes(e.name.toLowerCase()) }
}
/** The lists the engine writes for Claude, without the lines about what was left out. */
export function trim(type: string, text: string, out: Extra[]): string {
  if (out.length === 0) return text
  if (type === 'skill_listing' || type === 'agent_listing_delta') {
    const l = text.split('\n'), o: string[] = []
    let skip = false
    for (const s of l) {
      const m = /^- ([^\s:]+(?::[^\s:]+)?)(?::| \()/.exec(s)
      if (m) skip = out.some(e => owns(e, m[1]!))
      else if (s === '' || !/^\s/.test(s) && /^(The |Available |When |This |Use )/.test(s)) skip = false
      if (!skip) o.push(s)
    }
    return o.join('\n')
  }
  if (type === 'deferred_tools_delta') {          // the names of the tools, also of those that are gone: the board says what is left out
    const names = /^mcp__/, l = text.split(/\n{2,}/).map(b => { const s = b.split('\n'), k = s.filter(x => !names.test(x.trim()) || !out.some(e => serves(e, server(x.trim())))); return k.length === s.length ? b : k.length === 1 && /:\s*$/.test(k[0]!) ? '' : k.join('\n') })
    return l.filter(Boolean).join('\n\n')
  }
  if (type === 'mcp_instructions_delta') {
    const [head, ...parts] = text.split(/^(?=## )/m), keep = parts.filter(p => { const s = p.slice(3, p.indexOf('\n') < 0 ? undefined : p.indexOf('\n')).trim(); return !out.some(e => serves(e, s)) })
    return keep.length === parts.length ? text : keep.length === 0 ? '' : (head ?? '') + keep.join('')
  }
  return text
}
/** Start-up notes of the claude-mem plugin that stopped being written: old news in every new chat. They come back by themselves once it writes again. */
export function stale(text: string, now: number): string {
  const a = text.indexOf('# $CMEM')
  if (a < 0) return text
  const days = [...text.slice(a).matchAll(/^### (\w{3} \d{1,2}, \d{4})$/gm)].map(m => Date.parse(m[1]!)).filter(d => d > 0)
  if (days.length === 0 || now - Math.max(...days) < 10 * 86_400_000) return text
  const end = /^Access .*mem-search skill\.?[ \t]*$/m.exec(text.slice(a))
  return (text.slice(0, a) + (end ? text.slice(a + end.index + end[0].length) : '')).trim()
}
