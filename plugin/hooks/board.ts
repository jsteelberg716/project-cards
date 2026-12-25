// What a project's chats share. Plain data in, plain data out: nothing here touches a file.

export type Proof = { kind: 'picture' | 'test' | 'link'; what: string; path?: string; at: number }
/** open: still to do. shown: Claude proved it, the person has not looked yet. done: the person checked it off. */
export type Goal = { id: string; text: string; state: 'open' | 'shown' | 'done'; made: number; by: 'you' | 'claude'; chat?: string; proof?: Proof; done?: number; back?: string; ship?: boolean }
export type Idea = { id: string; text: string; made: number; chat?: string }
export type Rule = { id: string; text: string; made: number; everywhere?: boolean; chat?: string }
export type Shipped = { at: number; name: string; goals: string[] }
/** asks: rules Claude suggests. They count once the person says yes. */
export type Board = { v: 1; goals: Goal[]; later: Idea[]; rules: Rule[]; asks: Rule[]; shipped: Shipped[] }
export type Part = { id: string; name: string; what: string; project: string; files: string[]; how?: string; made: number; chat?: string }
export type Busy = { chat: string; project: string; root: string; about: string; at: number; working: boolean; files: Record<string, number> }

export const blank = (): Board => ({ v: 1, goals: [], later: [], rules: [], asks: [], shipped: [] })
/** What is no list, or holds something else than it should, is left out: a file somebody broke must not stop a chat. */
export const list = <T>(x: unknown, ...keys: string[]): T[] => (Array.isArray(x) ? x.filter(o => o && typeof o === 'object' && keys.every(k => typeof (o as Record<string, unknown>)[k] === 'string')) : []) as T[]
export function parse(text: string | undefined): Board {
  try {
    const j = (JSON.parse(text ?? '') ?? {}) as Partial<Board>
    return { v: 1, goals: list<Goal>(j.goals, 'id', 'text', 'state'), later: list<Idea>(j.later, 'id', 'text'), rules: list<Rule>(j.rules, 'id', 'text'), asks: list<Rule>(j.asks, 'id', 'text'), shipped: list<Shipped>(j.shipped, 'name') }
  } catch {
    return blank()
  }
}

export const slug = (n: string) => n.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).join('-') || 'project'
export const short = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + ' …')
export const line = (s: string) => s.replace(/\s+/g, ' ').trim()
const words = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])
/** Whether two texts say the same. */
export function same(a: string, b: string): boolean {
  const x = words(a), y = words(b), n = Math.min(x.size, y.size)
  if (n === 0) return line(a).toLowerCase() === line(b).toLowerCase()
  let hits = 0
  for (const w of x) if (y.has(w)) hits += 1
  return hits / Math.max(x.size, y.size) > 0.8
}
export function name(taken: { id: string }[]): string {
  const had = new Set(taken.map(t => t.id))
  for (;;) {
    const id = Math.floor(Math.random() * 46655 + 1).toString(36).padStart(3, '0')
    if (!had.has(id)) return id
  }
}
/** The one that is meant: by its short name, else by its words. */
export function find<T extends { id: string; text: string }>(l: T[], key: string): T | undefined {
  const k = line(key).replace(/^[([]|[)\]]$/g, '').toLowerCase()
  return l.find(g => g.id === k) ?? l.find(g => g.text.toLowerCase() === k) ?? (k.length > 5 ? l.find(g => same(g.text, k)) ?? l.find(g => g.text.toLowerCase().includes(k)) : undefined)
}
export const ago = (ms: number) => (ms < 90_000 ? 'just now' : ms < 5_400_000 ? `${Math.round(ms / 60_000)} min ago` : ms < 129_600_000 ? `${Math.round(ms / 3_600_000)} h ago` : `${Math.round(ms / 86_400_000)} days ago`)
export const base = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() ?? p

