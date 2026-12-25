// Files a chat writes through the shell. Most are written that way when nobody is asked first.

import { slashes } from './files'

const passing = /\.(png|jpe?g|gif|webp|heic|pdf|mp4|mov|webm|wav|mp3|m4a|log|out|tmp|zip|gz|dmg|o|a|dylib|pyc|app|xcresult)$/i
const away = /^(\/private)?\/(tmp|var|dev|usr|opt|System|Applications)\//
const made = /(^|\/)(node_modules|\.git|DerivedData|build|dist)\//

/** A path written out in full, from the folder it is meant from. On Windows with C:/ in front, as git writes it. */
export function full(p: string, dir: string, home: string): string {
  const x = slashes(p), s = x === '~' ? home : x.startsWith('~/') ? home + x.slice(1) : /^(\/|[A-Z]:\/)/.test(x) ? x : `${dir}/${x}`, o: string[] = []
  const w = slashes(s), unix = /^[A-Z]:\//.test(slashes(dir)) ? /^\/([A-Za-z])(\/.*|)$/.exec(w) : null, y = unix ? `${unix[1]!.toUpperCase()}:${unix[2] || '/'}` : w          // Git Bash says /c/a for C:/a
  for (const t of y.split('/')) if (t === '..') o.pop(); else if (t !== '.' && t !== '') o.push(t)
  return (/^[A-Z]:\//.test(y) ? '' : '/') + o.join('/')
}
/** The files a command names, as full paths, the ones it may have written. Not pictures and logs, nothing in throwaway places, and nothing a build made. */
export function written(command: string, cwd: string, home: string): string[] {
  const from = (p: string, dir: string) => full(p, dir, home)
  const dirs = [slashes(cwd)]
  for (const m of command.matchAll(/(?:^|[\s;&|(])cd\s+("[^"\n]+"|'[^'\n]+'|[^\s;&|)'"]+)/g)) { const d = m[1]!.replace(/^["']|["']$/g, ''); if (!/[$*`]/.test(d) && d !== '-') dirs.push(from(d, dirs[dirs.length - 1]!)) }
  const names = new Set<string>()
  for (const m of command.matchAll(/["']([^"'\n$*`]{1,200}\.[A-Za-z][A-Za-z0-9]{0,9})["']|(?<![\w$}./~@+-])((?:~\/|\.{0,2}\/)?[\w@+-][\w.@+-]*(?:\/[\w.@+-]+)*\.[A-Za-z][A-Za-z0-9]{0,9})(?![\w/-])/g)) {
    names.add((m[1] ?? m[2]!).trim())
    if (names.size >= 60) break
  }
  const out = new Set<string>()
  for (const n of names) {
    if (/:\/\//.test(n) || passing.test(n)) continue
    for (const d of /^([~/]|[A-Za-z]:[\\/])/.test(n) ? [slashes(cwd)] : [...new Set(dirs)].slice(-3)) { const p = from(n, d), base = dirs.filter(x => p.startsWith(x + '/')).sort((a, b) => b.length - a.length)[0]; if (!away.test(p) && !made.test(p.slice((base ?? '').length + 1))) out.add(p); if (out.size >= 48) return [...out] }
  }
  return [...out]
}
