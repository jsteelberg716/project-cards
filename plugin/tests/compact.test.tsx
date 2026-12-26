import { expect, mock, test } from 'claude-code/testing'

import { extra, more, pays } from '../hooks/compact'
import { parse } from '../hooks/light'

const HOME = '/home/a', DIR = HOME + '/.claude/project-cards', APP = HOME + '/shop'
const plain = (p: string) => p.replace(/\\/g, '/').replace(/^[A-Za-z]:/, '')
type Now = { tokens: number; messages: { role: string; text: string; toolUses: [] }[] }
/** A computer in memory, and a chat that is as long as the test says. */
function world(on: any, files: Record<string, string>, now: Now) {
  files[DIR + '/folders.json'] = JSON.stringify({ [APP]: 'shop' })
  on('fs.read', (_: any, e: any) => { const p = plain(e.path); return files[p] === undefined ? { deny: 'no' } : { value: files[p] } })
  on('fs.stat', (_: any, e: any) => { const p = plain(e.path); return files[p] === undefined ? { deny: 'no' } : { value: { kind: 'file', size: 900, mtimeMs: 1, version: 1 } } })
  on('fs.exists', (_: any, e: any) => ({ value: files[plain(e.path)] !== undefined })); on('fs.list', () => ({ value: [] })); on('fs.remove', (_: any, e: any) => { delete files[plain(e.path)]; return { value: undefined } })
  on('fs.write', (_: any, e: any) => { files[plain(e.path)] = e.text; return { value: { isSet: true, version: 2 } } })
  on('env.get', (_: any, e: any) => ({ value: e.name === 'HOME' ? HOME : undefined })); on('env.set', () => ({ value: undefined }))
  on('session.id', () => ({ value: 'chat-1' })); on('session.cwd', () => ({ value: APP })); on('session.repo', () => ({ value: { root: APP } })); on('session.info', () => ({ value: {} })); on('session.messages', () => ({ value: now.messages }))
  on('session.redact', (_: any, e: any) => ({ value: e.text })); on('process.run', () => ({ value: { exitCode: 0, stdout: APP + '\n', stderr: '' } }))
  on('session.usage', () => ({ value: { context: { tokens: now.tokens, window: 1_000_000, breakdown: { isAutoCompactEnabled: true, categories: [{ id: 'system_prompt', kind: 'used', tokens: 20_000 }, { id: 'messages', kind: 'used', tokens: now.tokens - 20_000 }] } } } }))
  on('ui.toast', () => ({ value: undefined })); on('ui.invalidate', () => ({ value: undefined })); on('tool.register', () => ({ value: undefined })); on('command.register', () => ({ value: undefined })); on('ui.open', () => ({ value: { isPlaced: true } })); on('ui.panes', () => ({ value: [] }))
  on('session.start', () => ({ cwd: APP })); on('prompt.submit', (_: any, e: any) => ({ text: e.text })); on('model.complete', () => ({ deny: 'no' }))
  on('ui.render', ($: any, e: any) => { const { Text } = $.ui.resolve(e); return <Text>engine</Text> })
  return files
}
const rest = async (clock: any, ms: number) => { for (let t = 0; t < ms; t += 5000) { await clock.advance(5000); for (let n = 0; n < 60; n++) await Promise.resolve() } }
const band = (more: object = {}) => ({ plugin: 'projects', component: 'AbovePrompt', requestId: 'above-prompt', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 12, bodyColumns: 120, scroll: { offset: 0, bodyRows: 11 }, view: {}, ...more } }) as const
const said = [{ role: 'user', text: 'Paint the roof', toolUses: [] as [] }, { role: 'assistant', text: 'The roof is red.', toolUses: [] as [] }]
const start = async ($: any) => { await $.session.start({ source: 'startup', cwd: APP }) }

