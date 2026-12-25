// The files all chats of this computer share, and the Mac app with them.

import type { EngineInterface as Engine } from 'claude-code'

export const json = (s: string | undefined): Record<string, unknown> | undefined => { try { const j = JSON.parse(s ?? '') as unknown; return j && typeof j === 'object' ? j as Record<string, unknown> : undefined } catch { return undefined } }
export const map = <T,>(x: unknown): Record<string, T> => (x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, T> : {})
export async function text($: Engine, path: string): Promise<string | undefined> { try { return await $.fs.read(path) } catch { return undefined } }
export async function user($: Engine): Promise<string> { return (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE')) ?? '' }
/** Everything the chats and the Mac app share lies in one folder on this computer. */
export async function shared($: Engine): Promise<string> { return `${(await $.env.get('CLAUDE_CONFIG_DIR')) ?? (await user($)) + '/.claude'}/project-cards` }
/** A Windows path the way git writes it, C:/a/b. Any other stays as it is. */
export const slashes = (p: string) => (/^[A-Za-z]:[\\/]/.test(p) ? p[0]!.toUpperCase() + p.slice(1).replace(/\\/g, '/') : p)
export const inside = (p: string, f: string) => p === f || p.startsWith(f.endsWith('/') ? f : f + '/')
/** Whether a file holds something that can't be read as JSON, such as after a slip while editing it by hand. */
export const broken = (s: string | undefined): boolean => { if (!s?.trim()) return false; try { JSON.parse(s); return false } catch { return true } }
/** What a file holds. there: whether it is there, also when it can't be read just now. */
export async function open($: Engine, path: string): Promise<{ there: boolean; version: number; text?: string; broken: boolean }> {
  const at = await $.fs.stat(path).catch(() => undefined), s = await text($, path)
  return { there: !!at || s !== undefined, version: at?.version ?? 0, text: s, broken: !!at && s === undefined || broken(s) }
}
/** Changes a text only if nobody else did in between. False: it is as it was. */
export async function amend($: Engine, path: string, edit: (s: string | undefined) => string): Promise<boolean> {
  for (let i = 0; i < 8; i++) {
    const f = await open($, path)
    if (f.there && f.text === undefined) continue
    if ((await $.fs.write(path, edit(f.text), { ifVersion: f.version })).isSet) return true
  }
  return false
}
/** Changes a file only if nobody else did in between, and tries again if somebody did. One that can't be read stays as it is: to take it for empty would wipe it. */
export async function change<T>($: Engine, path: string, read: (s: string | undefined) => T, edit: (x: T) => string | undefined): Promise<string | undefined> {
  for (let i = 0; i < 8; i++) {
    const f = await open($, path)
    if (f.broken) { if (f.text === undefined) continue; return undefined }
    const x = read(f.text), said = edit(x)
    if (said === undefined) return undefined
    const w = await $.fs.write(path, JSON.stringify(x, null, 1) + '\n', { ifVersion: f.version })
    if (w.isSet) return said
  }
  return undefined
}