export type Page = { name: string; project: string; board: Board; parts: Part[]; ready?: string[]; others: Busy[]; titles: Record<string, string>; out: string[]; notes: boolean; rest: boolean; now: number }
/** What a chat is told when it starts. Short on purpose: every chat carries it. */
export function page(x: Page): string {
  const { goals, later, rules } = x.board, o: string[] = [], left = goals.filter(g => g.state !== 'done'), done = goals.filter(g => g.state === 'done'), ship = left.length > 0 && left.every(g => g.ship)
  o.push(`The board of ${x.name}, shared by all chats of this project. The person sees the same one. You change it only with the tool mcp__projects__project.`)
  if (goals.length > 0) {
    o.push('', left.length === 0 ? `All ${goals.length} goals are checked off. Nothing more to build unless the person asks for it.` : ship ? `Everything is built. What is left is to put it out (${done.length} of ${goals.length} checked):` : `Goals (${done.length} of ${goals.length} checked). Done means these, nothing more:`)
    for (const g of left.slice(0, 12)) o.push(`- [ ] (${g.id}) ${short(line(g.text), 220)}${g.state === 'shown' ? ' · shown, waits for their check' : ''}${g.back ? ` · sent back: ${short(line(g.back), 160)}` : ''}`)
    for (const g of done.slice(-4)) o.push(`- [x] ${short(line(g.text), 90)}`)
    if (left.length > 0) o.push('Work towards these. When one is met, show it: do "prove" with a picture or a command that passed. Only the person checks it off.')
  } else if (!x.rest) o.push('', 'No goals yet. When the person starts something bigger than a question or a small fix, write 2 to 5 goals that can be checked (do "goal") and name them in one line. They can change them on the board.')
  o.push(`${later.length > 0 ? `Later list: ${later.length}, newest: ${later.slice(-3).map(i => short(line(i.text), 70)).join(' · ')}. ` : ''}An idea that no goal needs goes on the later list (do "later"), unless they want it now.`)
  if (rules.length > 0) o.push('', 'Rules the person set for this project:', ...rules.slice(-15).map(r => `- ${short(line(r.text), 240)}`))
  o.push('They often answer with one click, without opening this chat. So a question comes last, is short, names what it is about ("Should the video open with the problem?", not "Is that good?") and has each choice in bold, "(my pick)" after yours. If you only wait for them to finish something, ask nothing: "Tell me when you’re done with …".')
  o.push('When they correct you in a way that should hold from now on, suggest it once as a rule (do "rule"). They say yes or no on the board.')
  const can = new Set(x.ready ?? []), r = x.parts.filter(a => can.has(a.id)), p = x.parts.filter(a => a.project !== x.project && !can.has(a.id))
  if (r.length > 0) o.push('', `The pool: finished pieces, made from what the person liked in their apps. do "take" puts one in, without reading or writing its code: ${r.slice(-24).map(a => `${a.name} (${a.id})`).join(' · ')}`, 'When a request leaves open how something is done, use what is here without asking, in this project\'s own look, and say so in a few words. When they describe it differently, or want something new, build that instead: no app should feel like another.')
  if (p.length > 0) o.push('', `Parts that already work in other projects. Look (do "parts") before you build one of these again: ${p.slice(-24).map(a => a.name).join(' · ')}`)
  if (x.parts.length > 0) o.push('When they like something you built here and another app could use it, keep it (do "part").')
  const w = beside(x.others, x.titles, x.now)
  if (w.length > 0) o.push('', 'Also at work here. Keep their changes, and commit only your own files:', ...w.map(s => '- ' + s))
  const t: string[] = []
  if (x.notes) t.push('Earlier chats left notes here. Ask them (do "recall") before you dig through logs or old code, or ask the person again.')
  if (x.out.length > 0) t.push(`Left out to keep chats light: ${x.out.join(', ')}. If one is needed, do "bring".`)
  if (t.length > 0) o.push('', ...t)
  return o.join('\n')
}
/** One line for each other chat at work here. */
export function beside(others: Busy[], titles: Record<string, string>, now: number): string[] {
  return others.map(b => {
    const f = Object.entries(b.files).filter(([, t]) => now - t < 3_600_000).sort((a, c) => c[1] - a[1])
    if (f.length === 0 && !b.working) return ''
    const what = f.length === 0 ? 'at work, no files changed yet' : `changed ${f.slice(0, 5).map(([p, t], i) => base(p) + (i === 0 ? ` (${ago(now - t)})` : '')).join(', ')}${f.length > 5 ? ` and ${f.length - 5} more` : ''}`
    return `"${titles[b.chat] ?? (short(b.about, 60) || 'Another chat')}" ${what}`
  }).filter(Boolean).slice(0, 5)
}
/** What the person or another chat changed since this chat last heard of the board. all: the rules for every project, as they stand in their file. */
export function news(old: Board, now: Board, mine: Set<string>, all = ''): string[] {
  const o: string[] = [], u: string[] = [], had = new Map(old.goals.map(g => [g.id, g]))
  for (const g of now.goals) {
    const h = had.get(g.id), t = `"${short(line(g.text), 140)}"`
    if (!h) { if (!mine.has(g.id)) o.push(`new goal (${g.id}) ${t}`) }
    else if (h.state !== g.state && g.state === 'done') o.push(`the person checked off ${t}`)
    else if (g.back && g.back !== h.back) o.push(`the person sent back (${g.id}) ${t}: ${short(line(g.back), 300)}`)
    else if (h.state === 'done' && g.state === 'open') o.push(`(${g.id}) ${t} is open again`)
    else if (h.text !== g.text && !mine.has(g.id)) o.push(`(${g.id}) now reads ${t}`)
    else if (h.state === 'open' && g.state === 'shown' && !mine.has(g.id)) o.push(`another chat showed that ${t} is met`)
  }
  const is = new Set(now.goals.map(g => g.id))
  for (const g of old.goals) if (!is.has(g.id)) o.push(`goal taken off: "${short(line(g.text), 100)}"`)
  const r = new Map(old.rules.map(x => [x.id, x.text]))
  for (const x of now.rules) if (r.get(x.id) !== x.text) u.push(`${r.has(x.id) ? 'a rule now reads' : 'new rule'}: ${short(line(x.text), 240)}`)
  const a = new Set(now.asks.map(x => x.id)), k = new Set(now.rules.map(x => x.id)), every = new Set(all.split(/\r?\n/).filter(s => /^\s*[-*+] /.test(s)).map(s => line(s.replace(/^\s*[-*+] /, ''))))
  for (const x of old.rules) if (!k.has(x.id)) u.push(`the person took off the rule "${short(line(x.text), 240)}", it no longer counts`)
  for (const x of old.asks) if (!a.has(x.id) && !k.has(x.id)) u.push(every.has(line(x.text)) ? `new rule, for every project: ${short(line(x.text), 240)}` : `the person does not want the rule "${short(line(x.text), 100)}"`)
  return [...o.slice(0, 12), ...u.slice(0, 12)]          // each on its own: many goals must not hide a rule
}
