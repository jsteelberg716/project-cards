import { expect, mock, test } from 'claude-code/testing'

import * as B from '../hooks/board'
import { meddles } from '../hooks/ear'
import { danger, dirty, touches } from '../hooks/git'
import { acts, everywhere } from '../hooks/pane'
import * as P from '../hooks/pool'
import { hides, idles, outcome } from '../hooks/proof'
import { full, written } from '../hooks/shell'

const HOME = '/home/a', DIR = HOME + '/.claude/project-cards', APP = HOME + '/shop', BOARD = DIR + '/boards/shop.json', BUSY = DIR + '/busy/', DAY = 86_400_000
const plain = (p: string) => p.replace(/\\/g, '/').replace(/^[A-Za-z]:/, '')
type Odd = { unreadable?: string; locked?: string; ages?: Record<string, number>; status?: string; masks?: string; chat?: string; runs?: string[] }
/** A computer in memory. What a test wants to be odd about it is in `odd`. */
function world(on: any, more: Record<string, string>, odd: Odd = {}) {
  const files: Record<string, string> = { [DIR + '/folders.json']: JSON.stringify({ [APP]: 'shop' }), ...more }, v: Record<string, number> = {}
  const set = (p: string, t: string) => { files[p] = t; v[p] = (v[p] ?? 1) + 1; return v[p]! }
  on('fs.read', (_: any, e: any) => { const p = plain(e.path); return files[p] === undefined || odd.unreadable === p ? { deny: 'no' } : { value: files[p] } })
  on('fs.stat', (_: any, e: any) => { const p = plain(e.path); return files[p] === undefined ? { deny: 'no' } : { value: { kind: 'file', size: 900, mtimeMs: 1, version: v[p] ?? 1 } } })
  on('fs.exists', (_: any, e: any) => ({ value: files[plain(e.path)] !== undefined }))
  on('fs.list', (_: any, e: any) => { const d = plain(e.path) + '/'; return { value: Object.keys(files).filter(p => p.startsWith(d) && !p.slice(d.length).includes('/')).map(p => ({ name: p.slice(d.length), kind: 'file', size: 900, mtimeMs: odd.ages?.[p] ?? 0 })) } })
  on('fs.remove', (_: any, e: any) => { delete files[plain(e.path)]; return { value: undefined } })
  on('fs.write', (_: any, e: any) => { const p = plain(e.path), is = files[p] === undefined ? 0 : v[p] ?? 1; return odd.locked === p || e.ifVersion !== undefined && e.ifVersion !== is ? { value: { isSet: false, version: is } } : { value: { isSet: true, version: set(p, e.text) } } })
  on('env.get', (_: any, e: any) => ({ value: e.name === 'HOME' ? HOME : undefined }))
  on('session.id', () => ({ value: odd.chat ?? 'chat-1' })); on('session.cwd', () => ({ value: APP })); on('session.repo', () => ({ value: { root: APP } })); on('session.messages', () => ({ value: [] }))
  on('session.redact', (_: any, e: any) => ({ value: odd.masks ? e.text.split(odd.masks).join('[REDACTED]') : e.text })); on('session.usage', () => ({ deny: 'no' }))
  on('process.run', (_: any, e: any) => (odd.runs?.push(JSON.stringify(e)), { value: { exitCode: 0, stdout: JSON.stringify(e).includes('--porcelain') ? odd.status ?? '' : APP + '\n', stderr: '' } }))
  on('ui.toast', () => ({ value: undefined })); on('ui.invalidate', () => ({ value: undefined }))
  return files
}
const goal = (id: string, state: B.Goal['state'] = 'open', more: Partial<B.Goal> = {}): B.Goal => ({ id, text: 'Goal ' + id, state, made: 1, by: 'claude', ...more })
const board = (x: Partial<B.Board>) => JSON.stringify({ ...B.blank(), ...x })
const ask = async ($: any, a: Record<string, unknown>): Promise<string> => String((await $.tool.call({ tool: 'mcp__projects__project', ...a })).result)
const say = ($: any, text: string) => $.prompt.submit({ text, wait: false, origin: { kind: 'human' } })

