import { expect, mock, test } from 'claude-code/testing'

import { asked, question, read, RULES } from '../hooks/subjects'
import type { Ask } from '../hooks/subjects'

const HOME = '/home/a', DIR = HOME + '/.claude/project-cards', APP = HOME + '/shop', ASK = DIR + '/sort/ask.json', SAID = DIR + '/sort/said.json'
const plain = (p: string) => p.replace(/\\/g, '/').replace(/^[A-Za-z]:/, '')
const ASKED: Ask = {
  at: 1798223469123, projects: [{ name: 'Tidewater', chats: ['Lock screen widget'] }, { name: 'Lantern', chats: [] }],
  chats: [{ id: 'session_1', title: 'Buoy sensor board', place: 'code, on another computer' }, { id: '0000-22', title: 'Capital of Bhutan', place: 'chat' }, { id: 'local_3', title: 'Lantern parade, what to wear', place: 'chat', now: 'Lantern' }, { id: 'session_4', title: 'Buoy battery life', place: 'chat' }],
}
/** A computer in memory, and a small model that says what the test wants. */
function world(on: any, files: Record<string, string>, says: (e: any) => unknown) {
  const calls: any[] = []
  files[DIR + '/folders.json'] = JSON.stringify({ [APP]: 'shop' })
  on('fs.read', (_: any, e: any) => { const p = plain(e.path); return files[p] === undefined ? { deny: 'no' } : { value: files[p] } })
  on('fs.stat', (_: any, e: any) => { const p = plain(e.path); return files[p] === undefined ? { deny: 'no' } : { value: { kind: 'file', size: 900, mtimeMs: 1, version: 1 } } })
  on('fs.exists', (_: any, e: any) => ({ value: files[plain(e.path)] !== undefined })); on('fs.list', () => ({ value: [] }))
  on('fs.remove', (_: any, e: any) => { const p = plain(e.path); if (files[p] === undefined) return { deny: 'gone' }; delete files[p]; return { value: undefined } })
  on('fs.write', (_: any, e: any) => { files[plain(e.path)] = e.data ?? e.content ?? e.text; return { value: { isSet: true, version: 2 } } })
  on('env.get', (_: any, e: any) => ({ value: e.name === 'HOME' ? HOME : undefined }))
  on('session.id', () => ({ value: 'chat-1' })); on('session.cwd', () => ({ value: APP })); on('session.repo', () => ({ value: { root: APP } })); on('session.messages', () => ({ value: [] }))
  on('session.redact', (_: any, e: any) => ({ value: e.text })); on('session.usage', () => ({ deny: 'no' })); on('process.run', () => ({ value: { exitCode: 0, stdout: APP + '\n', stderr: '' } }))
  on('ui.toast', () => ({ value: undefined })); on('ui.invalidate', () => ({ value: undefined })); on('tool.register', () => ({ value: undefined })); on('command.register', () => ({ value: undefined }))
  on('session.start', () => ({ cwd: APP })); on('prompt.submit', (_: any, e: any) => ({ text: e.text }))
  on('model.complete', (_: any, e: any) => { calls.push(e); return { value: says(e) } })
  return calls
}
const reply = (text: string) => ({ isAnswered: true, text, model: 'haiku', isSchemaApplied: true, usage: { inputTokens: 1, outputTokens: 1 } })
/** The chat begins, the person writes, and some time goes by. */
async function chat($: any, clock: any, text = 'Hello there') {
  await $.session.start({ source: 'startup', cwd: APP })
  await $.prompt.submit({ text, wait: false, origin: { kind: 'human' } })
  for (let i = 0; i < 4; i++) { await clock.advance(5000); for (let n = 0; n < 40; n++) await Promise.resolve() }
}

