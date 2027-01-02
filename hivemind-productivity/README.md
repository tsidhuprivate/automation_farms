# hivemind

The productivity page.

- **Name:** hivemind
- **Subname:** productivity, shown in the accent color
- **Logo:** bee, drawn by `assets/bee-logo.js`
- **Accent color:** yellow, `#dc9c00`, set as `--accent` for `.hivemind` in `assets/page.css`
- **Ground:** a bee flies across above the dirt now and then, drawn by `assets/hivemind_ground.js`

## Three pages

Between the header and the ground are three pages side by side. It opens on the middle one.

- **Left:** blank for now
- **Middle:** the robot beekeeper from the torso up, drawn by `assets/robot_beekeeper.js`
- **Right:** the typing area

Swipe to move between them, with a finger or with two fingers on a trackpad, or click the
dots under the header. The header and the ground stay put. `pages.js` runs this.

## Typing area

The whole right page is one place to type, with nothing drawn around
it. Markdown is formatted as you type, all in Helvetica: headings, bold, italic,
strikethrough, code, links, quotes, lists and divider lines. The Markdown symbols show only
on the line you are typing on. Links are styled but do not open. Long text scrolls between the header and the ground.

Nothing is saved, on purpose: the text is gone after leaving or reloading the page.

`script.js` builds it with [CodeMirror](https://codemirror.net), loaded from the jsDelivr
CDN. The exact versions are listed in `hivemind-productivity.html`. Update them together.

Pressing in the top left corner and dragging returns to the landing page.