// 1
test('a board that is damaged or cannot be read is never written over', async ($: any, on: any) => {
  mock.clock(on)
  const bad = '{"v":1,"goals":[{"id":"a","text":"Precious","state":"open"}],}', f = world(on, { [BOARD]: bad })
  expect(await ask($, { do: 'later', text: 'An idea' })).toMatch(/Nothing was written/)
  expect(f[BOARD]).toBe(bad)
  f[BOARD] = board({ goals: [goal('a')] })
  expect(await ask($, { do: 'later', text: 'An idea' })).toMatch(/On the later list \(1\)/)
  expect(B.parse(f[BOARD]).goals.length).toBe(1)
})
test('the same for one that is locked for a moment', async ($: any, on: any) => {
  mock.clock(on)
  const was = board({ goals: [goal('a')] }), f = world(on, { [BOARD]: was }, { unreadable: BOARD })
  expect(await ask($, { do: 'goal', text: 'It has sound' })).toMatch(/Nothing was written/)
  expect(f[BOARD]).toBe(was)
})
test('a board that is not there yet, or empty, is begun', async ($: any, on: any) => {
  mock.clock(on)
  const f = world(on, {})
  await ask($, { do: 'goal', text: 'It has sound' })
  expect(B.parse(f[BOARD]).goals.length).toBe(1)
  f[BOARD] = ''
  await ask($, { do: 'goal', text: 'It is fast' })
  expect(B.parse(f[BOARD]).goals.map(g => g.text)).toEqual(['It is fast'])
})

