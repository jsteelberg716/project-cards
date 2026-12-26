# Projects, the part inside Claude

One board for each project, shared by all its chats. Claude writes your wishes down as goals that can be checked, shows proof before it calls anything done, remembers what earlier chats did, compacts long chats with one click or by itself, and stops loading tools the project never uses. You see it all with `/board`.

## Install

```
/plugin install projects --marketplace jsteelberg716/project-cards
```

## Try it

1. "Build me a page that lists three products. Show me when it works." Claude writes goals, builds, tests, and shows a goal with the test that passed or a new picture. Open `/board` and press Check off, or Not yet and say why.
2. "Never use pop-ups in this project." Claude suggests it as a rule. Say Yes here, or In every project, on the board. Every later chat follows it.
3. "What did we decide about the prices last week?" Claude looks it up in the notes of earlier chats of this project.

More: "Put that on the later list." · "Do we already have a login that works somewhere?" · "Bring Figma back for this chat."

## What it does, exactly

- **Adds to a new chat** about 700 tokens: the project's goals, rules, ideas for later, and what other running chats are changing. After that only what changed.
- **Gives Claude one tool**, `project`, to write goals, show proof, suggest rules, keep parts that work, and look into the notes.
- **Keeps a pool** of finished pieces in `~/.claude/project-cards/pool`. A piece with nothing of one project in it is copied into the next app in one step, so Claude neither reads nor writes its code again, and it takes on that app's own look. When your words sound like a piece, Claude hears of it. Say "something different" or "from scratch" and it stays out. A file you have already is never written over, and nothing that looks like it holds a key or a password is kept.
- **Checks proof.** A picture has to be newer than the last change. A command has to have passed in this chat after the last change. `echo` and the like don't count, alone or in a row, and neither does a check whose failing something after it hides, such as `npm test | tail`, unless its output says it passed.
- **Leaves out** connectors and skills a project hasn't used in the last month, and big ones that fewer than two in five of its chats needed, only if you switched that on in Projects for Mac, which then writes the list to `~/.claude/project-cards/light.json`. Name one in a message and it is back. Nothing is switched off in your account.
- **Compacts long chats.** At every step Claude reads the whole chat, so a long one takes more of your plan for the same reply. Once that is half as much again, or the chat gets near the size at which it compacts by itself, a line over the message box says how much more it is, with a **Compact** button; close it, and it stays away until a reply takes another half more. A click takes about a second and costs nothing. While Claude works, it waits for the reply. Once a chat holds about 300,000 tokens (150,000 when you come back to it after a break), it happens by itself. The chat then goes on with a few pages of notes: Claude's own last summary, what you asked for and every limit you set, what was done, what is open, and the last exchanges word for word. Same chat, same name, everything above stays there to read. All that was said is kept as text in `~/.claude/project-cards/said`, keys and passwords taken out, and Claude looks it up there. It costs no extra request. It takes effect inside Claude's next answer, at the moment where Claude would shorten a chat itself, so until then Claude's own display still shows the old size: for that one answer the limit for it is lowered, then it is back where it was, and the chat shows no message about it. If you have switched Claude's own shortening off, it runs as `/compact` after a turn instead, with a line that says so. To let it happen only by a click, use Projects for Mac, or put `"long": false` into `~/.claude/project-cards/light.json`.
- **Keeps printouts out of the chat.** Some add-ons that remember things print all their notes into the chat, at its start and each time it is shortened. Where the add-on has a switch of its own for that, it is turned off inside the chat, unless you have set it yourself. So far one such switch is known: `CLAUDE_MEM_CONTEXT_SHOW_TERMINAL_OUTPUT`. Claude still gets the notes. Nothing is changed in the add-on or in your settings.
- **Sorts chats for Projects for Mac.** Some chats have nothing but a title, such as those from another computer. A running chat asks Claude's small model which project such titles belong to, or whether several are about something new. It sees titles and project names, nothing that was said, and each chat is asked about once. It counts as usage of the chat that asks, about 2,000 tokens of the smallest model.
- **Takes your answers from Projects for Mac.** A click on an answer there arrives in the chat as your message, through a file in `~/.claude/project-cards/answers`. It never answers a permission question.
- **Stops a git command once** when it would commit or throw away uncommitted work of another running chat, also when it names only a folder or a file, and says whose. Running it again goes through.
- **Stays out of a chat** when you write `(without Projects)` in it: nothing is added, left out or shortened there, and no notes are kept. `(with Projects)` brings it back. Good for comparing the two.
- **Keeps notes** when a turn changed or ran something: the lines of Claude's closing answer that say what got done and what is still open, as a file on your disk, with keys and passwords taken out. No profile of you. If Projects for Mac is there, it keeps the notes instead.
- **Writes down no passwords.** To tell whether a goal is proven, each chat remembers its last 40 commands and the line that said how each one went, in `~/.claude/project-cards/busy`. Keys and passwords are taken out before anything is written, and what older versions left there and on the boards is cleaned when a chat starts. It goes by what keys and passwords usually look like, so an unusual one can slip through. Claude Code's own log of a chat is not touched: it holds every command as it was.

## What it runs, reads and writes

It runs `git status` and `git rev-parse` in your project. If Projects for Mac is there, it lets that write down once what was said in a chat that is older than this part, from Claude's own log. After a shell command it looks at the date of the files the command names, to know which ones this chat changed. It reads and writes `~/.claude/project-cards`, and `~/.claude/rules/projects.md` for rules you want everywhere. It makes no network calls of its own and sends nothing anywhere. The only thing it asks a model is where chats belong, by their titles, for Projects for Mac, with your own Claude.

## If something is off

- The board says its file can't be read: it was damaged, by a slip while editing it by hand for instance. Nothing is written to it until it is right again, so nothing in it gets lost.
- The board is called Everything else: this chat was started in your home folder. Start it inside the project's folder. With Projects for Mac it is enough to name the project in the first message.
- A tool is missing: say its name, or "bring it back". To always have everything, delete `light.json`.
- Take it out: `/plugin uninstall projects`. The notes stay in `~/.claude/project-cards` until you delete them.

Needs a version of Claude Code that knows mods (2.1.355 was used to make it). Questions and problems: the issues of the repository this came from. MIT license.
