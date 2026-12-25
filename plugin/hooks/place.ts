// Which project a person's first words are about. The Mac app goes by the same rule (Reader.swift, told), so the two agree.

export type Card = { id: string; name: string; folder: string; match?: string; sides?: { folder?: string }[] }

const count = (pattern: string | undefined, text: string): number => { if (pattern) for (const how of ['giu', 'gi']) { try { return [...text.matchAll(new RegExp(pattern, how))].length } catch {} } return 0 }
const plain = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
/** The person's own folder written out, no slash at the end. */
export const full = (p: string, home: string) => (p === '~' ? home : p.startsWith('~/') ? home + p.slice(1) : p).replace(/(.)\/+$/, '$1')
export const places = (c: Card, home: string): string[] => [c.folder, ...(Array.isArray(c.sides) ? c.sides : []).map(s => s?.folder)].filter((f): f is string => typeof f === 'string' && f !== '').map(f => full(f, home))

/** The project whose folder the words name, else the one they name far more than any other. What a project is called counts three times as much as a word that only goes with it, and one such word alone says nothing. A card without a match is called something any chat could be about, so its name isn't looked for. start: the folder most chats start from. It says nothing by itself, a file in it no more than two words, and for the project that lies there one word is enough. */
export function meant<C extends Card>(cards: C[], words: string, home: string, start: string): C | undefined {
  const own = cards.filter(c => c.id !== 'everything-else'), said = words.slice(0, 6000)
  const l = own.flatMap(c => places(c, home).map(f => ({ c, f }))).filter(x => x.f.length > home.length + 1).sort((a, b) => b.f.length - a.f.length)
  let t = said.replace(/~\//g, home + '/')
  const at = new Set<C>(), near = new Set<C>()
  for (const { c, f } of l) t = t.replace(new RegExp(`${plain(f)}(?![\\p{L}\\p{N}_-])${f === start ? '(?=\\/[\\p{L}\\p{N}_])' : ''}`, 'gu'), () => { (f === start ? near : at).add(c); return ' ' })
  if (at.size === 1) return [...at][0]
  const bare = said.replace(/[~/][\w.\-/]*\/[\w.\-/]*/g, ' ')
  const n = own.map(c => { const o = c.match ? count(`(?<![\\w-])${plain(c.name)}(?![\\w-])`, bare) : 0; return { c, n: Math.max(count(c.match, bare), o) + 2 * o + (near.has(c) ? 2 : 0) } }).map(x => (x.n > 0 && x.c.folder && full(x.c.folder, home) === start ? { ...x, n: x.n + 1 } : x)).filter(x => x.n > 0).sort((a, b) => b.n - a.n)
  return n[0] && n[0].n >= 2 && (!n[1] || n[0].n >= 2 * n[1].n) ? n[0].c : undefined
}
