// How much more of the plan a reply takes in a long chat, said right over the message box, with a button that compacts it. A click in the Mac app does the same. Past a second point nobody has to click: see `due` in long.ts.

import { atom, read, update } from 'claude-code'
import type { EngineInterface as Engine, On } from 'claude-code'

import { light, me, mine, save } from './chats'
import type { Light, Takes } from './light'
import { due, lighten, limit, midway, wants } from './long'
import type { Row } from '../types'

const long = atom({ plugin: 'projects', key: 'long' } as const, null as Row)
/** By usual prices, until the Mac app has counted a week of the person's own. */
const USUAL: Takes = { begins: 45_000, each: 0.2e-6, rest: 0.034 }
/** From here on the row comes up: half as much again as in a new chat. Where new chats start big already, that would only come after the chat was compacted by itself. So not far from there a fifth more is enough. */
export const MUCH = 0.5
export const pays = (n: number, window: number, x: number) => x >= MUCH || (n >= Math.max(100_000, limit(window, false) * 0.75) && x >= 0.2)
let busy = false          // the row tells how a click went

/** How much more a reply takes in a chat this long than in a new one: 0.5 is half as much again. */
export function extra(n: number, t: Takes = USUAL): number {
  const takes = (x: number) => x * t.each + t.rest
  return Math.max(takes(n) / takes(Math.min(t.begins, n)) - 1, 0)
}
export const more = (x: number) => `+${Math.round(x * 10) * 10}%`

async function show($: Engine, r: Row): Promise<void> {
  if (JSON.stringify(await read($, long)) !== JSON.stringify(r)) await update($, long, () => r)
}
/** Whether the row has something to say now. One that was put away comes back when a reply takes half as much more again. */
export async function tend($: Engine, l: Light): Promise<void> {
  const m = me
  if (busy || !m) return
  if (wants()) return show($, m.working ? { is: 'after' } : null)
  const c = (await $.session.usage().catch(() => undefined))?.context, n = c?.tokens ?? m.size ?? 0, x = extra(n, l.takes)
  const w = c?.window ?? 200_000, sees = l.long && due(n, w, false)          // compacted by itself when this reply is there
  await show($, n > 0 && pays(n, w, x) && !m.apart && !m.short && !m.page && !sees && !(m.hid !== undefined && x < m.hid + MUCH) ? { is: 'offer', more: more(x) } : null)
}
/** The person wants this chat compacted. What comes back is for the app: done, and from how many tokens to how many. after: once this reply is there. next: with their next message, since the chat only starts now. */
export async function click($: Engine, l: Light, fresh = false): Promise<{ when: 'done' | 'after' | 'next' | 'no'; from?: number; to?: number }> {
  const m = await mine($)
  if (m.short) return { when: 'done', from: m.short.from, to: m.short.to }
  if (m.page) return { when: 'done' }          // it just was
  wants(true)
  if (m.working || midway()) { await show($, { is: 'after' }); return { when: 'after' } }
  if (fresh) return { when: 'next' }
  return settle($, l)
}
/** Does it now, and the row says how it went. */
export async function settle($: Engine, l: Light): Promise<{ when: 'done' | 'after' | 'no'; from?: number; to?: number }> {
  busy = true
  await show($, { is: 'going' })
  const s = await lighten($, await mine($), false).catch(() => { wants(false); return undefined }), late = !s && wants()          // late: a turn began meanwhile
  await show($, s === 'command' ? null : late ? { is: 'after' } : s ? { is: 'done', was: more(extra(s.from, l.takes)), more: more(extra(s.to, l.takes)) } : { is: 'no' })
  $.clock.after(late ? 0 : s ? 7000 : 4000, () => { busy = false; void tend($, l).catch(() => undefined) })
  return s === 'command' ? { when: 'done' } : s ? { when: 'done', from: s.from, to: s.to } : { when: late ? 'after' : 'no' }
}

/** The row over the message box. */
export function row(on: On): void {
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const r = await read($, long)
    if (!r || e.props.hasSurvey || e.props.view.agentId) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    const press = async () => { await click($, await light($)) }
    const away = async () => { const m = await mine($), l = await light($); m.hid = extra((await $.session.usage().catch(() => undefined))?.context.tokens ?? m.size ?? 0, l.takes); await show($, null); await save($, m, m.at) }
    const keep = async () => { wants(false); await tend($, await light($)) }
    const says = (a: string, b = '') => <Box flexShrink={1} flexGrow={1}><Text><Text weight="medium">{a}</Text>{b ? <Text dimColor>{` ${b}`}</Text> : null}</Text></Box>
    return (
      <Box gap="sm" alignItems="center" justifyContent="space-between">
        {r.is === 'offer' ? says(`${r.more} usage per reply.`, 'We recommend compacting. Everything said stays.')
          : r.is === 'after' ? says('This chat is compacted as soon as this reply is there.')
          : r.is === 'going' ? says('Compacting…')
          : r.is === 'done' ? says('Compacted.', r.more === '+0%' ? 'Your next reply takes about as much as in a new chat.' : `${r.more} usage per reply now, was ${r.was}.`)
          : says('That didn’t work just now.', 'Nothing was changed.')}
        {r.is === 'offer' || r.is === 'no' ? <Box gap="xs"><Button key="compact" variant="primary" onPress={press}>Compact</Button><Button key="away" plain dimColor label="Not now" onPress={away}><Text>✕</Text></Button></Box> : null}
        {r.is === 'after' ? <Button key="keep" plain dimColor onPress={keep}>Cancel</Button> : null}
      </Box>
    )
  })
}
