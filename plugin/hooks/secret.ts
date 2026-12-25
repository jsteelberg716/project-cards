// What looks like a key or a password in a file. Careful rather than exact: a piece for every app is better refused once too often.

import type { EngineInterface as Engine } from 'claude-code'

const shapes = [
  /\beyJ[\w-]{20,}\.[\w-]{20,}/, /\bsk[-_][\w-]{20,}/, /\b[rp]k_(?:live|test)_\w{16,}/, /-----BEGIN [A-Z ]*PRIVATE KEY/, /\bservice_role\b.{0,20}['"][\w.-]{30,}/,
  /\b(?:AKIA|ASIA)[A-Z0-9]{12,}/, /\bAIza[\w-]{30,}/, /\bgh[pousr]_[A-Za-z0-9]{16,}/, /\bgithub_pat_\w{20,}/, /\bglpat-[\w-]{16,}/, /\bnpm_[A-Za-z0-9]{30,}/, /\bxox[abeprs]-[\w-]{10,}/, /\bsb[ps]_[\w-]{16,}/, /\bSG\.[\w-]{16,}\.[\w-]{16,}/, /hooks\.slack\.com\/services\/\w+\/\w+\/\w+/,
  /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@'"`$<{]*:[^\s@/'"`$<{]{3,}@/i,
]
const named = /(?:pass(?:word|wd|code)|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|auth[_-]?key)\w*["']?\s*(?::\s*\w+\s*)?[:=]\s*(["'`])([^"'`\s]{6,})\1/gi
const line = /^\s*(?:export\s+)?\w*(?:KEY|TOKEN|SECRET|PASSWORD|PASSWD)\w*\s*=\s*([^\s"'`$(){}<>;,]{8,})\s*$/gm
const blank = /\$\{|^<|example|placeholder|your|x{4,}|\.{3}|\*{3}|^(?:process|import|os|env|config)\./i
/** A word in a program is letters alone. A key or a password has a digit or a sign in it. */
const real = (s: string) => !blank.test(s) && /[A-Za-z]/.test(s) && /[\d!@#%^&*+=?]/.test(s.replace(/[!?:*]$/, ''))
export function secret(s: string): boolean {
  return shapes.some(r => r.test(s)) || [...s.matchAll(named)].some(m => real(m[2]!)) || [...s.matchAll(line)].some(m => real(m[1]!))
}

// What is written down of a command: the command, without its keys and passwords.

const GONE = '***'
const word = '(?:pass(?:word|wd|phrase|code)|secret|token(?!s\\b)|api[_-]?key|access[_-]?key|private[_-]?key|auth[_-]?key|credential)'
/** A value: in quotes, or up to the next blank. A name for one ($KEY), another option and what is gone already stay. */
const value = '(?!\\\\?["\']?(?:\\$[A-Za-z_{(]|\\*{3}|\\[REDACTED))(?:\\\\"[^"\\\\]*\\\\"|"(?:\\\\.|[^"\\\\])*"|\'[^\']*\'|[^\\s"\'`;|&<>)]+)'
/** Each with what stays in front, and the rest gone. */
const after = [
  // KEY=…, password: …, "client_secret": "…"
  new RegExp(`(${word}[\\w-]*\\\\?["']?\\s*[:=]\\s*)${value}`, 'gi'), new RegExp(`(\\b[A-Z0-9_]*(?:_KEY|_PWD|_PASS|_AUTH|_DSN)=)${value}`, 'g'), new RegExp(`(\\b(?:pass|pwd|pin|auth)=)(?!/)${value}`, 'g'),
  // --password …, --token=…, aws_secret_access_key …
  new RegExp(`(\\s--?[\\w-]*(?:${word}|auth)(?!\\w*-(?:stdin|file|env)\\b)[\\w-]*(?:\\s+|=)\\s*)(?!-)${value}`, 'gi'), new RegExp(`(\\b\\w*(?:secret_access_key|access_key_id|_authToken|session_token)\\s+)${value}`, 'gi'),
  // -u name:…, sshpass -p …, mysql -p…, redis-cli -a …, zip -P …, login -p …, openssl pass:…, secret set … --body …
  /(\s(?:-u|-U|--user|--proxy-user)[\s=]*["']?[^\s:"'$/]+:)(?!\$|\*{3})[^\s"']+/g, new RegExp(`(\\bsshpass\\s+-p\\s*)${value}`, 'g'), new RegExp(`(\\b(?:mysql|mariadb)[\\w-]*\\b[^|;&\\n]{0,600}?\\s-p)${value}`, 'g'), new RegExp(`(\\b(?:redis-cli\\b[^|;&\\n]{0,600}?\\s-a|zip\\b[^|;&\\n]{0,600}?\\s-P|login\\b[^|;&\\n]{0,600}?\\s-p)\\s+)${value}`, 'g'), new RegExp(`(\\b7z\\w*\\b[^|;&\\n]{0,600}?\\s-p)${value}`, 'g'), new RegExp(`(\\bpass:)${value}`, 'g'), new RegExp(`(\\bsecrets?\\s+(?:set|put|create|add)\\b[^|;&\\n]{0,600}?\\s(?:-b|--body|--value|--data|--secret-string)[\\s=]*)${value}`, 'g'),
  // echo … | sudo -S
  /(\b(?:echo|printf)\s+(?!(?:-\w+\s+)*["']?\$)(?:-\w+\s+)*)[^|;&\n]{1,600}(?=\|[^|;&\n]{0,600}(?:\bsudo\s[^|;&\n]*-\w*S|-stdin\b|\bsecrets?\s+(?:set|put|create|add)\b))/g,
  // headers, and what an address carries along
  /(\b(?:Bearer|Basic)\s+)(?!\$|\*{3})[^\s"'`]{6,}/g, /(\b(?:authorization|cookie|x-[\w-]*(?:key|token|auth|secret)[\w-]*)\s*:(?!\s*(?:\w+\s+)?(?:\$|\*{3}))\s*(?:(?:Bearer|Basic|Token)\s+)?)[^\s"'`][^"'`\n]*/gi, /([?&](?:key|sig|signature|auth|code|x-amz-[\w-]+)=)(?!\$|\*{3})[^&\s"'`]+/gi,
  /(\b[a-z][a-z0-9+.-]{0,20}:\/\/[^\s:/@"'`]{0,100}:)(?!\$|\*{3}|\d+[/?#])[^\s"'`]{1,300}(?=@)/gi, /(\b[a-z][a-z0-9+.-]{0,20}:\/\/)(?!\$|\*{3})[\w.~%-]{16,}(?=(?::\*{3})?@)/gi,
]
const bare = [/-----BEGIN [A-Z ]*PRIVATE KEY[\s\S]*?(?:-----END [A-Z ]*-----|$)/g, ...shapes.slice(0, -1).filter(r => !/PRIVATE KEY|service_role/.test(r.source)).map(r => new RegExp(r.source, 'g'))]
/** A long run of letters and digits is a key more often than anything else. */
const long = /(?<![\w+/=-])(?=[A-Za-z+]*\d)(?=[\d+]*[A-Za-z])[A-Za-z0-9+]{32,}={0,2}(?![\w/-])/g
/** The text without what looks like a key or a password. The same text always comes out the same, so what was written down can still be found. */
export function hide(s: string): string {
  for (const r of bare) s = s.replace(r, GONE)
  for (const r of after) s = s.replace(r, (_, lead: string) => lead + GONE)
  return s.replace(long, GONE)
}
/** The same, with Claude's own filter after it. Undefined: that one could not look through it. Only the start of a very long text is kept. */
export async function mask($: Engine, s: string): Promise<string | undefined> { return $.session.redact(hide(s.slice(0, 20_000))).catch(() => undefined) }
