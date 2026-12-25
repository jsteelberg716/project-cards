import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import * as B from '../hooks/board'
import { everywhere, size, words } from '../hooks/pane'

const HOME = '/home/a', DIR = HOME + '/.claude/project-cards', APP = HOME + '/shop', BOARD = DIR + '/boards/shop.json'
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAyAAAAJYCAYAAACadoJwAAAA'          // the head of a picture, 800 by 600
/** On Windows the engine hands a path over as C:\\home\\a. */
const at0 = (p: string) => p.replace(/\\/g, '/').replace(/^[A-Za-z]:/, '')
/** A computer in memory: files with versions, one project folder, one chat. */
function world(on: On, files: Record<string, string>) {
  const v: Record<string, number> = {}, set = (p: string, t: string) => { files[p] = t; v[p] = (v[p] ?? 1) + 1; return v[p]! }
  on('fs.read', (_, e) => { const t = files[at0(e.path)]; return t === undefined ? { deny: 'not there' } : { value: e.as === 'bytes' ? { base64: t, size: t.length } : t } } )
  on('fs.stat', (_, e) => (files[at0(e.path)] === undefined ? { deny: 'not there' } : { value: { kind: 'file', size: 900, mtimeMs: 1, version: v[at0(e.path)] ?? 1 } }) as never)
  on('fs.exists', (_, e) => ({ value: files[at0(e.path)] !== undefined }))
  on('fs.list', () => ({ value: [] }))
  on('fs.write', (_, e) => { const p = at0(e.path); return (e.ifVersion !== undefined && e.ifVersion !== (files[p] === undefined ? 0 : v[p] ?? 1) ? { value: { isSet: false, version: v[p] ?? 1 } } : { value: { isSet: true, version: set(p, e.text) } }) as never })
  on('env.get', (_, e) => ({ value: e.name === 'HOME' ? HOME : undefined }))
  on('session.id', () => ({ value: 'chat-1' }))
  on('session.cwd', () => ({ value: APP }))
  on('session.repo', () => ({ value: { root: APP } }) as never)
  on('session.messages', () => ({ value: [] }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: APP + '\n', stderr: '' } }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [] }))
  return files
}
const at = (n = 60) => ({ plugin: 'projects', component: 'Pane', requestId: 'board', props: { title: 'Board', isFocused: false, bodyColumns: n, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } }) as const
const goal = (id: string, text: string, state: B.Goal['state'], more: Partial<B.Goal> = {}): B.Goal => ({ id, text, state, made: 1, by: 'claude', ...more })
const board = (x: Partial<B.Board>) => JSON.stringify({ ...B.blank(), ...x })

test('the person checks off, sends back and adds goals', async ($, on) => {
  mock.clock(on)
  const f = world(on, { [DIR + '/folders.json']: JSON.stringify({ [APP]: 'shop' }), [BOARD]: board({ goals: [goal('a1', 'The shop opens', 'shown', { proof: { kind: 'test', what: '3 passed', at: 1 } }), goal('b2', 'It is fast', 'shown'), goal('c3', 'It has sound', 'open')] }) })
  const now = () => B.parse(f[BOARD]), ui = await $.ui.mount({ ...at(), surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /3 passed/ }))?.text).toBe('3 passed')
  await ui.press({ key: 'ok-a1' })
  expect(now().goals[0]!.state).toBe('done')
  await ui.press({ key: 'no-b2' })
  await ui.input({ key: 'why-b2', text: ' Not on the phone ' })
  expect(now().goals[1]).toMatchObject({ state: 'open', back: 'Not on the phone' })
  await ui.input({ key: 'goal-3', text: 'It works offline' })
  expect(now().goals[3]).toMatchObject({ text: 'It works offline', state: 'open', by: 'you' })
  await ui.press({ key: 'off-c3' })
  expect(now().goals.map(g => g.text)).toEqual(['The shop opens', 'It is fast', 'It works offline'])
  await ui.press({ key: 'undo-a1' })
  expect(now().goals[0]!.state).toBe('shown')
  await ui.unmount()
})

test('rules wait for a yes, ideas for their turn', async ($, on) => {
  mock.clock(on)
  const f = world(on, { [DIR + '/folders.json']: JSON.stringify({ [APP]: 'shop' }), [BOARD]: board({ asks: [{ id: 'r1', text: 'Metric units only', made: 1 }, { id: 'r2', text: 'Never use red', made: 1, everywhere: true }, { id: 'r3', text: 'No', made: 1 }], later: [{ id: 'i1', text: 'Dark mode', made: 1 }] }) })
  const now = () => B.parse(f[BOARD]), ui = await $.ui.mount({ ...at(), surface: 'desktop' })
  await ui.press({ key: 'yes-r1' })
  await ui.press({ key: 'all-r2' })
  await ui.press({ key: 'nay-r3' })
  expect(now().asks).toEqual([])
  expect(now().rules.map(r => r.text)).toEqual(['Metric units only'])
  expect(f[HOME + '/.claude/rules/projects.md']).toBe('# Rules for every project\n\n- Never use red\n')
  await ui.press({ key: 'tab-later' })
  await ui.press({ key: 'take-i1' })
  expect(now().later).toEqual([])
  expect(now().goals[0]).toMatchObject({ text: 'Dark mode', by: 'you' })
  await ui.unmount()
})

test('it draws on every surface, empty and broken files too', async ($, on) => {
  mock.clock(on)
  const f = world(on, { [DIR + '/folders.json']: JSON.stringify({ [APP]: 'shop' }), '/p.png': PNG })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const)
    for (const b of [undefined, '{ "goals": 3', board({ goals: [goal('a', 'All of it', 'done')] }), board({ goals: [goal('a', 'Seen', 'shown', { proof: { kind: 'picture', what: 'The start page', path: '/p.png', at: 1 } })], rules: [{ id: 'u', text: 'Ask first', made: 1 }], later: [{ id: 'l', text: 'More', made: 1 }] })]) {
      if (b === undefined) delete f[BOARD]; else f[BOARD] = b
      const ui = await $.ui.mount({ ...at(), surface })
      for (const t of ['later', 'shared', 'goals']) { await ui.press({ key: 'tab-' + t }); expect((await ui.find({ type: 'Text', text: /shop/ }))?.text).toBe('shop') }
      if (b?.includes('p.png') && surface === 'desktop') expect((await ui.findAll({ type: 'Image' })).length).toBe(1)
      await ui.unmount()
    }
})

test('small helpers', () => {
  expect(size(PNG)).toEqual({ w: 800, h: 600 })
  expect(size('bm8=')).toBe(undefined)
  expect(everywhere(undefined, 'One')).toBe('# Rules for every project\n\n- One\n')
  expect(everywhere('# Rules for every project\n\n- One\n', 'One')).toBe('# Rules for every project\n\n- One\n')
  expect(words('Shop', B.parse(board({ goals: [goal('a', 'It opens', 'done'), goal('b', 'It is fast', 'open', { back: 'no' })], later: [{ id: 'l', text: 'More', made: 1 }] })))).toBe('Shop: 1 of 2 goals checked off\n✓ It opens\n○ It is fast (sent back: no)\n\nLater:\n- More')
})
