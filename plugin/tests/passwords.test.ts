import { expect, mock, test } from 'claude-code/testing'

import * as B from '../hooks/board'
import { outcome } from '../hooks/proof'
import { hide } from '../hooks/secret'

const HOME = '/home/a', DIR = HOME + '/.claude/project-cards', APP = HOME + '/shop', BOARD = DIR + '/boards/shop.json', BUSY = DIR + '/busy/', PW = 'Hunter2-pw', HOUR = 3_600_000
const plain = (p: string) => p.replace(/\\/g, '/').replace(/^[A-Za-z]:/, '')
/** A computer in memory. filter: what Claude's own filter does. */
function world(on: any, files: Record<string, string>, filter: (s: string) => unknown = s => ({ value: s }), ages: Record<string, number> = {}) {
  const v: Record<string, number> = {}
  files[DIR + '/folders.json'] = JSON.stringify({ [APP]: 'shop' })
  on('fs.read', (_: any, e: any) => { const p = plain(e.path); return files[p] === undefined ? { deny: 'no' } : { value: files[p] } })
  on('fs.stat', (_: any, e: any) => { const p = plain(e.path); return files[p] === undefined ? { deny: 'no' } : { value: { kind: 'file', size: 900, mtimeMs: ages[p] ?? 1, version: v[p] ?? 1 } } })
  on('fs.exists', (_: any, e: any) => ({ value: files[plain(e.path)] !== undefined }))
  on('fs.list', (_: any, e: any) => { const d = plain(e.path) + '/'; return { value: Object.keys(files).filter(p => p.startsWith(d) && !p.slice(d.length).includes('/')).map(p => ({ name: p.slice(d.length), kind: 'file', size: 900, mtimeMs: ages[p] ?? 0 })) } })
  on('fs.remove', (_: any, e: any) => { delete files[plain(e.path)]; return { value: undefined } })
  on('fs.write', (_: any, e: any) => { const p = plain(e.path), is = files[p] === undefined ? 0 : v[p] ?? 1; if (e.ifVersion !== undefined && e.ifVersion !== is) return { value: { isSet: false, version: is } }; files[p] = e.text; v[p] = is + 1; return { value: { isSet: true, version: is + 1 } } })
  on('env.get', (_: any, e: any) => ({ value: e.name === 'HOME' ? HOME : undefined }))
  on('session.id', () => ({ value: 'chat-1' })); on('session.cwd', () => ({ value: APP })); on('session.repo', () => ({ value: { root: APP } })); on('session.messages', () => ({ value: [] }))
  on('session.redact', (_: any, e: any) => filter(e.text)); on('session.usage', () => ({ deny: 'no' }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: APP + '\n', stderr: '' } }))
  on('ui.toast', () => ({ value: undefined })); on('ui.invalidate', () => ({ value: undefined }))
  on('classic.PostToolUse', () => ({})); on('classic.PostToolUseFailure', () => ({})); on('session.end', (_: any, e: any) => ({ sessionId: e.sessionId ?? 'chat-1' }))
  return files
}
const ask = async ($: any, a: Record<string, unknown>): Promise<string> => String((await $.tool.call({ tool: 'mcp__projects__project', ...a })).result)
const ran = ($: any, command: string, stdout = '') => $.classic.PostToolUse({ tool_name: 'Bash', tool_input: { command }, tool_response: { stdout, stderr: '', interrupted: false }, tool_use_id: 't' })
const failed = ($: any, command: string, error: string) => $.classic.PostToolUseFailure({ tool_name: 'Bash', tool_input: { command }, error, tool_use_id: 't' })
const goal = (more: Partial<B.Goal> = {}): B.Goal => ({ id: 'abc', text: 'It works', state: 'open', made: 1, by: 'claude', ...more })
const board = (g: B.Goal) => JSON.stringify({ ...B.blank(), goals: [g] })
const saved = async ($: any, f: Record<string, string>) => { await ask($, { do: 'prove', id: 'abc', command: 'nothing like it' }); await $.session.end({ reason: 'other', sessionId: 'chat-1' }); return f[BUSY + 'chat-1.json'] ?? '' }

