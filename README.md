# automation farms: project context

Read this first when working in this repository.

## Current state

The project has a blank landing page: a single "automation farms" heading with
the spinning carrot logo to its left, set in Helvetica with Arial as the fallback.
An empty circle in the top right corner will open account management, but does
nothing yet. A strip of dirt runs along the bottom of the window. The logo and the dirt are drawn
with three.js, loaded from the jsDelivr CDN. It is plain HTML,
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
├── assets/                 images and other assets
│   ├── bee-logo.js         spinning bee logo, not used on a page yet
│   ├── book-logo.js        spinning book logo, not used on a page yet
│   ├── carrot-logo.js      spinning carrot logo
│   ├── computer-logo.js    spinning computer logo, not used on a page yet
│   ├── ground.js           strip of dirt along the bottom of the page
│   └── scroll-logo.js      spinning scroll logo, not used on a page yet
├── index.html              redirects to the landing page
└── landing_page/
    ├── landing_page.html   page content
    ├── style.css           styles (Helvetica font)
    └── script.js           scripts (placeholder)
```

To view the page, open `index.html` in a browser. It redirects to
`landing_page/landing_page.html` using a relative path, so it also works when the
site is served from a subfolder.

## Conventions

- Name files and folders in snake_case: lowercase words joined by underscores,
  like `landing_page`. Do not use `landing-page` or `landingPage`.
  The logos, `carrot-logo`, `bee-logo`, `book-logo`, `scroll-logo` and
  `computer-logo`, are exceptions.
- Write the name in lower case everywhere, including headings and page titles:
  "automation farms".
- The carrot is part of the branding. Put the logo (`assets/carrot-logo.js`) to the left of
  the name. Where only text fits, such as page titles, use the emoji instead:
  "🥕 automation farms".
