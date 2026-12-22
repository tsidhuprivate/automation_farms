# automation farms: project context

Read this first when working in this repository.

## Current state

The project has a blank landing page: a single "🥕 automation farms" heading, set in
Helvetica with Arial as the fallback. There are no scripts yet. It is plain HTML,
CSS and JavaScript, with no framework, dependencies or build step.

## Structure

```
automation_farms/
├── context.md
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
