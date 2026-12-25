// Commands that would take in, or throw away, what another chat has changed in the same folder.

import { inside } from './files'
import { full } from './shell'

/** paths: it reaches only what lies there, as the command names it. Without them it reaches everything. */
export type Danger = { kind: 'sweep' | 'wipe'; dir?: string; what: string; paths?: string[] }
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
/** A word as the shell takes it, without its quotes. */
const bare = (w: string) => w.replace(/"([^"]*)"|'([^']*)'|\\(.)/g, (_, a?: string, b?: string, c?: string) => a ?? b ?? c ?? '')
/** The folder one lands in, from another one. */
const step = (from: string | undefined, to: string) => (!from || /^([~/]|[A-Za-z]:[\\/])/.test(to) ? to : `${from}/${to}`)
/** What isn't a switch. takes: switches with a word of their own after them. */
function names(a: string[], ...takes: string[]): string[] {
  const o: string[] = [], cut = a.indexOf('--')
  for (let i = 0; i < (cut < 0 ? a.length : cut); i++) if (takes.includes(a[i]!)) i++; else if (!a[i]!.startsWith('-')) o.push(a[i]!)
  return cut < 0 ? o : [...o, ...a.slice(cut + 1)]
}
export function danger(command: string): Danger | undefined {
  if (!/\bgit\b/.test(command) || command.length > 20_000) return undefined
  let dir: string | undefined, some: Danger | undefined
  for (const part of split(command.replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?\n\s*\2\b/g, ''))) {
    const w = part.replace(/^[({\s]+/, '').match(/(?:"[^"]*"|'[^']*'|\\.|[^\s"'\\])+/g) ?? []
    while (w[0] && /^\w+=/.test(w[0])) w.shift()
    if (w[0] === 'cd' && w[1]) { dir = step(dir, bare(w[1])); continue }
    if (w[0] !== 'git') continue
    let i = 1, at = dir
    while (w[i]?.startsWith('-')) { if (w[i] === '-C') at = step(at, bare(w[i + 1] ?? '')); i += w[i] === '-C' || w[i] === '-c' ? 2 : 1 }
    const sub = w[i], a = w.slice(i + 1).map(bare), what = `git ${[sub, ...a].join(' ')}`.slice(0, 80), has = (...l: string[]) => a.some(x => l.includes(x)), flag = (l: string) => a.some(x => /^-[a-zA-Z]+$/.test(x) && x.includes(l))
    const all = (kind: Danger['kind']): Danger => ({ kind, dir: at, what })
    // one that reaches only some files is held against what the others changed. One further on in the line that reaches everything matters more
    const only = (kind: Danger['kind'], paths: string[]) => { if (paths.length === 0) return; if (some && some.kind === kind && some.dir === at) some.paths!.push(...paths); else if (!some || kind === 'wipe' && some.kind === 'sweep') some = { ...all(kind), paths } }
    if (sub === 'add') { if (has('.', '--all', ':/', '*', '--update') || flag('A') || flag('u')) return all('sweep'); if (!has('--dry-run') && !flag('n')) only('sweep', names(a, '--chmod')) }
    if (sub === 'commit' && (has('--all') || a.some(x => /^-[a-z]*a[a-z]*$/.test(x) && !x.startsWith('--')))) return all('sweep')
    if (sub === 'reset' && has('--hard', '--merge', '--keep')) return all('wipe')
    if (sub === 'clean' && (flag('f') || has('--force'))) return all('wipe')
    if (sub === 'checkout') { if (has('.', '--force', ':/') || flag('f')) return all('wipe'); if (!has('--orphan', '--detach') && !flag('b') && !flag('B')) only('wipe', names(a)) }
    if (sub === 'switch' && (has('--force', '--discard-changes') || flag('f'))) return all('wipe')
    if (sub === 'restore' && !((has('--staged') || flag('S')) && !has('--worktree') && !flag('W'))) { if (has('.', ':/')) return all('wipe'); only('wipe', names(a, '-s', '--source')) }
    if (sub === 'rm' && (has('--force') || flag('f')) && !has('--cached')) only('wipe', names(a))
    if (sub === 'stash' && !has('list', 'show', 'pop', 'apply', 'drop', 'branch', 'create', 'store')) return all('wipe')
  }
  return some
}
/** Whether a command reaches this file. A file added by its own name is meant, so there only a folder counts. at: the folder the command runs in. */
export function touches(d: Danger, file: string, at: string, home: string): boolean {
  return !d.paths || d.paths.some(p => {
    const star = p.search(/[*?]/), f = full(star < 0 ? p : p.slice(0, star).replace(/[^/]*$/, '') || '.', at, home)
    return inside(file, f) && (d.kind === 'wipe' || file !== f)
  })
}
/** The files in what `git status --porcelain -z` says, written as they are. One that was renamed has its old name after it. */
export function dirty(status: string): string[] {
  const l = status.split('\0'), o: string[] = []
  for (let i = 0; i < l.length; i++) { const s = l[i]!; if (s.length < 4) continue; o.push(s.slice(3)); if (/^(R|C|.R|.C)/.test(s) && l[i + 1]) o.push(l[++i]!) }
  return o
}
