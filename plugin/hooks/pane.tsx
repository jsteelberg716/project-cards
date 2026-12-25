// The board beside the chat, for everybody who works without the Mac app: the same file, the same answers.

import { atom, read, update } from 'claude-code'
import type { EngineInterface as Engine, On } from 'claude-code'

import * as B from './board'
import { mine, others, titles } from './chats'
import { amend, change, json, open, shared, text } from './files'

const PANE = 'board'
const tick = atom({ plugin: 'projects', key: 'tick' } as const, 0)          // counts up whenever the files changed: the board draws itself anew
const back = atom({ plugin: 'projects', key: 'back' } as const, '')          // the goal that is being sent back
const part = atom({ plugin: 'projects', key: 'part' } as const, 'goals' as 'goals' | 'later' | 'shared')
type Picture = { png: string; columns: number; rows: number }

export async function redraw($: Engine): Promise<void> { await update($, tick, n => (n + 1) % 1_000_000) }

/** What the person does on the board. Claude can show that a goal is met; only these check it off. */
export const acts = {
  check: (id: string, now: number) => (b: B.Board) => { const g = b.goals.find(x => x.id === id); if (!g || g.state === 'done') return; g.state = 'done'; g.done = now; delete g.back },
  reopen: (id: string) => (b: B.Board) => { const g = b.goals.find(x => x.id === id); if (g?.state !== 'done') return; g.state = g.proof ? 'shown' : 'open'; delete g.done },
  back: (id: string, why: string) => (b: B.Board) => { const g = b.goals.find(x => x.id === id); if (!g) return; g.state = 'open'; g.back = B.line(why) || 'Not yet'; delete g.done },
  goal: (t: string, now: number) => (b: B.Board) => { if (B.line(t)) b.goals.push({ id: B.name([...b.goals, ...b.later]), text: B.line(t), state: 'open', made: now, by: 'you' }) },
  dropGoal: (id: string) => (b: B.Board) => { b.goals = b.goals.filter(g => g.id !== id) },
  idea: (t: string, now: number) => (b: B.Board) => { if (B.line(t)) b.later.push({ id: B.name([...b.goals, ...b.later]), text: B.line(t), made: now }) },
  take: (id: string, now: number) => (b: B.Board) => { const i = b.later.find(x => x.id === id); if (!i) return; b.later = b.later.filter(x => x !== i); b.goals.push({ id: i.id, text: i.text, state: 'open', made: now, by: 'you' }) },
  dropIdea: (id: string) => (b: B.Board) => { b.later = b.later.filter(i => i.id !== id) },
  yes: (id: string, all: boolean) => (b: B.Board) => { const r = b.asks.find(x => x.id === id); if (!r) return; b.asks = b.asks.filter(x => x !== r); if (!all) { delete r.everywhere; b.rules.push(r) } },
  no: (id: string) => (b: B.Board) => { b.asks = b.asks.filter(r => r.id !== id) },
  rule: (t: string, now: number) => (b: B.Board) => { if (B.line(t)) b.rules.push({ id: B.name([...b.rules, ...b.asks]), text: B.line(t), made: now }) },
  dropRule: (id: string) => (b: B.Board) => { b.rules = b.rules.filter(r => r.id !== id) },
  wrap: (now: number) => (b: B.Board) => { if (b.goals.length > 0) b.shipped.push({ at: now, name: new Date(now).toISOString().slice(0, 10), goals: b.goals.map(g => g.text) }); b.goals = [] },
}
/** The rules for every project stand where Claude looks for a person's own rules. What the person wrote there by hand stays. */
export function everywhere(old: string | undefined, rule: string): string {
  const had = (old ?? '').trimEnd(), l = had.split(/\r?\n/), new1 = '- ' + B.line(rule)
  if (!had) return `# Rules for every project\n\n${new1}\n`
  if (l.some(s => s.trim() === new1)) return old!
  return `${had}${/^\s*[-*+] /.test(l[l.length - 1]!) ? '\n' : '\n\n'}${new1}\n`
}
/** Width and height of a PNG, from the first letters of its base64. */
export function size(base64: string): { w: number; h: number } | undefined {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', b: number[] = []
  for (let i = 0; i + 3 < Math.min(base64.length, 32); i += 4) { const n = [0, 1, 2, 3].reduce((s, k) => s * 64 + Math.max(0, abc.indexOf(base64[i + k]!)), 0); b.push((n >> 16) & 255, (n >> 8) & 255, n & 255) }
  if (b.length < 24 || b[0] !== 0x89 || b[1] !== 0x50) return undefined
  const n = (i: number) => b[i]! * 16777216 + b[i + 1]! * 65536 + b[i + 2]! * 256 + b[i + 3]!
  return { w: n(16), h: n(20) }
}
async function picture($: Engine, path: string | undefined, width: number): Promise<Picture | undefined> {
  if (!path || !/\.png$/i.test(path)) return undefined
  try {
    const s = await $.fs.stat(path)
    if (!s || s.size > 1_900_000) return undefined
    const { base64 } = await $.fs.read(path, { as: 'bytes' }), d = size(base64)
    if (!d || !d.w || !d.h || d.w > 4096 || d.h > 4096) return undefined
    let columns = Math.max(8, Math.min(44, width)), rows = Math.round(columns * d.h / d.w / 2)
    if (rows > 16) { rows = 16; columns = Math.max(6, Math.round(rows * 2 * d.w / d.h)) }
    return { png: base64, columns, rows: Math.max(2, rows) }
  } catch { return undefined }
}