// 2
test('what a command proves', () => {
  const of = (c: string, out: string) => { const o = outcome(c, out); return o.bad ? 'bad' : o.weak ?? 'good' }
  const said: [string, string, string][] = [
    ['go test ./... | tail -5', '--- FAIL: TestLogin (0.00s)\nFAIL\tshop/login\t0.2s\nFAIL', 'bad'], ['go test ./... | tail -5', 'ok  \tshop/login\t0.2s', 'good'], ['go test ./...', 'ok  \tshop\t0.2s', 'good'],
    ['npx tsc --noEmit | head -5', "src/a.ts(3,1): error TS2322: Type 'x' is not assignable", 'bad'], ['npx tsc --noEmit | head -5', '', 'hidden'], ['npx tsc --noEmit', '', 'good'], ['npx tsc --noEmit || true', '', 'hidden'],
    ['echo "12 passed" && true', '12 passed', 'idle'], ['cat old.log | tail -1', '12 passed', 'idle'], ['cat old.log | grep passed', '12 passed', 'idle'], ['cd a; ls && pwd', 'ok', 'idle'],
    ['ctest', '100% tests passed, 0 tests failed out of 5', 'good'], ['ctest', '80% tests passed, 1 tests failed out of 5', 'bad'], ['gradle test', 'Tests failed: 0, passed: 5', 'good'], ['gradle test', 'Tests failed: 2, passed: 5', 'bad'],
    ['dotnet test | tail -3', 'Failed!  - Failed:     1, Passed:     2', 'bad'], ['dotnet test | tail -3', 'Passed!  - Failed:     0, Passed:     3', 'good'], ['npm test 2>&1 | tail -3', 'Tests: 1 failed, 2 passed', 'bad'], ['npm test 2>&1', 'Tests: 3 passed', 'good'],
    ['set -o pipefail; npm run build | tail -2', 'done in 2s', 'good'], ['npm run build | tail -2', 'done in 2s', 'hidden'], ['npm run build; echo ready', 'ready', 'hidden'], ['cd web && npm run build && echo ready', 'ready', 'good'], ['npm run build\n', 'done', 'good'],
    ['swift build 2>&1 | tail -3', 'Build complete! (2.31s)', 'good'], ['swift test | tail -1', 'Executed 5 tests, with 0 failures (0 unexpected) in 0.1 seconds', 'good'], ['swift test | tail -1', 'Executed 5 tests, with 1 failure (0 unexpected) in 0.1 seconds', 'bad'], ['xcodebuild -scheme A build | tail -2', '** BUILD SUCCEEDED **', 'good'], ['xcodebuild test | tail -5', '** TEST FAILED **', 'bad'], ['swift build | tail -1', "error: emit-module command failed with exit code 1", 'bad'],
    ['npm test', 'error: the wrong password is refused\n4 passed', 'good'], ['node --test', 'not ok 2 - adds', 'bad'], ['grep -q "x" a.txt', '', 'good'],
  ]
  for (const [c, out, is] of said) expect(`${c} > ${out}: ${of(c, out)}`).toBe(`${c} > ${out}: ${is}`)
  expect([idles('(cd web && npm test)'), idles("cat > a.sh <<'E'\nnpm test\nE"), hides('npm test | tee out.log'), hides('# first\nnpm test')]).toEqual([false, true, true, false])
})
test('a goal is shown only with a command that proves it', async ($: any, on: any) => {
  mock.clock(on)
  const f = world(on, { [BOARD]: board({ goals: [goal('abc')] }) })
  on('classic.PostToolUse', () => ({}))
  const ran = async (command: string, stdout: string) => { await $.classic.PostToolUse({ tool_name: 'Bash', tool_input: { command }, tool_response: { stdout, stderr: '', interrupted: false }, tool_use_id: 't' }); return ask($, { do: 'prove', id: 'abc', command }) }
  expect(await ran('go test ./... | tail -5', 'FAIL')).toMatch(/did not pass/)
  expect(await ran('echo "12 passed" && true', '12 passed')).toMatch(/checks nothing/)
  expect(await ran('npm run build | tail -2', 'done')).toMatch(/can't be seen/)
  expect(B.parse(f[BOARD]).goals[0]!.state).toBe('open')
  expect(await ran('npm test | tail -2', '3 passed')).toMatch(/^Shown/)
  expect(B.parse(f[BOARD]).goals[0]!.state).toBe('shown')
})

// 3
test('keys and passwords stay out of the pool, plain code does not', () => {
  const a = 'a1'.repeat(20)
  for (const s of ['AKIAIOSFODNN7ABCDEFG', 'ghp_' + a, 'github_pat_' + a, 'AIza' + a, 'xoxb-1234567890-abc', 'postgres://u:secretpw@db/x', 'password = "hunter2hunter2"', "const apiKey: string = 'q8w7e6r5t4'", '{"client_secret": "zx81-9f3k"}', 'STRIPE_KEY=abc123def456', '-----BEGIN RSA PRIVATE KEY-----']) expect(`${s}: ${P.leftover(s, 'App')}`).toBe(`${s}: a key or a password`)
  for (const s of ['let token = "color-primary"', 'password: "Password"', 'label: { password: "Passwort?" }', 'type="password"', 'autocomplete="current-password"', 'const key = process.env.API_KEY', 'API_KEY=process.env.KEY1', 'token = "${session1}"', 'password: "your-password1"', 'http://localhost:3000/a', 'MAX_TOKENS = 100000000', 'const url = `https://${user}:${pass}@host`']) expect(`${s}: ${P.leftover(s, 'App')}`).toBe(`${s}: undefined`)
})
test("what only Claude's own filter finds stays out too", async ($: any, on: any) => {
  mock.clock(on)
  const f = world(on, { [APP + '/m.ts']: 'const x = "odd-looking"' }, { masks: 'odd-looking' })
  expect(await ask($, { do: 'part', text: 'Menu', files: [APP + '/m.ts'], ready: true })).toMatch(/looks like a key/)
  expect(f[DIR + '/parts.json']).toBe(undefined)
})

// 4
test('what stands in the rules by hand stays there', () => {
  const mine = '# Mine\n\nAlways answer in German.\n\n- Tabs\n  - except yaml\n* Star\n'
  expect(everywhere(mine, 'New')).toBe(mine + '- New\n')
  expect(everywhere(mine, 'Tabs')).toBe(mine)
  expect(everywhere('Be short.', 'New')).toBe('Be short.\n\n- New\n')
})

// 5
test('a chat keeps what it needs to be picked up again', async ($: any, on: any) => {
  const clock = mock.clock(on)
  await clock.set(100 * DAY)
  const now = clock.now(), chat = (n: string, x = {}) => JSON.stringify({ chat: n, project: 'shop', root: APP, at: 1, files: {}, ...x })
  const ages = { [BUSY + 'week.json']: now - 7 * DAY, [BUSY + 'old.json']: now - 40 * DAY, [BUSY + 'notes.json']: now - 40 * DAY, [BUSY + 'apart.json']: now - 40 * DAY }
  const f = world(on, { [BUSY + 'week.json']: chat('week'), [BUSY + 'old.json']: chat('old'), [BUSY + 'notes.json']: chat('notes', { page: '/p.md' }), [BUSY + 'apart.json']: chat('apart', { apart: true }) }, { ages })
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))
  await say($, 'Hello there')
  expect(['week', 'old', 'notes', 'apart'].map(n => f[BUSY + n + '.json'] !== undefined)).toEqual([true, false, true, true])
})

