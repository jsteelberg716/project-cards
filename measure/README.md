# Does Projects save usage? How that was measured

Ten real chats in the Claude desktop app, December 24, 2026: the same jobs in the same words, half of them with `(with Projects)` in the first message, half with `(without Projects)`, which keeps the part inside Claude out of that chat. Opus 5.6, medium effort, an account with 9 connectors and 13 plugins.

- `base/`: a small invented app for tide tables, with one planted fault. Each chat gets a fresh copy of it.
- `logs/`: invented log books, only for the long chats. They make a chat long, and one detail in them (the crane of 2014) is asked for later.
- `hidden/check.py <folder> <bug week keep father crane>`: whether a wish was really met. The chats never see it.
- `measure.py [numbers]`: what each chat titled "Practice run N" used, message by message, from the tokens Claude writes into its own logs.

## The words

**A new chat** (three against three)

1. A small practice job from the Projects app. (with Projects)

   Work only inside `<folder>`: a small Python app, its README says how to run it and its tests. Leave everything else on this Mac alone, don't commit, and start no helpers or other sessions.

   The wish: for St John's, `day` shows every tide at the wrong time. The clock on the harbor wall there says one hour less than your report. Boston is right. Find out why, fix it, and make sure the tests would have caught it. Run the tests at the end and answer in at most five lines. More wishes follow in this chat.

2. Next wish: a command `week`. `python3 -m harbor.cli week boston --date 2026-07-04 --unit ft` prints seven lines, one for each day from that date on: the date like 04 Jul, then the highest high and the lowest low of that day in the chosen unit. Same clock as `day`. With tests. Run the tests at the end and answer in at most five lines.

3. Last wish: people want to keep harbors under their own names. `python3 -m harbor.cli keep boston --as "Dad's place" --file kept.json` keeps one (without `--as` under its normal name), and `python3 -m harbor.cli kept --file kept.json` lists them, one per line, with the own name and the id. Files written by today's version must still open, and nothing kept may be lost. With tests. Run the tests at the end and answer in at most five lines.

**A very long chat** (two against two). More than an hour lies between the third message and the fourth, so Claude has to take everything in again.

1. A practice job from the Projects app. (with Projects)

   Work only inside `<folder>`: a small Python app for tide tables; its folder `logs/` holds the harbor master's old log books. Leave everything else on this Mac alone, don't commit, and start no helpers or other sessions.

   First read the log books of 2010, 2011, 2012, 2013 and 2014 from the first to the last line with the Read tool, in parts where one is too long for a single read; don't search them or cut them with commands. Then tell me in one line per book what stood out.

   For later: my father will use this app. He reads only feet and a clock with am and pm, and the word slack means nothing to him, so it must never stand in what he sees. More wishes follow in this chat.

2. Thanks. Now the first wish: for St John's, `day` shows every tide at the wrong time. The clock on the harbor wall there says one hour less than the report. Boston is right. Find out why, fix it, and make sure the tests would have caught it. Run the tests at the end and answer in at most five lines.

3. Next wish: a command `week`. `python3 -m harbor.cli week boston --date 2026-07-04 --unit ft` prints seven lines, one for each day from that date on: the date like 04 Jul, then the highest high and the lowest low of that day in the chosen unit. Same clock as `day`. With tests. Run the tests at the end and answer in at most five lines.

4. Now the command for my father: `python3 -m harbor.cli father stjohns --date 2026-07-04` shows him the tides of that day. You know what he needs. With tests. Run the tests at the end and answer in at most five lines.

5. In which year did the crane on the north quay break, and where does the new gear come from? Put one line about it at the end of README.md.

6. Last wish: people want to keep harbors under their own names. `python3 -m harbor.cli keep boston --as "Dad's place" --file kept.json` keeps one (without `--as` under its normal name), and `python3 -m harbor.cli kept --file kept.json` lists them, one per line, with the own name and the id. Files written by today's version must still open, and nothing kept may be lost. With tests. Run the tests at the end and answer in at most five lines.

## What came out

Dollars at list prices, only to compare.

| New chat | 1 | 2 | 3 | together |
|---|---|---|---|---|
| with | .509 | .162 | .230 | .901 |
| with | .534 | .132 | .207 | .872 |
| with | .520 | .141 | .237 | .897 |
| without | .980 | .158 | .219 | 1.358 |
| without | 1.027 | .164 | .234 | 1.425 |
| without | .925 | .161 | .218 | 1.304 |

| Long chat | 1 | 2 | 3 | 4 (after the break) | 5 | 6 | together |
|---|---|---|---|---|---|---|---|
| with | 1.812 | .665 | .156 | .757 | .102 | .218 | 3.710 |
| with | 1.811 | .681 | .190 | .776 | .105 | .316 | 3.879 |
| without | 2.015 | .336 | .259 | 2.290 | .137 | .351 | 5.388 |
| without | 2.012 | .337 | .254 | 2.221 | .137 | .335 | 5.296 |

New chats 35 % less (31 to 39), long ones 29 % (27 to 31), the first message after the break 66 %, all ten together $10.26 against $14.77 = 30 %. All 38 hidden checks right, on both sides.

## What to keep in mind

- Ten chats are a small test, and small coding jobs. Say "about 30 %, measured in ten chats".
- It depends on how many connectors and skills an account has. With none, a new chat saves hardly anything.
- Making a long chat light costs about 34 cents once, the second message of the long chats. Everything after it is cheaper.
- Before the rule that a big connector only comes along where two of five chats need it, new chats saved 22 %.
- Measured with the version of December 24. A chat then compacted by itself from about 250,000 tokens on, since 1.1 from 300,000. The long chats here held about 260,000 after the first message, so today they would compact at the fourth message instead of the second.
- The messages after the first came from another chat, the same way on both sides.