test('only titles and names are in the question', () => {
  const q = question(ASKED)
  expect(q).toContain('- Tidewater: Lock screen widget\n- Lantern\n')
  expect(q).toContain('1. Buoy sensor board (code, on another computer)\n')
  expect(q).toContain('3. Lantern parade, what to wear (chat) [Lantern]')
  expect(q.includes('session_1')).toBe(false)
  expect(RULES).toContain('You see titles only')
})
test('what is no question is none', () => {
  for (const x of [undefined, {}, { at: 1 }, { at: '1', chats: ASKED.chats }, { at: 1, chats: [] }, { at: 1, chats: [{ id: 'a' }, null, 3] }]) expect(asked(x as Record<string, unknown> | undefined)).toBe(undefined)
  const long = asked({ at: 1, chats: Array.from({ length: 90 }, (_, i) => ({ id: 'c' + i, title: 'A\nB ' + 'x'.repeat(500), place: 'chat' })), projects: [{ name: '' }, { name: 'One', chats: [1, 'Two'] }] })!
  expect(long.chats.length).toBe(40)
  expect(long.chats[0]!.title.length).toBe(120)
  expect(long.chats[0]!.title.startsWith('A B x')).toBe(true)
  expect(long.projects).toEqual([{ name: 'One', chats: ['Two'] }])
})
test('an answer is taken by its numbers, whatever stands around it', () => {
  const all = { session_1: { project: 'Buoy' }, '0000-22': { project: null }, local_3: { project: 'Lantern' }, session_4: { project: 'Buoy' } }
  expect(read('```json\n{"chats":[{"n":1,"project":"Buoy"},{"n":4,"project":" Buoy "},{"n":9,"project":"Nobody"},{"n":2,"project":""}]}\n```', ASKED)).toEqual(all)
  expect(read('{"chats":[]}', ASKED)).toEqual({ ...all, session_1: { project: null }, session_4: { project: null } })
  for (const bad of ['', 'I am not sure.', '{"chats":3}', '{"chats":[{"n":1,']) expect(read(bad, ASKED)).toBe(undefined)
})
test('a running chat takes the question, asks the small model once and writes down the answer', async ($: any, on: any) => {
  const clock = mock.clock(on), f: Record<string, string> = { [ASK]: JSON.stringify({ v: 1, ...ASKED }) }, calls = world(on, f, () => reply('{"chats":[{"n":1,"project":"Buoy"},{"n":4,"project":"Buoy"}]}'))
  await chat($, clock)
  expect(calls.length).toBe(1)
  expect([calls[0].model, calls[0].system, calls[0].prompt]).toEqual(['haiku', RULES, question(ASKED)])
  expect(f[ASK]).toBe(undefined)
  expect(JSON.parse(f[SAID]!)).toEqual({ at: ASKED.at, chats: { session_1: { project: 'Buoy' }, '0000-22': { project: null }, local_3: { project: 'Lantern' }, session_4: { project: 'Buoy' } } })
})
test('when the model gives nothing, that is written down too', async ($: any, on: any) => {
  const clock = mock.clock(on), f: Record<string, string> = { [ASK]: JSON.stringify(ASKED) }
  world(on, f, () => ({ isAnswered: false, reason: 'api-error', status: 429, error: 'rate_limit' }))
  await chat($, clock)
  expect(JSON.parse(f[SAID]!)).toEqual({ at: ASKED.at, failed: 'api-error' })
})
test('no question, no call. A damaged one is put away', async ($: any, on: any) => {
  const clock = mock.clock(on), f: Record<string, string> = {}, calls = world(on, f, () => reply('{}'))
  await chat($, clock)
  f[ASK] = '{"at": 12, "chats": ['
  for (let i = 0; i < 3; i++) { await clock.advance(5000); for (let n = 0; n < 40; n++) await Promise.resolve() }
  expect([calls.length, f[ASK], f[SAID]]).toEqual([0, undefined, undefined])
})
test('a chat without Projects leaves it to another one', async ($: any, on: any) => {
  const clock = mock.clock(on), f: Record<string, string> = { [ASK]: JSON.stringify(ASKED) }, calls = world(on, f, () => reply('{"chats":[]}'))
  await chat($, clock, 'Hello (without Projects)')
  expect([calls.length, f[ASK] !== undefined, f[SAID]]).toEqual([0, true, undefined])
})
