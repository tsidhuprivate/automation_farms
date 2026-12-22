# automation farms: project context

Read this first when working in this repository.

## Current state

The project has a blank landing page: a single "🥕 automation farms" heading, set in
Helvetica with Arial as the fallback. There are no scripts yet. It is plain HTML,
CSS and JavaScript, with no framework, dependencies or build step.

## Planned tech stack

The project will use the MERN stack, with Google Cloud. None of this is set up
yet.

- MongoDB: database
- Express: backend web framework
- React: frontend
- Node.js: backend runtime
- Google Cloud: cloud platform

## Structure

```
automation_farms/
├── README.md
├── asset/                  images and other assets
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
- Write the name in lower case everywhere, including headings and page titles:
  "automation farms".
- The carrot emoji is part of the branding. On the site, put it to the left of the
  name: "🥕 automation farms".
