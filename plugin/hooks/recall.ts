// Finds the notes that fit some words. One line is one note: "2026-12-24 · what is known". The same way the Mac app picks them.

export type Note = { text: string; day: string; kind: string; project: string }
const stops = new Set('the and for are was were its this that with from not his him you your they them their but then all any one two only when what which has have had will would can could should into out down over under after before new now same more most than also just how why where who does did about there here still been being each other some such very via per yes user claude chat session done said says wants want like'.split(' '))
export const stem = (w: string) => {
  if (w.length > 4) for (const e of ['ing', 'ies', 'ed', 'es', 's']) if (w.endsWith(e) && w.length - e.length > 2) return w.slice(0, -e.length)
  return w
}
export function words(s: string): Set<string> {
  const o = new Set<string>()
  for (const r of s.toLowerCase().split(/[^a-z0-9_./-]+/)) {
    const w = r.replace(/^[./_-]+|[./_-]+$/g, '')
    if (w.length < 3 || stops.has(w)) continue
    o.add(stem(w))
    if (/[/.]/.test(w)) { const l = w.split(/[/.]/).slice(0, w.includes('.') ? -1 : undefined).pop(); if (l && l.length > 3) o.add(stem(l)) }
  }
  return o
}
export function notes(text: string, kind: string, project: string): Note[] {
  return text.split('\n').flatMap(l => { const m = /^(\d{4}-\d\d-\d\d) · (.+)$/.exec(l); return m ? [{ day: m[1]!, text: m[2]!, kind, project }] : [] })
}
export function pick(all: Note[], ask: string, most: number, today: number): Note[] {
  const q = words(ask), w = all.map(n => words(n.text)), n = new Map<string, number>()
  if (q.size === 0) return []
  for (const s of w) for (const x of s) if (q.has(x)) n.set(x, (n.get(x) ?? 0) + 1)
  let l: [number, number, boolean][] = []
  all.forEach((a, i) => {
    let v = 0, hits = 0
    for (const x of q) if (w[i]!.has(x)) { v += Math.log(1 + all.length / n.get(x)!); hits += 1 }
    if (hits === 0) return
    const days = (today - Date.parse(a.day)) / 86_400_000
    l.push([i, (v / (1 + 0.12 * Math.log(1 + w[i]!.size))) * (0.85 + 0.3 * 0.5 ** (days / 45)) * (a.kind === 'files' ? 0.8 : 1), v > 3 || hits >= Math.min(2, q.size)])
  })
  // one common word is not enough, unless there is nothing better
  if (l.some(x => x[2])) l = l.filter(x => x[2])
  l.sort((a, b) => b[1] - a[1] || b[0] - a[0])
  const top = l[0]?.[1] ?? 0
  return l.slice(0, most).filter(x => x[1] > top * 0.4).map(x => all[x[0]]!).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0))
}

// Without the Mac app nobody reads the old chats, so each one leaves its own notes: what it did, in the words it closed with. They cost nothing.

const secret = /(sk-[A-Za-z0-9_-]{12,}|eyJ[A-Za-z0-9_.-]{20,}|AKIA[A-Z0-9]{12,}|gh[pousr]_[A-Za-z0-9]{16,}|xox[abp]-[A-Za-z0-9-]{10,}|sb[ps]_[A-Za-z0-9_-]{16,}|-----BEGIN[^-]+-----)|((?:pass(?:word|code)|secret|token|api[ _-]?key|pin)\s*(?:is|=|:)\s*[`"'“]?)[^\s`"'”,;]{5,}/gi
/** Without anything that looks like a key or a password. */
export const veil = (s: string) => s.replace(secret, (_, _key, lead?: string) => `${lead ?? ''}(left out)`)
/** The same as one line without marks. */
export const plain = (s: string) => veil(s.replace(/\*\*/g, '').replace(/\s+/g, ' ').replace(/^[ \t·•#-]+|[ \t·•#-]+$/g, ''))
const cut = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + ' …')
/** What is under "Done" and "Left" in a closing reply, or its first sentence. */
export function closing(reply: string): string[] {
  const done: string[] = [], left: string[] = []
  let part = 0, code = false
  for (const l of reply.split('\n')) {
    const s = l.trim(), h = s.replace(/^[*#: ]+|[*#: ]+$/g, '').toLowerCase()
    if (s.startsWith('```')) { code = !code; continue }
    if (code) continue
    if (['done', "what's done", 'what changed', 'changed'].includes(h)) { part = 1; continue }
    if (['left', 'next', 'still open', 'blocked', 'open'].includes(h)) { part = 2; continue }
    const m = /^(?:[-*•]|\d+[.)])\s+(.*)$/.exec(s), x = m ? plain(m[1]!) : ''
    if (x.length > 18) { if (part === 1) done.push(cut(x, 400)); else if (part === 2) left.push('Still open then: ' + cut(x, 300)) }
  }
  if (part === 0) { const p = reply.replace(/```[\s\S]*?(```|$)/g, '').split(/\n\n+/).map(plain).find(t => t.length > 40 && !t.endsWith('?') && !t.startsWith('|')); if (p) done.push(cut(p, 260)) }
  return [...done.slice(0, 8), ...left.slice(0, 3)]
}
/** The file with the new notes on top, each only once, never longer than 600. */
export function keep(old: string | undefined, day: string, l: string[]): string {
  const had = (old ?? '').split('\n').filter(Boolean), texts = new Set(l)
  return [...l.map(t => `${day} · ${t}`), ...had.filter(h => !texts.has(h.slice(13)))].slice(0, 600).join('\n') + '\n'
}