// 6
test('a running chat hears of every change to the rules', () => {
  const r = (text: string, everywhere = false): B.Rule => ({ id: 'r', text, made: 0, everywhere }), none = new Set<string>(), b = (x: Partial<B.Board>) => ({ ...B.blank(), ...x })
  expect(B.news(b({ rules: [r('Use red')] }), b({}), none)).toEqual(['the person took off the rule "Use red", it no longer counts'])
  expect(B.news(b({ rules: [r('Use red')] }), b({ rules: [r('Use blue')] }), none)).toEqual(['a rule now reads: Use blue'])
  expect(B.news(b({ asks: [r('Use red', true)] }), b({}), none, '- Tabs')).toEqual(['the person does not want the rule "Use red"'])
  expect(B.news(b({ asks: [r('Use red', true)] }), b({}), none, '# Rules\n\n- Use red\n')).toEqual(['new rule, for every project: Use red'])
  const many = b({ goals: Array.from({ length: 20 }, (_, i) => goal('g' + i)) })
  expect(B.news(b({ rules: [r('Use red')] }), many, none).some(x => x.includes('Use red'))).toBe(true)
})
test('also when the chat writes to the board in between', async ($: any, on: any) => {
  mock.clock(on)
  const f = world(on, { [BOARD]: board({ rules: [{ id: 'r', text: 'Use red', made: 0 }] }) })
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))
  await say($, 'Hello there')
  f[BOARD] = board({})
  expect(await ask($, { do: 'later', text: 'An idea' })).toMatch(/took off the rule "Use red"/)
})

