// Whether a command that ran proves anything: does it check something, did it pass, and could its failing be seen at all.

type Part = { text: string; then: string }
/** The commands in a line, each with what joins it to the next one. Quotes, $(…) and texts put in with << stay whole. */
export function split(command: string): Part[] {
  const c = command.replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?\n\s*\2\b/g, ''), o: Part[] = []
  let s = '', q = '', deep = 0
  const put = (then: string) => { if (s.trim()) o.push({ text: s.trim(), then }); else if (o.length > 0 && then !== '\n') o[o.length - 1]!.then = then; s = '' }
  for (let i = 0; i < c.length; i++) {
    const x = c[i]!, y = c[i + 1] ?? ''
    if (x === '\\' && q !== "'") { if (y !== '\n') s += x + y; i++; continue }
    if (q) { if (x === q) q = ''; s += x; continue }
    if (x === '"' || x === "'" || x === '`') { q = x; s += x; continue }
    if (x === '$' && y === '(') { deep += 1; s += '$('; i++; continue }
    if (deep > 0) { if (x === '(') deep += 1; if (x === ')') deep -= 1; s += x; continue }
    if (x === '#' && (s === '' || /\s$/.test(s))) { while (i + 1 < c.length && c[i + 1] !== '\n') i++; continue }
    if (x === '(' || x === ')') continue
    if (x === '&' && (/[<>]$/.test(s) || y === '>')) { s += x; continue }
    if ((x === '&' || x === '|') && y === x) { put(x + x); i++; continue }
    if (x === '|') { put('|'); if (y === '&') i++; continue }
    if (x === '&' || x === ';' || x === '\n') { put(x); continue }
    s += x
  }
  put('')
  return o
}
const idle = /^(cd|echo|printf|true|:|ls|cat|head|tail|pwd|date|sleep|which|export|set|unset|source|\.|wait|exit|clear|mkdir|touch|git (status|log|diff|show))(\s|$)/
const filter = /^(grep|egrep|rg|sed|awk|sort|uniq|wc|tee|cut|tr|less|more|column|jq|xcbeautify|xcpretty)(\s|$)/
/** The commands in a line that check something, by their place in it. What only shows, or only sorts what another one said, checks nothing. */
function checks(l: Part[]): number[] {
  return l.flatMap((p, i) => { const t = p.text.replace(/^(\w+=("[^"]*"|'[^']*'|\S*)\s+)+/, ''); return /^\w+=\S*$/.test(t) || idle.test(t) || filter.test(t) && l[i - 1]?.then === '|' ? [] : [i] })
}
export const idles = (command: string) => checks(split(command)).length === 0
/** Whether a check in it can fail without the whole line failing: `npm test | tail` ends well whatever the tests say. */
export function hides(command: string): boolean {
  const l = split(command), safe = /\bset\s+(-\w+\s+)*-\w*o\s+pipefail\b/.test(command)
  return checks(l).some(i => {
    for (let k = i; k < l.length - 1; k++) if (l[k]!.then !== '&&' && !(l[k]!.then === '|' && safe)) return true
    return l[l.length - 1]!.then === '&'
  })
}

const failed = [
  /\b[1-9]\d*\s+(?:[a-z]+\s+)?(?:failed|failures?|failing|errors?)\b/i, /\b(?:failed|failures?|errors?)\s*[:=]\s*[1-9]/i, /\bBUILD FAILED\b/i, /^FAILED\b(?!\s*[:=]\s*0\b)/i, /^(?:--- )?FAIL\b(?!\s*[:=]?\s*0\b)/,
  /(?<!\b0 )\btests? failed\b(?!\s*[:=]\s*0\b)/i, /^not ok\b(?!.*#\s*(?:todo|skip))/i,
]
/** These also stand in the output of tests that passed, so they count only where nothing else tells. */
const wrong = [/\berror (?:TS|CS|C|LNK)\d+\b/, /^(?:fatal|panic|error)(?:\[\w+\])?:/i, /:\s*(?:fatal )?error:/i, /^Traceback \(most recent call last\)/, /^npm (?:ERR!|error)/]
const well = /(?<!\b0 )\b(?:passed|passing)\b|\b(?:succeeded|success|all good|no issues found|build complete|0 (?:errors?|failures?)|ok)\b|^PASS\b/i
/** Whether a line says how something went. Any other line of an output may be a key it printed. */
export const tells = (s: string) => well.test(s) || failed.some(r => r.test(s))
/** What an output says of how it went. tail: the line that says it, whole, and none if no line does or the command only shows something. weak: why it is no proof although the command ended well. */
export function outcome(command: string, out: string): { tail: string; bad: boolean; weak?: 'idle' | 'hidden' } {
  const l = out.replace(/\x1b\[[0-9;]*m/g, '').split('\n').map(s => s.trim()).filter(Boolean), hidden = hides(command)
  const bad = l.find(s => failed.some(r => r.test(s))) ?? (hidden ? l.find(s => wrong.some(r => r.test(s))) : undefined), good = [...l].reverse().find(s => well.test(s))
  const weak = idles(command) ? 'idle' : hidden && !good ? 'hidden' : undefined
  return { tail: weak === 'idle' ? '' : bad ?? good ?? '', bad: !!bad, ...(weak ? { weak } : {}) }
}
