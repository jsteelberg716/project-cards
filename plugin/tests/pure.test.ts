import { expect, test } from 'claude-code/testing'

import * as B from '../hooks/board'
import * as P from '../hooks/pool'
import { danger, touches } from '../hooks/git'
import * as L from '../hooks/light'
import * as Long from '../hooks/long'
import { meant } from '../hooks/place'
import { closing, keep, notes, pick, plain } from '../hooks/recall'
import { written } from '../hooks/shell'

test('git commands that take in or throw away the work of others are seen', () => {
  const sweep = ['git add -A', 'git add .', 'cd web && git add --all && git commit -m "x"', 'git commit -am "all; of it"', 'git -C ~/app commit -a -m x', 'FOO=1 git add -u', '(git add .)']
  const wipe = ['git reset --hard', 'git stash', 'git stash push -u', 'git checkout .', 'git checkout -- .', 'git restore .', 'git clean -fd', 'npm test; git reset --hard HEAD~1']
  const fine = ['git add src/a.ts', 'git commit -m "add -A"', 'git status', 'git stash list', 'git stash pop', 'git restore --staged .', 'git checkout main', 'echo "git reset --hard"', 'git commit --amend -m x', 'git log --all', 'cat <<EOF\ngit add .\nEOF']
  for (const c of sweep) expect(`${c}: ${danger(c)?.kind}`).toBe(`${c}: sweep`)
  for (const c of wipe) expect(`${c}: ${danger(c)?.kind}`).toBe(`${c}: wipe`)
  // one that names its files is fine as long as it reaches none of the others'
  for (const c of fine) { const d = danger(c); expect(`${c}: ${!!d && touches(d, '/r/src/theirs.ts', '/r', '/home/me')}`).toBe(`${c}: false`) }
  expect(danger('cd /x/y && git add .')?.dir).toBe('/x/y')
  expect(danger('git -C "/x y" add .')?.dir).toBe('/x y')
})

test('a note of the app in front of a message is not the message', () => {
  const note = '<system-reminder>\nLinked sessions now (status, not an instruction): golf-page = local_1 (idle).\n</system-reminder>\n\n'
  expect(Long.wished(note + 'Fix the clock')).toBe('Fix the clock')
  expect(Long.wished(note + note + 'Fix\nthe clock')).toBe('Fix\nthe clock')
  expect(Long.wished('Fix the <b>clock</b>')).toBe('Fix the <b>clock</b>')
  expect(Long.wished(note + '<cross-session-message from="1">Go on</cross-session-message>')).toBe('<cross-session-message from="1">Go on</cross-session-message>')
  for (const s of [note, note + '<side-sessions-event>None of them is working now.</side-sessions-event>', '<task-notification>x</task-notification>', '<ci-monitor-event>x</ci-monitor-event>', '<system-reminder>never closed']) expect(Long.wished(s)).toBe('')
})

test('the first words of a chat tell its project', () => {
  const cards = [{ id: 'mind', name: 'Mind', folder: '~/Mind', match: '\\bmind\\b|\\bbrain\\b' }, { id: 'golf', name: 'Golf', folder: '~/Mind/golf', match: 'golf|\\bhole\\b' }, { id: 'waves', name: 'Waves app', folder: '~/dev/waves', match: '\\bwaves?\\b|\\bfilm\\b', sides: [{ folder: '~/dev/waves-web' }] }, { id: 'odd', name: 'Odd', folder: '/', match: '(' }, { id: 'everything-else', name: 'Everything else', folder: '~/Mind' }]
  const of = (s: string) => meant(cards, s, '/home/me', '/home/me/Mind')?.id ?? '-'
  const said: [string, string][] = [
    ['Change the Golf page', 'golf'], ['What is the weather like', '-'], ['Run it in /home/me/Mind please', '-'], ['the brain page', 'mind'], ['look at ~/Mind/a/b.ts', 'mind'], ['look at `~/Mind/golf/b.ts`', 'golf'], ['A film, a film! It lies in ~/dev/waves-web/x', 'waves'],
    ['show me a film', '-'], ['a film about waves', 'waves'], ['a film for Golf', 'golf'], ['Mind or Golf?', '-'], ['from ~/dev/waves/a to ~/Mind/golf/b', '-'], ['see /home/me/dev/wavesurf/x', '-'], ['Golf, as in ~/Mind/docs/x, the Golf page', 'golf'],
  ]
  for (const [s, id] of said) expect(`${s}: ${of(s)}`).toBe(`${s}: ${id}`)
  // a plain name has no match on its card: any chat could use that word. A pattern the stricter way of reading refuses is read the other way
  const app = [{ id: 'app', name: 'App', folder: '~/dev/app' }, { id: 'odd', name: 'Odd', folder: '~/dev/odd', match: '\\bodd\\-one\\b' }], to = (s: string) => meant(app, s, '/home/me', '/home/me/Mind')?.id ?? '-'
  expect([to('Make the app faster, the app is slow'), to('look at ~/dev/app/a.ts'), to('the odd-one, that odd-one')]).toEqual(['-', 'app', 'odd'])
})

