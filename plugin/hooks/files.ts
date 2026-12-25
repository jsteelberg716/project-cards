// The files all chats of this computer share, and the Mac app with them.

import type { EngineInterface as Engine } from 'claude-code'

export const json = (s: string | undefined): Record<string, unknown> | undefined => { try { const j = JSON.parse(s ?? '') as unknown; return j && typeof j === 'object' ? j as Record<string, unknown> : undefined } catch { return undefined } }
export const map = <T,>(x: unknown): Record<string, T> => (x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, T> : {})
export async function text($: Engine, path: string): Promise<string | undefined> { try { return await $.fs.read(path) } catch { return undefined } }
export async function user($: Engine): Promise<string> { return (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE')) ?? '' }
/** Everything the chats and the Mac app share lies in one folder on this computer. */
export async function shared($: Engine): Promise<string> { return `${(await $.env.get('CLAUDE_CONFIG_DIR')) ?? (await user($)) + '/.claude'}/project-cards` }
export const inside = (p: string, f: string) => p === f || p.startsWith(f.endsWith('/') ? f : f + '/')
/** Changes a file only if nobody else did in between, and tries again if somebody did. */
export async function change<T>($: Engine, path: string, read: (s: string | undefined) => T, edit: (x: T) => string | undefined): Promise<string | undefined> {
  for (let i = 0; i < 8; i++) {
    const at = await $.fs.stat(path).catch(() => undefined), x = read(await text($, path)), said = edit(x)
    if (said === undefined) return undefined
    const w = await $.fs.write(path, JSON.stringify(x, null, 1) + '\n', { ifVersion: at?.version ?? 0 })
    if (w.isSet) return said
  }
  return undefined
}