// 7
test('git commands that name what others changed are seen', () => {
  const hit = (c: string, file: string, at = '/r', home = '/home/me') => { const d = danger(c); return !!d && touches(d, file, full(d.dir ?? '.', at, home), home) }, t = '/r/src/theirs.ts'
  for (const c of ['git add src/', 'git add src', 'git add ./src', 'git add "src/*.ts"', 'git checkout -- src/theirs.ts', 'git checkout src/theirs.ts', 'git checkout HEAD~1 -- src', 'git restore src/theirs.ts', 'git restore -s HEAD~2 src', 'git restore -SW src', 'git switch --discard-changes main', 'git switch -f main', 'git rm -rf src', 'cd src && git restore theirs.ts', 'cd .. && cd r/src && git checkout -- .', 'git add a.ts && git restore src']) expect(`${c}: ${hit(c, t)}`).toBe(`${c}: true`)
  for (const c of ['git add src/theirs.ts', 'git add src/mine.ts', 'git add srcs', 'git add -n src', 'git checkout main', 'git checkout -b src', 'git restore --staged src', 'git restore -S src', 'git restore src/mine.ts', 'git rm src/theirs.ts', 'git rm --cached -rf src', 'git switch main', 'git commit -m "git add src"']) expect(`${c}: ${hit(c, t)}`).toBe(`${c}: false`)
  expect(danger('cd web && cd src && git add .')?.dir).toBe('web/src')
  expect(hit('git restore "my file.ts"', '/r/my file.ts')).toBe(true)
  expect(hit('git restore src', 'C:/r/src/theirs.ts', 'C:\\r', 'C:\\Users\\me')).toBe(true)
  expect(hit('git -C /c/r restore src', 'C:/r/src/theirs.ts', 'D:\\x', 'C:\\Users\\me')).toBe(true)
  expect(dirty(' M a b.ts\0?? größe.ts\0R  new.ts\0old.ts\0')).toEqual(['a b.ts', 'größe.ts', 'new.ts', 'old.ts'])
  expect(written('echo 1 > src/a.ts; echo 2 > "C:\\r\\b.ts"', 'C:\\r', 'C:\\Users\\me')).toEqual(['C:/r/b.ts', 'C:/r/src/a.ts'].sort((a, b) => (a.includes('src') ? -1 : 1)))
})
test('a git command is stopped once, for a folder and for names in any language', async ($: any, on: any) => {
  mock.clock(on)
  world(on, { [BUSY + 'other.json']: JSON.stringify({ chat: 'other', project: 'shop', root: APP, about: 'The menu', at: 1, working: true, files: { [APP + '/src/größe.ts']: 1 } }) }, { status: '?? src/größe.ts\0' })
  on('classic.PreToolUse', () => ({})); on('classic.PostToolUse', () => ({}))
  let ran = 0
  on('tool.call', { tool: 'Bash' }, () => { ran += 1; return { result: { stdout: '', stderr: '', interrupted: false } } })
  const go = (command: string) => $.tool.call({ tool: 'Bash', command }).catch((e: Error) => e)
  expect(JSON.stringify(await go('git add src/'))).toMatch(/not committed yet/)
  expect(ran).toBe(0)
  await go('git add src/')
  expect(ran).toBe(1)
  await go('git add lib/')
  expect(ran).toBe(2)
})

// 8
test("only what goes to the person's answers is kept out", () => {
  const no = (call: Record<string, unknown>, cwd = APP) => meddles(call, cwd, HOME, DIR), sh = (command: string, cwd?: string) => no({ tool: 'Bash', command }, cwd)
  for (const c of ['echo x > ~/.claude/project-cards/answers/1.json', 'echo x > "$HOME/.claude/project-cards/ears/1.json"', 'cd ~/.claude/project-cards && echo x > answers/1.json', 'cd ~/.claude && cd project-cards; cd answers', 'cd ~/.claude/project-cards/answers && ls']) expect(`${c}: ${sh(c)}`).toBe(`${c}: true`)
  expect([sh('echo x > answers/1.json', DIR), sh('echo x > 1.json', DIR + '/answers'), no({ tool: 'Write', file_path: 'answers/1.json', content: '' }, DIR), no({ tool: 'Edit', file_path: DIR + '/boards/../answers/1.json' }), no({ tool: 'mcp__files__write', path: DIR + '/answers/1.json' })]).toEqual([true, true, true, true, true])
  expect([no({ tool: 'Write', file_path: 'README.md', content: 'a file in `~/.claude/project-cards/answers`, and answers' }), no({ tool: 'Read', file_path: DIR + '/answers/1.json' }), sh('echo x > answers/1.json'), sh('cat ~/.claude/project-cards/boards/shop.json'), no({ tool: 'Agent', prompt: 'Look at project-cards and its answers' }), sh('git add answers/', HOME + '/dev/project-cards')]).toEqual([false, false, false, false, false, false])
})