test('the files a shell command names', () => {
  const of = (c: string) => written(c, '/w/app', '/home/me')
  expect(of("cat > src/a.ts <<'E'\nimport x from './b'\nE")).toEqual(['/w/app/src/a.ts'])
  expect(of("cd ~/dev/bar && python3 - <<'E'\ned('Sources/Reader.swift',[])\nopen(\"/home/me/x/My File.swift\",'w')\nE")).toEqual(['/w/app/Sources/Reader.swift', '/home/me/dev/bar/Sources/Reader.swift', '/home/me/x/My File.swift'])
  expect(of("sed -i '' 's/a/b/' ./x/../y.css")).toEqual(['/w/app/y.css'])
  expect(of('cd a; cd b && echo hi >> c.md')).toEqual(['/w/app/c.md', '/w/app/a/c.md', '/w/app/a/b/c.md'])
  expect(of('screencapture -x shot.png; echo 1 > /tmp/x.json; curl https://a.b/c.js > build/x.js; swift build | tail -3')).toEqual([])
  expect(written('echo 1 > a.ts; echo 2 > build/a.ts', '/w/build/app', '/home/me')).toEqual(['/w/build/app/a.ts'])
})

test('lists lose only what was left out', () => {
  const out: L.Extra[] = [{ id: 'figma', name: 'Figma', kind: 'plugin' }, { id: 'ads', name: 'Ads', kind: 'skills' }, { id: '2ee2-91cb', name: 'Notion', kind: 'connector' }]
  const skills = 'The following skills are available for use with the Skill tool:\n\n- figma:figma-use: Draws.\nMore on it.\n- figma-like: Stays.\n- ads: Goes.\n- ads-google (ads:google): Goes.\n- adsorb: Stays.\n- last: Stays - too.'
  expect(L.trim('skill_listing', skills, out)).toBe('The following skills are available for use with the Skill tool:\n\n- figma-like: Stays.\n- adsorb: Stays.\n- last: Stays - too.')
  const said = '# MCP Server Instructions\n\nThe following MCP servers have provided instructions:\n\n## 2ee2-91cb\nThis connector is named "Notion".\n\n## plugin:figma:figma\nDraw.\n\n## obsidian\nNotes.'
  expect(L.trim('mcp_instructions_delta', said, out)).toBe('# MCP Server Instructions\n\nThe following MCP servers have provided instructions:\n\n## obsidian\nNotes.')
  expect(L.trim('mcp_instructions_delta', said.replace('## obsidian\nNotes.', '').trim(), out)).toBe('')
  expect(L.serves(out[0]!, L.server('mcp__plugin_figma_figma__draw'))).toBe(true)
  expect(L.serves(out[2]!, L.server('mcp__2ee2-91cb__search'))).toBe(true)
  expect(L.serves(out[2]!, L.server('mcp__obsidian__search'))).toBe(false)
})

