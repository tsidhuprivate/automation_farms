# assets

## Logos

Each logo is a spinning low-poly model that stands for one page. Each of the four pages also has
an accent color. It colors the page's subname, and the tile's border and subname when the
tile is clicked. The colors are set in `page.css`.

| Logo | File | Name | Subname | Accent color | Page |
| --- | --- | --- | --- | --- | --- |
| Carrot | `carrot-logo.js` | automation farms | none | none | `landing_page/` |
| Bee | `bee-logo.js` | hivemind | productivity | Yellow `#dc9c00` | `hivemind-productivity/` |
| Computer | `computer-logo.js` | cipher | code | Green `#2b9a43` | `cipher-code/` |
| Scroll | `scroll-logo.js` | scroll | documents | Blue `#2f6fe4` | `scroll-documents/` |
| Book | `book-logo.js` | codex | play | Red `#dc3329` | `codex-play/` |

To show a logo, load its script and add an element whose id is the file name without
`.js`, with the class `logo`, such as `<span id="bee-logo" class="logo"></span>`.
`page.css` sets its size and shape. Use each logo once per page.

## Gear icon

`gear-icon.js` is a still low-poly gear, not used on a page yet. To show it, load its script
and add `<span id="gear-icon" role="img" aria-label="Gear icon"></span>`. It fills that
element, so set a square size in CSS, with `display: inline-block`.

## Robot beekeeper

`robot_beekeeper.js` is a low-poly robot in a beekeeper's hat and veil, with bees flying
around him. It is in the middle of the hivemind page. To show it, load its script and add
`<div id="robot_beekeeper" role="img" aria-label="Robot beekeeper"></div>`. It fills that
element, so set a size in CSS. Add `data-view="torso"` to see him from the belt up, facing
straight ahead and rising from the bottom edge. Without it, the whole robot shows.

## Blank avatar

`blank-avatar.html` is a low-poly mannequin, shown as a still, circular portrait of its
face. The account circle on all five pages shows `blank-avatar.png`, a picture of that
portrait with a see-through background, so the pages do not each draw another 3D model.

After changing `blank-avatar.html`, save a new 256 by 256 pixel picture of the portrait
over `blank-avatar.png`. Set `portrait` to `false` in the file to see the whole mannequin.

## Shared by the pages

| File | What it does |
| --- | --- |
| `ground.js` | Draws the strip of dirt along the bottom |
| `landing_ground.js` | Landing page only. Adds a carrot that grows in the dirt and a rabbit that comes to eat it. Needs `ground.js`, which draws the dirt |
| `hivemind_ground.js` | hivemind page only. Adds a bee that flies across above the dirt now and then. Needs `ground.js`, and `bee-logo.js` for the bee |
| `page.css` | Styles the header, name, subname, logos, account circle and ground on all five pages |
| `swipe-home.js`, `swipe-home.css` | Dragging from the top left corner of one of the four pages returns to the landing page, without an animation |
