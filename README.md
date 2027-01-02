# automation farms: project context

Read this first when working in this repository.

## Current state

The landing page has an "automation farms" heading with the spinning carrot logo to its
left, set in Helvetica with Arial as the fallback. In the center, four rounded square
tiles link to four pages: hivemind (productivity), cipher (code), scroll (documents) and
codex (play). Each page has its own logo and name in the same heading format, with a
smaller subname in its accent color underneath. The hivemind page is
three pages side by side that you swipe between: a blank one, a robot beekeeper in the middle
where it opens, and a place to type on the right, with Markdown formatting and no saving. The other three are otherwise empty.
`assets/README.md` lists each page's logo and accent color, and each page has its own README.

Pressing in the top left corner of any of the four pages and dragging returns to
the landing page, without an animation. There is deliberately no text that explains this.

A circle in the top right corner shows a mannequin's face (`assets/blank-avatar.html`). It
will open account management, but does nothing yet. A strip of dirt runs along the bottom of the window. On
the landing page only, a carrot grows in it and a rabbit hops in to eat it. On the hivemind page only,
a bee flies across above it. The logos and the dirt
are drawn with three.js, loaded from the jsDelivr CDN. The pages are plain HTML,
CSS and JavaScript, with no framework or build step.

`account_management` is a separate app where people create an account and sign in, with
a password or with Google. It uses the tech stack below and is not online yet. GitHub
Pages cannot run it, so it deploys to Google Cloud Run. See
`account_management/README.md`.

## Tech stack

The project uses the MERN stack, with Google Cloud. The landing page does not use it.

- MongoDB: database, hosted on MongoDB Atlas
- Express: backend web framework
- React: frontend
- Node.js: backend runtime
- Google Cloud: cloud platform

## Structure

```
automation_farms/
├── README.md
├── account_management/     accounts and sign-in
│   ├── client/             React pages
│   ├── server/             Express API and its tests
│   └── deploy.sh           deploys to Google Cloud Run
├── assets/                 logos, icons and code shared by the pages, see its README
├── index.html              redirects to the landing page
├── landing_page/
│   ├── landing_page.html   page content
│   ├── style.css           the tiles
│   └── script.js           shows a tile's accent color, then opens its page
├── hivemind-productivity/  bee page. Each of these four has an html, css and js file and a README.
│                           This one also has pages.js, which moves between its three pages
├── cipher-code/            computer page
├── scroll-documents/       scroll page
└── codex-play/             book page
```

To view the page, open `index.html` in a browser. It redirects to
`landing_page/landing_page.html` using a relative path, so it also works when the
site is served from a subfolder.

## Conventions

- Name files and folders in snake_case: lowercase words joined by underscores,
  like `landing_page`. Do not use `landing-page` or `landingPage`.
  The logos, `carrot-logo`, `bee-logo`, `book-logo`, `scroll-logo` and
  `computer-logo`, the `gear-icon`, the `blank-avatar`, and the four page folders, such as `hivemind-productivity`, are exceptions.
- Write the name in lower case everywhere, including headings and page titles:
  "automation farms", "hivemind".
- The carrot is part of the branding. Put the logo (`assets/carrot-logo.js`) to the left of
  the name. Where only text fits, such as page titles, use the emoji instead:
  "🥕 automation farms".