test('names of tools that were left out are not told again after a squeeze', () => {
  const out: L.Extra[] = [{ id: 'figma', name: 'Figma', kind: 'plugin' }, { id: '2ee2-91cb', name: 'Notion', kind: 'connector' }]
  const there = 'These tools are available through ToolSearch:\nCronCreate\nmcp__2ee2-91cb__search\nmcp__obsidian__search', gone = 'These tools are no longer available:\nmcp__plugin_figma_figma__draw\nmcp__2ee2-91cb__fetch'
  expect(L.trim('deferred_tools_delta', there + '\n\n' + gone, out)).toBe('These tools are available through ToolSearch:\nCronCreate\nmcp__obsidian__search')
  expect(L.trim('deferred_tools_delta', gone, out)).toBe('')
  expect(L.trim('deferred_tools_delta', there + '\n\n' + gone, [])).toBe(there + '\n\n' + gone)
  expect(L.trim('deferred_tools_delta', 'mcp__obsidian__search', out)).toBe('mcp__obsidian__search')
})

test('his words bring a connector back, look-alikes do not', () => {
  const mail: L.Extra = { id: '1', name: 'Gmail', kind: 'connector' }, vercel: L.Extra = { id: '2', name: 'Vercel', kind: 'connector' }, drive: L.Extra = { id: '3', name: 'Google Drive', kind: 'connector' }
  expect(L.named(mail, 'Look at my emails from today')).toBe(true)
  expect(L.named(mail, 'the mailbox view in src/email.ts')).toBe(false)
  expect(L.named(vercel, 'Deploy it')).toBe(true)
  expect(L.named(vercel, 'the undeployable part')).toBe(false)
  expect(L.named(drive, 'put it on Google Drive, please')).toBe(true)
})

test('old start-up notes go, new ones stay', () => {
  const t = 'Before.\n# $CMEM app 2026-12-24\n\n### Dec 7, 2026\nS1 old\n### Dec 9, 2026\nS2 old\n\nAccess 10k tokens via get_observations([IDs]) or mem-search skill.\nAfter.'
  expect(L.stale(t, Date.parse('2026-12-24'))).toBe('Before.\n\nAfter.')
  expect(L.stale(t, Date.parse('2026-12-12'))).toBe(t)
  expect(L.stale('No notes', 0)).toBe('No notes')
})

test('a board is read from anything, and tells what changed', () => {
  expect(B.parse('nonsense')).toEqual(B.blank())
  expect(B.parse('null')).toEqual(B.blank())
  const goal = (id: string, text: string, state: B.Goal['state'] = 'open', more: Partial<B.Goal> = {}): B.Goal => ({ id, text, state, made: 0, by: 'claude', ...more })
  const old: B.Board = { ...B.blank(), goals: [goal('a', 'The page opens'), goal('b', 'Tests pass', 'shown'), goal('c', 'It is fast')], asks: [{ id: 'r', text: 'Always ask first', made: 0 }] }
  const now: B.Board = { ...B.blank(), goals: [goal('a', 'The page opens', 'open', { back: 'Not on the phone' }), goal('b', 'Tests pass', 'done'), goal('d', 'It has sound')], rules: [{ id: 'r', text: 'Always ask first', made: 0 }] }
  const n = B.news(old, now, new Set(['d'])).join('\n')
  expect(n).toBe('the person sent back (a) "The page opens": Not on the phone\nthe person checked off "Tests pass"\ngoal taken off: "It is fast"\nnew rule: Always ask first')
  expect(B.news(now, now, new Set()).length).toBe(0)
  expect(B.find(now.goals, 'the page opens')?.id).toBe('a')
  expect(B.find(now.goals, 'zzz')).toBe(undefined)
})

test('a closing reply leaves notes, without keys', () => {
  expect(closing('All set.\n\n**Done**\n- The login page no longer freezes on old phones\n- ok\n\n**Left**\n- Send the new build to the testers')).toEqual(['The login page no longer freezes on old phones', 'Still open then: Send the new build to the testers'])
  expect(closing('The export now writes real CSV files, with a test for umlauts.\n\nMore text.')).toEqual(['The export now writes real CSV files, with a test for umlauts.'])
  expect(closing('Shall I go on with the second part of the plan now?')).toEqual([])
  expect(plain('**The** token is abcdefgh12345, ok')).toBe('The token is (left out), ok')
  expect(plain('uses sk-' + 'a'.repeat(20) + ' now')).toBe('uses (left out) now')
  const f = keep(keep(undefined, '2026-12-01', ['One is done now']), '2026-12-02', ['Two is done now', 'One is done now'])
  expect(f).toBe('2026-12-02 · Two is done now\n2026-12-02 · One is done now\n')
  expect(notes(f, 'done', 'x').length).toBe(2)
})