test('no password stays in a command, however it is given', () => {
  const key = 'Ab3'.repeat(14)
  for (const c of [
    `PGPASSWORD=${PW} psql -h db`, `export DB_PASSWORD='${PW}'`, `MYSQL_PWD=${PW} mysql`, `STRIPE_KEY=${PW} npm test`, `DB_PASS="a ${PW} b" npm test`, `cat > .env <<E\nA=1\nAPI_TOKEN=${PW}\nE`, `echo '{"client_secret": "${PW}"}' > a.json`, `curl -d "{\\"password\\":\\"${PW}\\"}" https://a.b`, `curl -d 'user=me&password=${PW}' https://a.b`,
    `tool --password ${PW} run`, `tool --password="${PW}"`, `tool --api-key ${PW}`, `tool --auth-token=${PW}`, `aws configure set aws_secret_access_key ${PW}`, `npm config set //registry.npmjs.org/:_authToken=${PW}`,
    `curl -u me:${PW} https://a.b`, `curl --user "me:${PW}" https://a.b`, `sshpass -p ${PW} ssh a@b`, `sshpass -p '${PW}' ssh a@b`, `mysql -u root -p${PW} shop`, `mysqldump -uroot -p'${PW}' shop`, `redis-cli -h a -a ${PW} ping`, `zip -P ${PW} a.zip b`, `7z a -p${PW} a.7z b`, `docker login -u me -p ${PW} ghcr.io`, `openssl enc -pass pass:${PW} -in a`, `gh secret set NAME --body ${PW}`, `gh secret set NAME -b"${PW}"`,
    `echo ${PW} | sudo -S ls`, `echo "${PW}" | docker login -u me --password-stdin`, `printf ${PW} | gh secret set NAME`,
    `curl -H "Authorization: Bearer ${PW}" https://a.b`, `curl -H 'Authorization: Basic ${PW}'`, `curl -H "X-Api-Key: ${PW}"`, `curl -H 'Cookie: a=${PW}; b=2'`, `curl "https://a.b/c?x=1&key=${PW}"`, `psql postgres://me:${PW}@db/shop`, `psql "postgres://me:p@${PW}@db/shop"`, `git clone https://me:${PW}@github.com/a/b`,
  ]) { const h = hide(c); expect(`${h}${h.includes('Hunter2') || h.includes('-pw') ? '  STILL THERE' : ''}`).toBe(h); expect(hide(h)).toBe(h) }
  for (const s of ['ghp_' + 'a1'.repeat(18), 'sk-ant-' + 'a1'.repeat(18), 'AKIAIOSFODNN7ABCDEFG', key, `-----BEGIN OPENSSH PRIVATE KEY-----\n${key}\nabc\n-----END OPENSSH PRIVATE KEY-----`]) expect(hide(`run ${s} now`)).toBe('run *** now')
  expect(hide('git clone https://' + 'a1'.repeat(18) + '@github.com/a/b')).toBe('git clone https://***@github.com/a/b')
})
test('everything else in a command stays as it is', () => {
  for (const c of [
    'npm test', 'npm test -- --grep "wrong password"', 'cd web && npm run build | tail -5', 'npx vitest run src/auth/password.test.ts', 'npx playwright test tests/token-refresh.spec.ts', 'go test ./... -run TestToken', 'docker run -p 3000:3000 -u $UID:$GID a', 'mkdir -p a/b', 'curl http://localhost:3000/a@b', 'git commit -m "Reset the password by mail"', 'git show ' + 'a1'.repeat(10),
    'curl -H "Authorization: Bearer $TOKEN" https://a.b', 'PGPASSWORD="$PW" psql', 'mysql -p"$PW" shop', 'psql "postgres://me:${PW}@db/shop"', 'echo "$PW" | docker login -u me --password-stdin ghcr.io', 'tool --password "$PW" --verbose', 'echo done | tee a.log', 'ssh -p 2222 a@b', 'node --test tests/login.test.js', 'xcodebuild -scheme Shop -destination "platform=iOS Simulator,name=iPhone 16" test', 'cp a.ts /very/long/folder/withManyParts/andNumbers123/andMoreOfThem/inHere.ts',
  ]) expect(hide(c)).toBe(c)
  for (const s of ['Tests: 1 failed, 2 passed', 'Tests failed: 0, passed: 5', '100% tests passed, 0 tests failed out of 5', 'Tokens: 500 passed']) expect(hide(s)).toBe(s)
})
test('it stays quick, whatever it is given', () => {
  const at = Date.now()
  for (const s of ['a'.repeat(50_000), 'a1'.repeat(25_000), 'x-'.repeat(25_000), 'mysql '.repeat(8000), 'echo a '.repeat(7000), 'secret '.repeat(7000), 'a://'.repeat(12_000), ' --a'.repeat(12_000), '"'.repeat(50_000), 'login -p'.repeat(6000), 'cookie:'.repeat(7000)]) { const t = Date.now(); hide(s); const ms = Date.now() - t; expect(ms > 1500 ? `${s.slice(0, 12)} took ${ms}` : '').toBe('') }
  expect(Date.now() - at < 8000).toBe(true)
})
test('of an output only the line that says how it went is kept', () => {
  expect(outcome('security find-generic-password -w -s db', PW).tail).toBe('')
  expect(outcome('cat .env', 'all passed ' + PW).tail).toBe('')
  expect(outcome('npm run build', PW + '\nBuild succeeded').tail).toBe('Build succeeded')
})

