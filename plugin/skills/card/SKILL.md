---
name: card
description: Keep a project's card right in Projects, the Mac app with the project cards. Use when a new app or folder gets started, when something can be opened or built somewhere new (simulator, website, Mac app, Xcode project), when the person wants something on a card or on a project's page, when a project should show something live, or when its brief no longer says where it stands.
---

# The card of a project

The app reads `~/.claude/project-cards/projects.json` again within 3 seconds of a change. Nothing to restart, nothing to build.

## A new project
The app adds a card by itself once a chat has worked in a new folder for a while. To have it at once:
```bash
/Applications/Projects.app/Contents/MacOS/Projects -add ~/Developer/new-app
```
It finds the name, picture, color, Xcode project and dev server by itself and says what it added. Then fix what it got wrong in `projects.json`, write the brief (below), and draw it a cover (below). Never add a card again that the person took off (`seen` in `layout.json`).

## After every change by hand
```bash
/Applications/Projects.app/Contents/MacOS/Projects -check
```
It says in plain words what is wrong (a missing path, a bad pattern, broken JSON). Leave only when it says "All good." While the list has a mistake in it, the app shows the last good one, which lies beside it as `projects.before.json`: compare with that when you can't see the mistake, and never put it back over what the person added since.

## One project
```json
{
  "id": "tidewater", "name": "Tidewater", "tint": "#4fb3c8", "folder": "~/Developer/tidewater",
  "match": "\\btidewater\\b",
  "cloud": "tidewater",
  "sides": [
    { "id": "ios", "name": "iPhone app", "glyph": "iphone", "note": "In the simulator", "open": "sim", "target": "<simulator id> <bundle id>", "match": "ios|iphone", "build": "~/Developer/tidewater/Tidewater.xcodeproj" },
    { "id": "site", "name": "Website", "glyph": "globe", "note": "On this Mac", "open": "dev", "target": "http://localhost:3000/", "command": "cd ~/Developer/tidewater/web && npm run dev" }
  ],
  "acts": [{ "name": "Send to TestFlight", "glyph": "paperplane", "ask": "Send the newest build to TestFlight." }],
  "assets": [{ "path": "~/Developer/tidewater", "only": null }]
}
```
- `match`: a search pattern for chat titles and first messages. Leave it out if the name is a word any chat could use ("App"). A chat that runs in `folder` belongs to the project anyway. `cloud`: the same for projects on claude.ai.
- `open` in a side: `url` (an address), `sim` ("simulator id, space, bundle id"; more than one with `;`), `app` (a path), `dev` (starts `command`, waits for the port in `target`), `folder`.
- `build`: the Xcode project. The Build button then builds and runs it in Xcode.
- `acts`: buttons on the card. `run` is a shell command that runs at once on a click. `ask` puts words in the project's newest chat for the person to send. `open` is an address or a file. Give `run` only to things that are safe to click by accident; anything that publishes, sends, pays or deletes gets `ask`.
- `topics`: how its chats are sorted on its page, `[{ "name": "Phone", "glyph": "iphone", "words": ["ios", "iphone", "/widgets? for ios/"] }]`. A word counts wherever it stands in a chat's title; between slashes it is a search pattern. Two to six, named the way the person speaks, for a project with more than eight chats. Without them the app sorts by what the titles share.
- `parts`: the order of the parts at the right of its page, such as `["goals", "window", "files"]`: `window`, `goals`, `tools`, `files`, `open`, `done`, `notes`. What isn't named follows after them. What the person moved or hid there wins over this.
- `glyph`: the name of an SF Symbol.
- Picture: `~/.claude/project-cards/icons/<id>.png`, square, 256 px.

## A cover
The picture at the top right of the project's page, `~/.claude/project-cards/covers/<project id>.png` (or .jpg). Without one the app shows the project's icon on its color, so a cover is only worth making when it says more than that. The app loads a new one by itself.
- 1280 x 800, edge to edge: the app rounds the corners. It is shown at about 380 x 240, so one thing, large, in the middle, with air around it.
- Drawn for the project, in the colors and shapes of its brand book: its mark, or the one thing it is about. Flat and clean. No words but a name that is part of the mark, no screenshot, film still or file that happens to lie in a folder, nobody else's logo or character.
- Draw it as SVG in a page and take the picture with a browser without a window. Look at it at 380 x 240 before you leave it there. An older cover is kept as `before-<file>`.

## A live view
A page made for the project can stand there in place of the cover: `~/.claude/project-cards/stages/<project id>.html` shows without any entry. `"stage"` on the project says otherwise: a page's file name, an address, or `"none"` for nothing. A website stands there only when the person picks it with a right click. A simulator never does: each one takes about a gigabyte of memory. It starts from Tools, when the person clicks it.

Make such a page only when something moving shows the project at its best: the character of an animation project, the tide of a tide app by the real clock. Pick the one thing the person would want to see first, and show it large.
- One file, everything in it. Pictures and films lie beside it or in the project's own folders; `<!-- root: public -->` in the first lines names the folder of the project that paths begin in. Nothing comes from the internet.
- The window is nearly a square: about 380 x 320 points, 300 x 250 on a small screen, and up to 1100 x 770 when the person makes it large. Fill it at any size, with the main thing in the middle and no words smaller than 12 points. The app rounds the corners; what lies around it follows the Mac's light or dark look.
- It starts by itself and goes on quietly. No intro, no title, no buttons, no sound, no flashing. Colors from the project's brand book.
- It moves with little work for the Mac (well under a tenth of one core), stops while `document.hidden`, and stands still with `prefers-reduced-motion`.
- No `filter` on a canvas or on anything that moves, neither CSS nor SVG: the Mac's web view leaves smears behind it. Soft edges and shadows are drawn, or made with WebGL.
- If it should notice the pointer: `window.stage = { pointer(x, y) {} }` is called with the place in the page, wherever on the screen the pointer is. Clicks arrive too, typing and the wheel don't.

Look at it at 380 x 320 and at 1100 x 770 before you leave it there.

## When the person wants their page changed
They can point at something in the window or write under it, and those words arrive in a chat like this one. Each part has one place it comes from:
- The window: `stage`, and the page in `stages/`. The app loads that page again by itself after the edit.
- Tools: `sides` and `acts`. Files: `assets` (`only` is a pattern of names to take), and `shelves`, the folders they are sorted into: `[{ "name": "Icons", "only": "icon" }]`.
- Goals, what is done, notes and rules: the project's board (the `project` tool), never by hand.
- The sentence at the top: the brief. "Still open" and "Done lately": the app reads them out of what the project's chats ended with. Topics: `topics`. The order of the parts: `parts`.
- Color, name and picture: `tint`, `name`, `icons/<id>.png`.

Change only what they asked for. If the page can't do it, say so in one sentence instead of building something beside it.

## The brief
`~/.claude/project-cards/<id>.md`. Every new chat of the project reads it first, so half a page at most, in plain words. The part headed `Where it stands` (up to four short lines) shows on the project's page. When a piece of work ends, change those lines so they are true now; don't add a history.

## Leave alone
- `layout.json` (the order, and what was quieted) and `assignments.json` (chats moved by hand).
- The other files there; the app writes them.
- A project's place in the bar. The most used ones come first by themselves, and cards can be dragged.
