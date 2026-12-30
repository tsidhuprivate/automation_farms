# assets

## Logos

Each logo is a spinning low-poly model that stands for one page.

| Logo | File | Name | Subname | Page |
| --- | --- | --- | --- | --- |
| Carrot | `carrot-logo.js` | automation farms | none | `landing_page/` |
| Bee | `bee-logo.js` | hivemind | productivity | `hivemind-productivity/` |
| Computer | `computer-logo.js` | cipher | code | `cipher-code/` |
| Scroll | `scroll-logo.js` | scroll | documents | `scroll-documents/` |
| Book | `book-logo.js` | codex | play | `codex-play/` |

To show a logo, load its script and add an element whose id is the file name without
`.js`, with the class `logo`, such as `<span id="bee-logo" class="logo"></span>`.
`page.css` sets its size and shape. Use each logo once per page.

## Shared by the pages

| File | What it does |
| --- | --- |
| `ground.js` | Draws the strip of dirt along the bottom |
| `page.css` | Styles the header, name, subname, logos, account circle and ground on all five pages |
| `swipe-home.js`, `swipe-home.css` | Swiping or dragging left on one of the four pages returns to the landing page |
