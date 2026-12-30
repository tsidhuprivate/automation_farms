# automation farms: project context

Read this first when working in this repository.

## Current state

The project has a blank landing page: a single "automation farms" heading with
the spinning carrot logo to its left, set in Helvetica with Arial as the fallback.
An empty circle in the top right corner will open account management, but does
nothing yet. A strip of dirt runs along the bottom of the window. The logo and the dirt are drawn
with three.js, loaded from the jsDelivr CDN. It is plain HTML,
CSS and JavaScript, with no framework or build step.

## Planned tech stack

The project will use the MERN stack, with Google Cloud. None of this is set up
yet.

- MongoDB: database, hosted on MongoDB Atlas
- Express: backend web framework
- React: frontend
- Node.js: backend runtime
- Google Cloud: cloud platform

## Structure

```
automation_farms/
├── README.md
├── account_management/     user accounts, empty until the design is agreed
├── asset/                  images and other assets
│   ├── bee-logo.js         spinning bee logo, not used on a page yet
│   ├── book-logo.js        spinning book logo, not used on a page yet
│   ├── carrot-logo.js      spinning carrot logo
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
  The logos, `carrot-logo`, `bee-logo`, `book-logo` and `scroll-logo`, are exceptions.
- Write the name in lower case everywhere, including headings and page titles:
  "automation farms".
- The carrot is part of the branding. Put the logo (`asset/carrot-logo.js`) to the left of
  the name. Where only text fits, such as page titles, use the emoji instead:
  "🥕 automation farms".