test('what is written down of a chat holds no password, and its proof still counts', async ($: any, on: any) => {
  mock.clock(on)
  const f = world(on, { [BOARD]: board(goal()) }, s => ({ value: s.split('odd-one').join('[REDACTED]') })), c = `DB_PASSWORD=${PW} npm test -- odd-one`
  await ran($, c, `connected with password=${PW}: 4 passed`)
  await ran($, `vault read -field=x a`, PW)
  await failed($, `psql postgres://me:${PW}@db`, `FAILED password: ${PW}`)
  expect(await ask($, { do: 'prove', id: 'abc', command: c, text: `Ran with --password ${PW}` })).toMatch(/^Shown/)
  const b = await saved($, f)
  expect(JSON.parse(b).runs.map((r: any) => r.cmd)).toEqual(['DB_PASSWORD=*** npm test -- [REDACTED]', 'vault read -field=x a', 'psql postgres://me:***@db'])
  expect(B.parse(f[BOARD]).goals[0]!.proof!.what).toMatch(/npm test/)
  for (const [p, s] of Object.entries(f)) expect(s.includes('Hunter2') || s.includes('odd-one') ? p : '').toBe('')
})
test('a password right where a long command is cut goes too', async ($: any, on: any) => {
  mock.clock(on)
  const f = world(on, { [BOARD]: board(goal()) })
  await ran($, `npm test ${'a '.repeat(190)}ghp_${'a1'.repeat(18)}`, '1 passed')
  const b = await saved($, f)
  expect(JSON.parse(b).runs.length).toBe(1)
  expect(b.includes('ghp_')).toBe(false)
})
test('a command nobody could look through is not written down', async ($: any, on: any) => {
  mock.clock(on)
  const f = world(on, { [BOARD]: board(goal()) }, () => ({ deny: 'not now' }))
  await ran($, 'odd thing', '1 passed')
  expect(JSON.parse(await saved($, f)).runs.map((r: any) => [r.cmd, r.tail])).toEqual([['(left out)', '']])
})

test('what older versions wrote down is cleaned once, and nothing else is touched', async ($: any, on: any) => {
  const clock = mock.clock(on)
  await clock.set(100 * HOUR)
  const old = (chat: string, cmd: string, tail = '') => JSON.stringify({ chat, project: 'shop', root: APP, about: 'The menu', at: 50 * HOUR, files: { a: 1 }, page: '/p.md', later: 'unknown to us', runs: [{ cmd, at: 1, ok: true, tail }, { cmd: 'cat key', at: 1, ok: true, tail: PW }] })
  const was = { [BUSY + 'a.json']: old('a', `PGPASSWORD=${PW} npm test`, '3 passed'), [BUSY + 'clean.json']: JSON.stringify({ chat: 'clean', runs: [{ cmd: 'npm test', at: 1, ok: true, tail: '3 passed' }] }), [BUSY + 'bad.json']: `{"cmd":"${PW}`, [BOARD]: board(goal({ state: 'shown', proof: { kind: 'test', what: `PGPASSWORD=${PW} npm test · 3 passed`, at: 1 } })) }
  const f = world(on, { ...was })
  on('session.start', () => ({ cwd: APP })); on('tool.register', () => ({ value: undefined })); on('command.register', () => ({ value: undefined }))
  await $.session.start({ source: 'startup', cwd: APP })
  for (let i = 0; i < 20 && !f[DIR + '/washed.json'] && (f[BUSY + 'a.json']!.includes(PW) || f[BOARD]!.includes(PW)); i++) await ask($, { do: 'parts' })          // it is cleaned while the chat goes on
  const a = JSON.parse(f[BUSY + 'a.json']!)
  expect(a.runs.map((r: any) => [r.cmd, r.tail])).toEqual([['PGPASSWORD=*** npm test', '3 passed'], ['cat key', '']])
  expect([a.later, a.page, a.at, a.files]).toEqual(['unknown to us', '/p.md', 50 * HOUR, { a: 1 }])
  expect(B.parse(f[BOARD]).goals[0]!).toMatchObject({ id: 'abc', state: 'shown', proof: { kind: 'test', what: 'PGPASSWORD=*** npm test · 3 passed', at: 1 } })
  expect([f[BUSY + 'clean.json'], f[BUSY + 'bad.json']]).toEqual([was[BUSY + 'clean.json'], was[BUSY + 'bad.json']])
})
test('a chat picked up again does not write its old passwords back', async ($: any, on: any) => {
  mock.clock(on)
  const f = world(on, { [BOARD]: board(goal()), [BUSY + 'chat-1.json']: JSON.stringify({ chat: 'chat-1', at: 1, home: { id: 'shop', name: 'shop', folder: APP, rest: false }, runs: [{ cmd: `PGPASSWORD=${PW} npm test`, at: 1, ok: true, tail: '3 passed' }] }) })
  const b = await saved($, f)
  expect(JSON.parse(b).runs[0].cmd).toBe('PGPASSWORD=*** npm test')
})