test('the page a chat starts from stays short', () => {
  const goals = Array.from({ length: 30 }, (_, i): B.Goal => ({ id: `g${i}`, text: `Goal ${i} ${'word '.repeat(80)}`, state: i < 5 ? 'done' : 'open', made: 0, by: 'you' }))
  const rules = Array.from({ length: 40 }, (_, i): B.Rule => ({ id: `r${i}`, text: `Rule ${i} ${'word '.repeat(80)}`, made: 0 }))
  const t = B.page({ name: 'App', project: 'app', board: { ...B.blank(), goals, rules }, parts: [], others: [], titles: {}, out: [], notes: true, rest: false, now: 0 })
  expect(t.length < 9000).toBe(true)
  expect(B.page({ name: 'App', project: 'app', board: B.blank(), parts: [], others: [], titles: {}, out: [], notes: false, rest: false, now: 0 }).length < 900).toBe(true)
})

test('notes that fit come first', () => {
  const n = notes('2026-12-01 · The login froze because of the listener in Login.swift\n2026-01-01 · The login page is blue\nno date\n2026-12-02 · Payments use StoreKit', 'fixes', 'app')
  expect(n.length).toBe(3)
  expect(pick(n, 'why did the login page freeze listener', 5, Date.parse('2026-12-24'))[0]?.text).toBe('The login froze because of the listener in Login.swift')
  expect(pick(n, 'rocket', 5, 0).length).toBe(0)
})

test('the pool knows what a request sounds like, and stays out of what should be different', () => {
  const p = (id: string): B.Part => ({ id, name: id, what: '', project: 'a', files: [], made: 0 }), l = [p('menu'), p('voice')], is = { menu: { when: ['circle color', 'plus menu'] }, voice: { when: ['voice memo'] } }
  const f = (t: string) => P.fits(l, is, t).map(x => x.id)
  expect(f('There is a little circle on the left. When you press the circle, a few colors pop up')).toEqual(['menu'])
  expect(f('Let people send voice memos')).toEqual(['voice'])
  expect(f('Make the circle bigger. The colors are off.')).toEqual([])
  expect(f('Voice memos, but build them from scratch')).toEqual([])
  expect(f('A circle with colors, completely different from my other apps')).toEqual([])
  expect(P.fits(l, {}, 'voice memo').length).toBe(0)
})
test('nothing of one project, and no key, gets into a piece for all', () => {
  expect(P.leftover('struct FieldNotesMenu {}', 'Field Notes')).toBe('the name Field Notes')
  expect(P.leftover('let k = "eyJ' + 'a'.repeat(30) + '.' + 'b'.repeat(30) + '"', 'App')).toBe('a key or a password')
  expect(P.leftover('struct FloatingMenu {}', 'Field Notes')).toBe(undefined)
})