/** The board as words, where nothing can be drawn beside the chat. */
export function words(name: string, b: B.Board): string {
  const o = [`${name}: ${b.goals.filter(g => g.state === 'done').length} of ${b.goals.length} goals checked off`]
  for (const g of b.goals) o.push(`${g.state === 'done' ? '✓' : g.state === 'shown' ? '●' : '○'} ${g.text}${g.state === 'shown' ? ` (shown: ${g.proof?.what ?? ''})` : g.back ? ` (sent back: ${g.back})` : ''}`)
  if (b.asks.length > 0) o.push('', 'Suggested rules:', ...b.asks.map(r => '- ' + r.text))
  if (b.later.length > 0) o.push('', 'Later:', ...b.later.map(i => '- ' + i.text))
  if (b.rules.length > 0) o.push('', 'Rules:', ...b.rules.map(r => '- ' + r.text))
  return o.join('\n')
}
/** One line when something waits for the person, if no Mac app is there to say it. */
export async function offer($: Engine, what: string): Promise<void> {
  if (await $.fs.exists((await shared($)) + '/projects.json').catch(() => false)) return
  $.ui.toast(`${B.short(what, 120)} · /board`, { timeoutMs: 7000 })
}

async function file($: Engine, id: string): Promise<string> { return `${await shared($)}/boards/${id}.json` }
async function act($: Engine, f: (b: B.Board) => void): Promise<void> {
  const { home } = await mine($)
  const p = await file($, home.id)
  if ((await change($, p, B.parse, b => { f(b); return 'ok' })) === undefined) $.ui.toast(`Nothing was changed: ${p} could not be read or written`, { timeoutMs: 7000 })
  await redraw($)
}
async function forAll($: Engine, rule: string): Promise<boolean> {
  const p = (await shared($)).replace(/project-cards$/, 'rules/projects.md'), put = await amend($, p, s => everywhere(s, rule)).catch(() => false)
  if (!put) $.ui.toast(`The rule could not be written to ${p}`, { timeoutMs: 7000 })
  return put
}
let watch: { cancel(): void } | undefined, seen = ''
/** Other chats write the same file: a look now and then, as long as the board is open. */
async function look($: Engine): Promise<void> {
  if (!(await $.ui.panes()).some(p => p.id === PANE)) { watch?.cancel(); watch = undefined; return }
  const now = String((await $.fs.stat(await file($, (await mine($)).home.id)).catch(() => undefined))?.version ?? 0)
  if (now !== seen) { seen = now; await redraw($) }
}

