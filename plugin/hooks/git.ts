// Commands that would take in, or throw away, what another chat has changed in the same folder.

export type Danger = { kind: 'sweep' | 'wipe'; dir?: string; what: string }
function split(c: string): string[] {
  const o: string[] = []
  let s = '', q = ''
  for (let i = 0; i < c.length; i++) {
    const x = c[i]!
    if (q) { if (x === q) q = ''; s += x }
    else if (x === '"' || x === "'") { q = x; s += x }
    else if (x === '\\') { s += x + (c[++i] ?? '') }
    else if (';\n|&()'.includes(x)) { if (s.trim()) o.push(s.trim()); s = '' }
    else s += x
  }
  if (s.trim()) o.push(s.trim())
  return o
}
const bare = (w: string) => w.replace(/^["']|["']$/g, '')
export function danger(command: string): Danger | undefined {
  if (!/\bgit\b/.test(command) || command.length > 20_000) return undefined
  let dir: string | undefined
  for (const part of split(command.replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?\n\s*\2\b/g, ''))) {
    const w = part.replace(/^[({\s]+/, '').match(/"[^"]*"|'[^']*'|[^\s"']+/g) ?? []
    while (w[0] && /^\w+=/.test(w[0])) w.shift()
    if (w[0] === 'cd' && w[1]) { dir = bare(w[1]); continue }
    if (w[0] !== 'git') continue
    let i = 1, at = dir
    while (w[i]?.startsWith('-')) { if (w[i] === '-C') at = bare(w[i + 1] ?? ''); i += w[i] === '-C' || w[i] === '-c' ? 2 : 1 }
    const sub = w[i], a = w.slice(i + 1).map(bare), what = `git ${[sub, ...a].join(' ')}`.slice(0, 80), has = (...l: string[]) => a.some(x => l.includes(x)), flag = (l: string) => a.some(x => /^-[a-zA-Z]+$/.test(x) && x.includes(l))
    if (sub === 'add' && (has('.', '--all', ':/', '*', '--update') || flag('A') || flag('u'))) return { kind: 'sweep', dir: at, what }
    if (sub === 'commit' && (has('--all') || a.some(x => /^-[a-z]*a[a-z]*$/.test(x) && !x.startsWith('--')))) return { kind: 'sweep', dir: at, what }
    if (sub === 'reset' && has('--hard', '--merge', '--keep')) return { kind: 'wipe', dir: at, what }
    if (sub === 'clean' && (flag('f') || has('--force'))) return { kind: 'wipe', dir: at, what }
    if (sub === 'checkout' && (has('.', '-f', '--force', ':/'))) return { kind: 'wipe', dir: at, what }
    if (sub === 'restore' && has('.', ':/') && !(has('--staged', '-S') && !has('--worktree', '-W'))) return { kind: 'wipe', dir: at, what }
    if (sub === 'stash' && !has('list', 'show', 'pop', 'apply', 'drop', 'branch', 'create', 'store')) return { kind: 'wipe', dir: at, what }
  }
  return undefined
}
