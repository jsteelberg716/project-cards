# Your data

Short version: it stays on your computer.

**What is kept, and where.** Everything is in `~/.claude/project-cards` on your own computer, as plain files you can read, change and delete:

- the list of your projects and their folders
- goals, ideas for later, rules, and pictures shown as proof
- short notes from your chats: what was done, what is open, what you asked for. Anything that looks like a key or a password is taken out before a note is written
- what was said in a chat that got very long, as text, one file for each day. Such a chat goes on with a few pages of notes, by itself or when you press Compact, and Claude looks up the rest there. Keys and passwords are taken out here too
- for a regular chat (the Chat side of the app): its name and one sentence of Claude's last answer, so the list can say where it stands
- an answer you click in the app, or a click on Compact, for the moment it takes to reach its chat. If that chat isn't running, until you go on in it
- which files a running chat changed, so another chat doesn't undo them
- the last 40 commands Claude ran in a chat, each with the line that said how it went, to tell whether a goal is proven. What looks like a key or a password is taken out first, though one in an unusual form can slip through. Once a chat hasn't been used for 30 days, the next chat that runs deletes its file. It stays longer if notes in it still wait or you wrote `(without Projects)` in that chat

Rules you want in every project are also written to `~/.claude/rules/projects.md`, where Claude Code looks for them.

**What is read.** The Mac app reads the logs Claude Code keeps on your computer, the names of your chats, the list of chats Claude keeps there for your whole account, so those from your other computers and the cloud show up too, the file names in your project folders, and the buttons and titles in Claude's window. In an open chat it also reads the short headings Claude puts over each message, to list your own messages and go to the one you click. It notices clicks, so its parts move along when you drag that window, and while one of its pages is open it takes Return and Esc, so your words reach the right chat. None of that is written down. It never opens Claude's sign-in, and it takes no pictures of your screen. If a project has an iPhone app, its page shows the Simulator, and the last picture of it is kept so it is there at once the next time.

**What is sent.** Nothing from the above, to nobody, except titles, to Claude, as the last point says. There is no account, no counting and no ads. The Mac app makes these calls and no others:

- once a day it asks GitHub whether there is a newer version
- it shows your own sites and dev servers when you open them on a project's page
- what you type in its small chat goes to Claude, through the Claude Code on your Mac and your own sign-in, like in any chat
- a chat that fits no project is sorted by its title. The app writes down the titles of such chats, the names of your projects and up to six chat titles of each, and the plugin asks Claude's small model where they belong, in a chat that is running, with your own sign-in. Nothing that was said in a chat is in it. Each chat is asked about once. Settings, "Chats find their project by themselves" turns it off

Without the Mac app the plugin makes no calls at all. It runs `git status` and `git rev-parse` in your project to see whether two chats changed the same files. After a shell command it looks at the date of the files that command names, not into them.

**How long.** Until you delete it. Settings, Remove takes the app off and asks what should happen to the notes. Without the app: delete the folder.

Questions: open an issue in this repository.