export function pane(on: On): void {
  on('command.run', { command: 'board' }, async $ => {
    const home = (await mine($)).home, up = await $.ui.open({ id: PANE, title: 'Board' }).catch(() => ({ isPlaced: false }))
    if (!up.isPlaced) { const p = await file($, home.id), f = await open($, p); return { text: f.broken ? `The file of this board can't be read: ${p}` : words(home.name, B.parse(f.text)) } }
    await redraw($)
    watch ??= $.clock.every(3000, () => void look($).catch(() => undefined))
    return { text: `The board of ${home.name} is open.` }
  })
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Image, Input, Progress, Text } = $.ui.resolve(e)
    await read($, tick)
    const m = await mine($), path = await file($, m.home.id), f = await open($, path), b = B.parse(f.text), now = await $.clock.now(), sent = await read($, back), tab = await read($, part), dir = await shared($)
    const done = b.goals.filter(g => g.state === 'done'), shown = b.goals.filter(g => g.state === 'shown'), left = b.goals.filter(g => g.state === 'open'), all = b.goals.length > 0 && done.length === b.goals.length
    if (e.props.placement === 'widget') return <Box flexDirection="column" padding="sm" gap="xs"><Text weight="semibold">{m.home.name}</Text><Text dimColor>{b.goals.length === 0 ? 'No goals yet' : `${done.length} of ${b.goals.length} done${shown.length ? `, ${shown.length} to check` : ''}`}</Text></Box>
    const room = Math.max(12, e.props.bodyColumns - 4), pics = new Map<string, Picture>()
    let bytes = 0
    if (e.surface === 'desktop' || e.surface === 'terminal') for (const g of shown.slice(0, 3)) { const p = await picture($, g.proof?.path, room); if (p && (bytes += p.png.length) < 2_500_000) pics.set(g.id, p) }
    const head = (t: string) => <Text size="footnote" weight="semibold" dimColor>{t}</Text>
    const parts = B.list<B.Part>(json(await text($, dir + '/parts.json'))?.parts, 'id', 'name', 'project'), near = B.beside(await others($, m, now), await titles($), now)
    const wait = shown.length + b.asks.length, tabs = [['goals', wait ? `Goals · ${wait}` : 'Goals'], ['later', b.later.length ? `Later · ${b.later.length}` : 'Later'], ['shared', 'Shared']] as const

    return (
      <Box flexDirection="column" gap="md" padding="sm">
        <Box flexDirection="column" gap="xs">
          <Text size="heading" weight="semibold">{m.home.name}</Text>
          {f.broken && <Text color="error">The file of this board can't be read. Nothing is lost and nothing is written to it until it is right again: {path}</Text>}
          {b.goals.length > 0 && <Progress label={all ? 'All goals checked off' : `${done.length} of ${b.goals.length} checked off`} value={done.length} max={b.goals.length} color={all ? 'success' : 'claude'} />}
        </Box>
        <Box gap="xs">{tabs.map(([k, t]) => <Button key={'tab-' + k} variant={tab === k ? 'primary' : 'secondary'} onPress={() => update($, part, () => k)}>{t}</Button>)}</Box>

        {tab === 'goals' && <Box flexDirection="column" gap="md">
          {wait > 0 && <Box flexDirection="column" gap="sm">
            {head('Waiting for you')}
            {shown.map(g => { const p = pics.get(g.id); return (
              <Box key={'s-' + g.id} flexDirection="column" gap="xs" padding="sm" borderStyle="round" borderColor="promptBorder">
                <Text weight="medium">{g.text}</Text>
                {p && <Image source={{ png: p.png }} columns={p.columns} rows={p.rows} alt={g.proof?.what ?? 'The proof'} />}
                {!!g.proof?.what && <Text dimColor size="footnote">{g.proof.what}</Text>}
                {!!g.proof?.path && !p && <Text dimColor size="footnote">{g.proof.path}</Text>}
                {sent === g.id
                  ? <Input key={'why-' + g.id} placeholder="What is missing?" submitLabel="send back" autoFocus onSubmit={async v => { await update($, back, () => ''); await act($, acts.back(g.id, v)) }} />
                  : <Box gap="xs"><Button key={'ok-' + g.id} variant="primary" onPress={() => act($, acts.check(g.id, now))}>Check off</Button><Button key={'no-' + g.id} onPress={() => update($, back, () => g.id)}>Not yet</Button></Box>}
              </Box>) })}
            {b.asks.map(r => (
              <Box key={'r-' + r.id} flexDirection="column" gap="xs" padding="sm" borderStyle="round" borderColor="promptBorder">
                <Text dimColor size="footnote">A rule from now on?</Text>
                <Text weight="medium">{r.text}</Text>
                <Box gap="xs" flexWrap="wrap">
                  <Button key={'yes-' + r.id} variant="primary" onPress={() => act($, acts.yes(r.id, false))}>Yes, here</Button>
                  <Button key={'all-' + r.id} onPress={async () => { if (await forAll($, r.text)) await act($, acts.yes(r.id, true)) }}>In every project</Button>
                  <Button key={'nay-' + r.id} onPress={() => act($, acts.no(r.id))}>No</Button>
                </Box>
              </Box>))}
          </Box>}
          <Box flexDirection="column" gap="xs">
            {left.length > 0 && head('To do')}
            {b.goals.length === 0 && <Text dimColor>Goals say when this is done. Claude works towards them and shows proof, you check them off.</Text>}
            {left.map(g => (
              <Box key={'g-' + g.id} gap="sm" alignItems="flex-start" justifyContent="space-between">
                <Box flexDirection="column" flexShrink={1} flexGrow={1}><Text>○ {g.text}</Text>{!!g.back && <Text dimColor size="footnote">Sent back: {g.back}</Text>}</Box>
                <Box gap="xs"><Button key={'did-' + g.id} plain dimColor label={`Check off "${B.short(g.text, 60)}"`} onPress={() => act($, acts.check(g.id, now))}><Text>Done</Text></Button><Button key={'off-' + g.id} plain dimColor label={`Take off "${B.short(g.text, 60)}"`} onPress={() => act($, acts.dropGoal(g.id))}><Text>✕</Text></Button></Box>
              </Box>))}
            <Input key={'goal-' + b.goals.length} placeholder="Add a goal" submitLabel="add" onSubmit={v => act($, acts.goal(v, now))} />
          </Box>
          {done.length > 0 && <Box flexDirection="column" gap="xs">
            {head('Checked off')}
            {done.slice(-8).map(g => <Box key={'d-' + g.id} gap="sm" justifyContent="space-between"><Box flexShrink={1} flexGrow={1}><Text dimColor>✓ {g.text}</Text></Box><Button key={'undo-' + g.id} plain dimColor label={`Open "${B.short(g.text, 60)}" again`} onPress={() => act($, acts.reopen(g.id))}><Text>↩</Text></Button></Box>)}
            {all && <Box><Button key="wrap" variant="primary" onPress={() => act($, acts.wrap(now))}>Start the next list</Button></Box>}
          </Box>}
        </Box>}

        {tab === 'later' && <Box flexDirection="column" gap="xs">
          {b.later.length === 0 && <Text dimColor>Ideas that no goal needs right now. They wait here instead of growing the work.</Text>}
          {b.later.map(i => (
            <Box key={'l-' + i.id} gap="sm" alignItems="flex-start" justifyContent="space-between">
              <Box flexShrink={1} flexGrow={1}><Text>{i.text}</Text></Box>
              <Box gap="xs"><Button key={'take-' + i.id} plain dimColor label={`Make "${B.short(i.text, 60)}" a goal`} onPress={() => act($, acts.take(i.id, now))}><Text>Make it a goal</Text></Button><Button key={'drop-' + i.id} plain dimColor label={`Take off "${B.short(i.text, 60)}"`} onPress={() => act($, acts.dropIdea(i.id))}><Text>✕</Text></Button></Box>
            </Box>))}
          <Input key={'idea-' + b.later.length} placeholder="Add an idea for later" submitLabel="add" onSubmit={v => act($, acts.idea(v, now))} />
        </Box>}

        {tab === 'shared' && <Box flexDirection="column" gap="md">
          <Box flexDirection="column" gap="xs">
            {head('Rules of this project')}
            {b.rules.map(r => <Box key={'u-' + r.id} gap="sm" alignItems="flex-start" justifyContent="space-between"><Box flexShrink={1} flexGrow={1}><Text>{r.text}</Text></Box><Button key={'rm-' + r.id} plain dimColor label={`Take off the rule "${B.short(r.text, 60)}"`} onPress={() => act($, acts.dropRule(r.id))}><Text>✕</Text></Button></Box>)}
            <Input key={'rule-' + b.rules.length} placeholder="Add a rule" submitLabel="add" onSubmit={v => act($, acts.rule(v, now))} />
          </Box>
          {near.length > 0 && <Box flexDirection="column" gap="xs">{head('Other chats at work here')}{near.map((s, i) => <Text key={'n-' + i}>{s}</Text>)}</Box>}
          <Box flexDirection="column" gap="xs">
            {head('Parts that work, from all projects')}
            {parts.length === 0 && <Text dimColor>Claude keeps finished parts here, so the next project doesn't build them again.</Text>}
            {parts.slice(-20).reverse().map(p => <Box key={'p-' + p.id} flexDirection="column"><Text>{p.name} <Text dimColor>· {p.files?.[0]?.includes(`/project-cards/pool/${p.id}/`) ? 'ready for any app' : p.project}</Text></Text>{!!p.what && p.what !== p.name && <Text dimColor size="footnote">{B.short(p.what, 140)}</Text>}</Box>)}
          </Box>
        </Box>}
      </Box>
    )
  })
}