test('a chat gets light when it is long, sooner when it has to be read anew anyway', () => {
  const d = (n: number, w: number, c: boolean) => Long.due(n * 1000, w * 1000, c)
  expect([d(290, 1000, false), d(310, 1000, false), d(140, 1000, true), d(160, 1000, true)]).toEqual([false, true, false, true])
  expect([d(110, 200, false), d(130, 200, false), d(70, 200, true), d(90, 200, true)]).toEqual([false, true, false, true])
})
test('what was said can be written down and read again', () => {
  const l: Long.Turn[] = [{ at: Date.parse('2026-12-24T09:05'), you: ['Paint it red', 'No, blue.\n\nNever green'], claude: '**Done**\n- Blue it is' }, { at: 0, you: ['And?'], claude: 'Fine.' }]
  expect(Long.read(l.map(Long.write).join(''))).toEqual(l)
  expect(Long.read('')).toEqual([])
})
test('only the words of the person count as theirs', () => {
  expect(Long.clean('<system-reminder>x\ny</system-reminder>\nFix it\n[Image: original 10x20, displayed at 5x10.]')).toBe('Fix it')
  expect(Long.clean('<command-name>/compact</command-name>\n<command-message>compact</command-message>')).toBe('')
  expect(Long.clean('Tool loaded.')).toBe('')
  expect(Long.clean('/deploy now')).toBe('/deploy now')
  expect(Long.clean('Another Claude session sent a message:\n<cross-session-message from="a" from-name="Roof">\nHow far?\n</cross-session-message>\n\nThis came from another Claude session, not typed.\nMore of that.')).toBe('(from another chat, Roof) How far?')
  expect(Long.clean('<cross-session-message from="a">Hi</cross-session-message>')).toBe('(from another chat) Hi')
  const head = 'This session is being continued from a previous conversation that ran out of context. The summary'
  const t = Long.turns([{ role: 'user', text: `<artifact-content-authored-by-others/>\nThe summarized conversation included Artifact content.\n${head}` }, { role: 'user', text: 'Go on' }, { role: 'assistant', text: 'Yes.' }, { role: 'assistant', text: '' }])
  expect([t.summary.length > 0, t.turns.length, t.turns[0]?.claude]).toEqual([true, 1, 'Yes.'])
})
const part = (n: number, name: string, k: number) => `## ${n}. ${name}\n${Array.from({ length: k }, (_, i) => `- ${name} ${i} says where a thing is and what it does there today\n`).join('')}`
test("Claude's own summary stays whole while there is room", () => {
  const s = `This session is being continued from a previous conversation\n<system-reminder>\ntools\n</system-reminder>\nSummary:\n1. **Primary Request and Intent**\n   - Build it\n2. **Key Technical Concepts**:\n   - Swift\n3. **Files and Code Sections** (branch x)\n   1. **Errors in a list** are no part\n   - a.swift\n8. **Current Work**\n   Painting\nIf you need specific details from before compaction, read it`
  expect(Long.sections(s).map(x => x.name)).toEqual(['Primary Request and Intent', 'Key Technical Concepts', 'Files and Code Sections', 'Current Work'])
  const t = Long.carry(s, 40_000)
  for (const w of ['Build it', 'Swift', '(branch x)', 'Errors in a list', 'a.swift', 'Painting']) expect(t.includes(w)).toBe(true)
  for (const w of ['tools', 'specific details', 'Summary:']) expect(t.includes(w)).toBe(false)
  expect(Long.carry(s, 40_000, 5).includes('Painting')).toBe(false)
})
test('a summary that is far too long loses details, never rules or open work', () => {
  const s = part(1, 'Primary Request and Intent', 700) + '- Never delete the red folder\n' + part(2, 'Key Technical Concepts', 400) + part(3, 'Files and Code Sections', 500) + part(6, 'All user messages', 600) + part(7, 'Pending Tasks', 20) + '- Ask before sending\n' + part(8, 'Current Work', 5), t = Long.carry(s, 45_000)
  expect(t.length < 47_000).toBe(true)
  for (const w of ['Never delete the red folder', 'Ask before sending', 'Pending Tasks 19', 'Current Work 4', 'lines left out here']) expect(t.includes(w)).toBe(true)
  expect(t.includes('All user messages 3')).toBe(false)
})
const use = (tool: string, input: Record<string, unknown>, isError = false) => ({ role: 'assistant' as const, text: '', toolUses: [{ tool_use_id: 'x', tool, input, isError }] })
test('the last steps and the open list are told in a few words', () => {
  const l = [use('Bash', { command: 'old' }), { role: 'user' as const, text: 'Go', toolUses: [] }, use('Bash', { command: 'npm test', description: 'Run the tests' }, true), use('Read', { file_path: '/a/b.ts' }), use('Edit', { file_path: '/a/b.ts' }), use('Edit', { file_path: '/a/b.ts' }), use('WebSearch', { query: 'colors' })]
  expect(Long.steps(l as never)).toEqual(['Run the tests (failed)', 'Changed b.ts', 'Searched the web: colors'])
  const plan = use('mcp__ccd_turn__update_plan', { items: [{ content: 'One', status: 'in_progress' }, { content: 'Two', status: 'pending' }, { content: 'Three', status: 'pending' }] }), next = use('mcp__ccd_turn__update_plan', { advance: true })
  expect(Long.tasks([plan, next] as never)).toEqual(['- done: One', '- begun: Two', '- open: Three'])
  expect(Long.tasks([plan, next, next] as never)).toEqual([])
})
test('the notes of a long chat keep the beginning, the rules and the end', () => {
  const turns: Long.Turn[] = Array.from({ length: 300 }, (_, i) => ({ at: 1_790_000_000_000 + i * 3_600_000, you: [`Message ${i} ${'about the wall '.repeat(20)}`], claude: `**Done**\n- Wall number ${i} is up and painted` }))
  const t = Long.page({ turns, summary: '', files: ['a.ts'], folder: '/said', log: '/log' })
  expect(t.length < 40_000).toBe(true)
  for (const w of ['Message 0 ', 'more in between', 'Message 299 ', 'Wall number 299', '- a.ts', '/said', 'do "recall"']) expect(t.includes(w)).toBe(true)
  expect(Long.fits(turns, 'wall number 142 painted', 3, 1_790_000_000_000).some(x => x.includes('Wall number 142 '))).toBe(true)
})
test('the notes never get longer than what arrives whole', () => {
  const long = 'Never do that again, and look at the wall. '.repeat(400), turns: Long.Turn[] = Array.from({ length: 60 }, (_, i) => ({ at: 1_790_000_000_000 + i * 3_600_000, you: Array.from({ length: i > 55 ? 45 : 3 }, (_, k) => `No ${k}. ${long}`), claude: long }))
  const t = Long.page({ turns, summary: part(1, 'Primary Request and Intent', 900) + part(2, 'Key Technical Concepts', 900) + part(7, 'Pending Tasks', 400), files: Array.from({ length: 80 }, (_, i) => `${'folder/'.repeat(30)}${i}.ts`), folder: '/said', log: '/log', steps: Array.from({ length: 80 }, () => 'step '.repeat(20)), tasks: [], runs: [] })
  expect(t.length < 85_000).toBe(true)
  for (const w of ['Pending Tasks 0 ', 'No 44. ', 'To look things up']) expect(t.includes(w)).toBe(true)
})
test('long texts of skills are only named', () => {
  const t = Long.skills('The following skills were invoked\n\n### Skill: small\nDo this\n\n### Skill: large\n' + 'Rule. '.repeat(1200))
  expect([t.includes('Do this'), t.includes('Rule.'), t.includes('Skills used earlier in this chat: large')]).toEqual([true, false, true])
})