test('also through a name for that folder, and through any other tool that runs a command', () => {
  const no = (call: Record<string, unknown>) => meddles(call, APP, HOME, DIR), sh = (command: string) => no({ tool: 'Bash', command }), c = `echo x > ${DIR}/answers/1.json`
  for (const c of [`D=${DIR}; echo x > $D/answers/1.json`, `D=${DIR}\necho x > "\${D}/answers/1.json"`, `D="${DIR}" && cp a.json "$D"/ears/1.json`, `ls ${DIR}/{answers,ears}`]) expect(`${c}: ${sh(c)}`).toBe(`${c}: true`)
  expect([no({ tool: 'Monitor', command: c }), no({ tool: 'mcp__Desktop_Commander__start_process', command: c }), no({ tool: 'mcp__Desktop_Commander__interact_with_process', pid: 1, input: c }), no({ tool: 'mcp__terminal__run_in_terminal', command: c }), no({ tool: 'mcp__run__it', args: ['-c', c] })]).toEqual([true, true, true, true, true])
  expect([no({ tool: 'mcp__notes__write', text: `They lie in ${DIR}/answers` }), no({ tool: 'Skill', skill: 'x', args: `Look at ${DIR}/answers` }), sh('D=/tmp; ls $D/answers'), sh(`cat ${DIR}/boards/shop.json; ls $PWD/src`), no({ tool: 'mcp__Desktop_Commander__start_process', command: 'npm test' })]).toEqual([false, false, false, false, false])
})

// 9
test('checking off twice does not open a goal again', () => {
  const b = { ...B.blank(), goals: [goal('a', 'shown', { proof: { kind: 'test', what: 'x', at: 1 } })] }
  acts.check('a', 1)(b); acts.check('a', 2)(b)
  expect(b.goals[0]).toMatchObject({ state: 'done', done: 1 })
  acts.reopen('a')(b)
  expect(b.goals[0]!.state).toBe('shown')
  acts.reopen('a')(b)
  expect(b.goals[0]!.state).toBe('shown')
})
test('a part that could not be written down is not called kept', async ($: any, on: any) => {
  mock.clock(on)
  world(on, { [APP + '/m.ts']: 'x', [DIR + '/parts.json']: '{"parts":[]}' }, { locked: DIR + '/parts.json' })
  expect(await ask($, { do: 'part', text: 'Menu', files: [APP + '/m.ts'] })).toMatch(/^It was not kept/)
})
test('a message that was refused leaves no trace', async ($: any, on: any) => {
  mock.clock(on)
  const f = world(on, { [BOARD]: board({ goals: [goal('a')] }) }), got: string[] = []
  let refuse = true
  on('prompt.submit', (_: any, e: any) => { if (refuse) return { drop: 'not now' }; got.push(...(e.context ?? [])); return { text: e.text } })
  await say($, 'First words')
  expect(JSON.parse(f[BUSY + 'chat-1.json']!).working).toBe(false)
  refuse = false
  await say($, 'Second words')
  expect(JSON.parse(f[BUSY + 'chat-1.json']!).working).toBe(true)
  expect(got.some(s => s.includes('Goal a'))).toBe(true)          // the board comes with the first message that goes in
})

// On a Mac without Apple's developer tools the mere call of git makes macOS offer to install them.
for (const [name, more, wanted] of [['no', {}, 0], ['a', { [HOME + '/.git']: '' }, 1]] as const) test(`in a folder with ${name} git around it, git is called ${wanted} times at the start of a chat`, async ($: any, on: any) => {
  mock.clock(on)
  const runs: string[] = []; world(on, more, { chat: 'chat-git-' + name, runs })
  await ask($, { do: 'later', text: 'An idea' })
  expect(runs.filter(r => r.includes('rev-parse')).length).toBe(wanted)
})
