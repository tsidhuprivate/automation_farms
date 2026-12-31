# hivemind

The productivity page.

- **Name:** hivemind
- **Subname:** productivity, shown in the accent color
- **Logo:** bee, drawn by `assets/bee-logo.js`
- **Accent color:** yellow, `#dc9c00`, set as `--accent` for `.hivemind` in `assets/page.css`
- **Ground:** a bee flies across above the dirt now and then, drawn by `assets/hivemind_ground.js`

## Typing area

Everything between the header and the ground is one place to type, with nothing drawn around
it. Markdown is formatted as you type, all in Helvetica: headings, bold, italic,
strikethrough, code, links, quotes, lists and divider lines. The Markdown symbols show only
on the line you are typing on. Links are styled but do not open. Long text scrolls between the header and the ground.

Nothing is saved, on purpose: the text is gone after leaving or reloading the page.

`script.js` builds it with [CodeMirror](https://codemirror.net), loaded from the jsDelivr
CDN. The exact versions are listed in `hivemind-productivity.html`. Update them together.

Swiping or dragging from left to right returns to the landing page. With a mouse, start the
drag on the header or the ground, because dragging over the typing area selects text.