test('what stays when a chat is made light inside an answer', () => {
  const you = { role: 'user' as const, toolUses: [] }, claude = { role: 'assistant' as const, toolUses: [] }
  const asks = (...l: string[]) => ({ role: 'assistant' as const, toolUses: l.map(tool_use_id => ({ tool_use_id })) }), tells = (...l: string[]) => ({ role: 'user' as const, toolUses: [], toolResults: l.map(tool_use_id => ({ tool_use_id, text: 'x', isError: false })) }) as never
  expect(Long.stays([you, claude, you], false)).toBe(2)
  expect(Long.stays([you, claude, you, you], false)).toBe(2)
  expect(Long.stays([you, claude, you, claude], false)).toBe(3)          // the newest one is of another chat: it hangs on to Claude's last answer
  expect(Long.stays([you, claude, you, claude, you], true)).toBe(3)          // one of the newest is not in the list
  expect(Long.stays([you, asks('a'), asks('b'), tells('a'), tells('b')], false)).toBe(1)          // stopped in the middle: every answer keeps its call
  expect(Long.stays([you, asks('a'), tells('a'), asks('b'), tells('b')], false)).toBe(3)
  expect(Long.stays([you], true)).toBe(-1)
  expect(Long.unanswered([you, claude])).toBe(2)
})