test('how much more a reply takes, by usual prices or by the person’s own', () => {
  expect([30_000, 45_000, 130_000, 160_000, 180_000, 412_000].map(n => more(extra(n)))).toEqual(['+0%', '+0%', '+40%', '+50%', '+60%', '+170%'])
  const own = parse('{"v":1,"takes":{"begins":60000,"each":3e-7,"rest":0.02}}').takes
  expect(more(extra(180_000, own))).toBe('+90%')
  for (const bad of ['{}', '{"takes":{"begins":0,"each":1,"rest":1}}', '{"takes":{"begins":"x","each":1,"rest":1}}', '{"takes":3}', 'no']) expect(parse(bad).takes).toBe(undefined)
})
test('where new chats start big already, it still comes up before the chat is compacted by itself', async ($: any, on: any) => {
  const clock = mock.clock(on), now: Now = { tokens: 215_000, messages: said }, own = '{"v":1,"on":true,"long":true,"extras":[],"takes":{"begins":85000,"each":2.1e-7,"rest":0.083}}'
  world(on, { [DIR + '/light.json']: own }, now)
  expect([230_000, 299_000].map(n => more(extra(n, parse(own).takes)))).toEqual(['+30%', '+40%'])
  expect([pays(224_000, 1e6, 0.25), pays(226_000, 1e6, 0.25), pays(226_000, 1e6, 0.1), pays(99_000, 200_000, 0.25), pays(101_000, 200_000, 0.25), pays(60_000, 1e6, 0.5)]).toEqual([false, true, false, false, true, true])
  await start($)
  await $.prompt.submit({ text: 'And the door?', wait: false, origin: { kind: 'human' } })
  await rest(clock, 25_000)
  const ui = await $.ui.mount({ ...band(), surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  now.tokens = 230_000
  await rest(clock, 25_000)
  expect((await ui.find({ type: 'Text', text: /usage per reply/ }))?.text).toBe('+30% usage per reply. We recommend compacting. Everything said stays.')
  now.tokens = 301_000
  await rest(clock, 25_000)
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')          // from here on nobody has to click
  await ui.unmount()
})
test('over the message box: what a reply takes, and one click makes the chat short', async ($: any, on: any) => {
  const clock = mock.clock(on), now: Now = { tokens: 120_000, messages: said }, f = world(on, {}, now)
  await start($)
  for (const surface of ['desktop', 'vscode', 'mobile', 'terminal'] as const) {
    const ui = await $.ui.mount({ ...band(), surface })
    expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')          // not long enough to say anything
    await ui.unmount()
  }
  now.tokens = 180_000
  await $.prompt.submit({ text: 'And the door?', wait: false, origin: { kind: 'human' } })
  await rest(clock, 25_000)
  const ui = await $.ui.mount({ ...band(), surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /usage per reply/ }))?.text).toBe('+60% usage per reply. We recommend compacting. Everything said stays.')
  expect((await ui.find({ type: 'Button', key: 'compact' }))?.text).toBe('Compact')
  // Claude works: it waits for the reply, and can be called off
  await ui.press({ key: 'compact' })
  expect((await ui.find({ type: 'Text', text: /as soon as/ }))?.text).toBe('This chat is compacted as soon as this reply is there.')
  await ui.press({ key: 'keep' })
  expect((await ui.find({ type: 'Text', text: /usage per reply/ })) !== undefined).toBe(true)
  // put away, it stays away until a reply takes half as much more again
  await ui.press({ key: 'away' })
  await rest(clock, 45_000)
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  expect(JSON.parse(f[DIR + '/busy/chat-1.json']!).hid).toBeGreaterThan(0.6)
  now.tokens = 249_000
  await rest(clock, 25_000)
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  await ui.unmount()
})
test('it says nothing where it isn’t the time or the place', async ($: any, on: any) => {
  const clock = mock.clock(on), now: Now = { tokens: 320_000, messages: said }, f = world(on, {}, now)
  await start($)
  await $.prompt.submit({ text: 'And the door?', wait: false, origin: { kind: 'human' } })
  await rest(clock, 25_000)
  let ui = await $.ui.mount({ ...band(), surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')          // that long, it compacts by itself
  await ui.unmount()
  f[DIR + '/light.json'] = JSON.stringify({ v: 1, on: true, long: false, extras: [] })
  await rest(clock, 85_000)
  ui = await $.ui.mount({ ...band(), surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /usage per reply/ }))?.text?.startsWith('+130% usage per reply.')).toBe(true)          // unless the person doesn't want that
  await ui.unmount()
  for (const props of [{ hasSurvey: true }, { view: { agentId: 'a1' } }]) {
    ui = await $.ui.mount({ ...band(props), surface: 'desktop' })
    expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
    await ui.unmount()
  }
})
test('a long chat that is opened again says so, and is short a moment after the click', async ($: any, on: any) => {
  const clock = mock.clock(on), now: Now = { tokens: 180_000, messages: [...said, ...said] }, f = world(on, { [DIR + '/light.json']: '{"v":1,"on":true,"long":false}', [DIR + '/busy/chat-1.json']: JSON.stringify({ chat: 'chat-1', project: 'shop', root: APP, at: 1, files: {}, home: { id: 'shop', name: 'shop', folder: APP, rest: false }, size: 180_000 }) }, now)
  await start($)
  const ui = await $.ui.mount({ ...band(), surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /usage per reply/ }))?.text?.startsWith('+60% usage per reply.')).toBe(true)
  await ui.press({ key: 'compact' })
  for (let n = 0; n < 200; n++) await Promise.resolve()
  expect((await ui.find({ type: 'Text', text: /Compacted/ }))?.text).toBe('Compacted. Your next reply takes about as much as in a new chat.')
  const b = JSON.parse(f[DIR + '/busy/chat-1.json']!)
  expect(b.short.from).toBe(180_000)
  expect(b.short.to).toBeLessThan(40_000)
  await rest(clock, 10_000)
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  await ui.unmount()
})
test('one that Claude has to read anew anyway is short by itself before that', async ($: any, on: any) => {
  const clock = mock.clock(on), now: Now = { tokens: 180_000, messages: [...said, ...said] }, f = world(on, {}, now)
  await clock.set(100 * 3_600_000)
  await start($)
  const ui = await $.ui.mount({ ...band(), surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  expect(JSON.parse(f[DIR + '/busy/chat-1.json']!).short.from).toBe(180_000)
  await ui.unmount()
})
