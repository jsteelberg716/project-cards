# Projects

**Your projects, where Claude's list of chats used to be.**

**[Download for Mac](https://github.com/jsteelberg716/project-cards/releases/latest/download/Projects.dmg)**. Free, for macOS 26 and the Claude app. On Windows, on Linux or in the terminal, take [the part inside Claude](#install).
![Before and after: Claude's long list of chats turns into project cards and a page for each project](pictures/loop.gif)

You start a chat, then another, then thirty. The list only shows titles. Projects sorts them by what they are about, and gives everything one project needs a single place: what is live, what is left to do, what was decided, which chat waits for you.

It comes in two parts. Take one or both.

| | Projects for Mac | Projects inside Claude |
|---|---|---|
| What it is | An app that sits over the Claude app and turns its left side into cards | A plugin: every chat of a project shares one board |
| You see | Cards, a page for each project, one list of all that waits for you, usage by project | `/board`, a panel beside the chat |
| Claude itself | Stays as it is | Gets goals, your rules, notes from earlier chats and parts that already work, without the tools a project hardly uses |
| Runs on | macOS 26, in the Claude app | Mac, Windows and Linux: Claude Code in the desktop app and in the terminal |
| Price | Free | Free, open source |

## Install

**Inside Claude.** In the terminal, type this in a Claude Code chat:

```
/plugin install projects --marketplace jsteelberg716/project-cards
```

In the Claude app: **+**, then Plugins, then Add marketplace, type `jsteelberg716/project-cards` and add Projects from it. New chats have it. Try `/board`.

**For Mac.**
1. Download [Projects.dmg](https://github.com/jsteelberg716/project-cards/releases/latest/download/Projects.dmg), open it and drag Projects into Applications.
1. macOS says it can't check the app, because it isn't registered with Apple yet. Click Done, not Move to Trash. Then open System Settings, Privacy & Security, scroll down to Projects, click Open Anyway, confirm with Open Anyway and your Mac's password. That's once for each version.
2. Open it. It asks for one switch, Accessibility, because it has to see where Claude's window and buttons are, and press them for you. If some of your projects lie in Documents or on the Desktop, macOS asks once more whether it may look there.
3. It finds your projects by itself, from your own chats. Leave out what you don't want, and that's it.

A newer version later: drag it over the old one. macOS then asks for Open Anyway and the switch once more. If Projects is already on under Accessibility, that counts for the older version: click its name there, press −, and turn it on anew.
The app can put the part inside Claude in for you, so there is no need for both steps.

## What changes

### A page for each project
Its chats stand in the middle, sorted by topic, the one that waits for you on top. On the right is a bar made for that project: its site or its iPhone app, live, then its goals, its tools and its files. Click a name there and its part folds away, click again and it opens. Point at a spot in the live window and say what should change there.

![A project's page: its chats by topic, and on the right its live window, goals, tools and files](pictures/page.png)

### Done means shown
Say what you want. Claude writes it down as goals that can be checked. A goal only counts with proof: a new picture, or a test that passed after the last change. Then you check it off, or send it back with a word.

![Goals with proof](pictures/goals.png)

### One place for all that waits
Questions, finished goals, rules Claude suggests, replies you haven't read. From every project, in one list. A click answers, and the chat you are in stays in front of you. A chat that waits until you are done with something says so, with one button: I'm done.

![Waiting for you](pictures/waiting.png)

### The left side
Start a chat anywhere: it goes to the project you name in your first message, or to the one whose files it works on. The projects you work on these days are on top, quiet ones move away by themselves. Rest the pointer on a chat and it says what it is doing. Dark and light follow your Mac.

<img src="pictures/sides.png" width="560" alt="The left side in dark and light">

### Every chat you have, in one list
A chat from the Chat side stands in the same list as your code sessions, in its project, with the same moving dots while Claude answers. Those you started on another computer or in the cloud are there too, with a small sign behind the name.

### New work gets its own project
Once two chats are about something new, a card for it appears by itself, with both in it. One click takes it back, and it stays away.

### Back to what you wrote
In an open chat, open “Your messages” on the right. Click one and Claude's window goes there.

### Tell it once
Correct Claude, and it asks whether that should always hold: in this project, or in every one.

### Chats that know about each other
Two chats in one folder no longer undo each other's work. Each one knows which files the other is changing, and a `git add -A` or `git reset` that would sweep up the other's work is stopped once, with the reason.

### Long chats, compacted with one click or by themselves
At every step Claude reads the whole chat again, so a long one takes more of your plan for the same reply. Once a chat is long, a line over the message box tells you how much more it is, with a **Compact** button. A second later the chat goes on with a few pages of notes: same chat, same name, and no message about it. A very long one compacts by itself, so you don't have to think about it. Everything you scroll up to is still there, all that was said is kept as text on your Mac, and Claude looks it up when you ask.

![The line over the message box: how much more each reply takes, and a Compact button](pictures/compact.png)

### Nothing printed into your chat
Some add-ons that remember things for Claude print all their notes into the chat, at every start and every time it is shortened. Where Projects knows the add-on's own switch for that, one so far, it turns the printing off. Claude still gets the notes, and nothing is changed in your settings.

### New chats that know what the old ones did
What was done and decided is kept as short notes. A new chat starts with half a page and looks up the rest when it needs it. We asked 24 real questions about two old projects: with the notes Claude got 21 right, with one long summary fewer than 6.

### Lighter starts
Every connector and skill you ever added is read at the start of every chat. Projects looks at which ones a project really uses and leaves the rest out there. Name one, and it is back.

**What that saves, measured.** The same jobs in the same words, with and without Projects, in ten chats of a real Claude desktop app that has 9 connectors and 13 plugins (December 24, 2026, Opus 5.6). The cost comes from the tokens Claude itself reports, at list prices, only to compare. On a plan it is your limit that lasts longer.

| | without | with | less |
|---|---|---|---|
| A new chat, the first small job | $0.98 | $0.52 | 47 % |
| A new chat, three small jobs | $1.36 | $0.89 | 35 % |
| A very long chat, six messages, an hour's break in it | $5.34 | $3.79 | 29 % |
| The first message after that break | $2.26 | $0.77 | 66 % |
| **All ten chats together** | **$14.77** | **$10.26** | **30 %** |

Every job came out right on both sides, and both still knew what had been said at the very start. How much you save depends on how many connectors and skills you have: with none, a new chat costs about what it did before. Try it yourself: write `(without Projects)` in the first message of a chat and compare. The words, the invented app and the checks we used are in [measure](measure/README.md).

### Where your week went
How much is gone, whether it lasts, and which project and which chat took it. Plugins that run Claude by themselves in the background are named, too. On the Mac this was made on, one of them took a quarter of a day's use before anybody noticed.

<img src="pictures/usage.png" width="340" alt="Usage by project">

### Without the Mac app
`/board` opens the same goals, ideas and rules beside the chat, also in the terminal.

![The board in the terminal](pictures/board.png)

## Your data

It stays on your computer, in `~/.claude/project-cards`. There is no account and no counting. More in [PRIVACY.md](PRIVACY.md).

## Good to know

- The app changes nothing in Claude itself. It lies over the window and presses Claude's own buttons. If an update of Claude moves things around, it steps aside and says so.
- The Mac app speaks English. It knows the names of Claude's buttons in all 11 languages of the Claude app, but so far it was only used with the English one.
- To take the app off: its menu bar icon, Settings, Remove. It asks what should happen to your notes. The plugin goes with `/plugin uninstall projects`.
- Made and used on a Mac. On Windows the plugin passes all its tests, but it is new there. On Linux nobody has tried it yet. [Tell us](https://github.com/jsteelberg716/project-cards/issues) how it goes.
- The part inside Claude is open source, all of it is in [plugin](plugin). The Mac app is free, its own code isn't public yet.
- The pictures show invented projects, and a drawn window around them.

Made by Jack Steelberg. Not made, checked or paid for by Anthropic. Claude is a trademark of Anthropic.
