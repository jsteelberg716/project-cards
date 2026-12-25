// Files a chat writes through the shell. Most are written that way when nobody is asked first.

const passing = /\.(png|jpe?g|gif|webp|heic|pdf|mp4|mov|webm|wav|mp3|m4a|log|out|tmp|zip|gz|dmg|o|a|dylib|pyc|app|xcresult)$/i
const away = /^(\/private)?\/(tmp|var|dev|usr|opt|System|Applications)\//
const made = /(^|\/)(node_modules|\.git|DerivedData|build|dist)\//

/** The files a command names, as full paths, the ones it may have written. Not pictures and logs, nothing in throwaway places, and nothing a build made. */
export function written(command: string, cwd: string, home: string): string[] {
  const tidy = (p: string) => { const o: string[] = []; for (const s of p.split('/')) if (s === '..') o.pop(); else if (s !== '.' && s !== '') o.push(s); return '/' + o.join('/') }
  const from = (p: string, dir: string) => tidy(p === '~' ? home : p.startsWith('~/') ? home + p.slice(1) : p.startsWith('/') ? p : `${dir}/${p}`)
  const dirs = [cwd]
  for (const m of command.matchAll(/(?:^|[\s;&|(])cd\s+("[^"\n]+"|'[^'\n]+'|[^\s;&|)'"]+)/g)) { const d = m[1]!.replace(/^["']|["']$/g, ''); if (!/[$*`]/.test(d) && d !== '-') dirs.push(from(d, dirs[dirs.length - 1]!)) }
  const names = new Set<string>()
  for (const m of command.matchAll(/["']([^"'\n$*`]{1,200}\.[A-Za-z][A-Za-z0-9]{0,9})["']|(?<![\w$}./~@+-])((?:~\/|\.{0,2}\/)?[\w@+-][\w.@+-]*(?:\/[\w.@+-]+)*\.[A-Za-z][A-Za-z0-9]{0,9})(?![\w/-])/g)) {
    names.add((m[1] ?? m[2]!).trim())
    if (names.size >= 60) break
  }
  const out = new Set<string>()
  for (const n of names) {
    if (/:\/\//.test(n) || passing.test(n)) continue
    for (const d of /^[~/]/.test(n) ? [cwd] : [...new Set(dirs)].slice(-3)) { const p = from(n, d), base = dirs.filter(x => p.startsWith(x + '/')).sort((a, b) => b.length - a.length)[0]; if (!away.test(p) && !made.test(p.slice((base ?? '').length + 1))) out.add(p); if (out.size >= 48) return [...out] }
  }
  return [...out]
}
