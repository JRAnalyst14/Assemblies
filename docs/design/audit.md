# Design audit

Run `npm run build` and `npm run review:sweep` to reproduce the baseline with a cold-cache production bundle and Chromium. [Audit index](audit/index.html) links the captures, with raw per-route data in [metrics.json](audit/metrics.json). Each viewport checks the initial rendered route with axe, records six Tab stops, and totals the encoded JS, CSS and font response bodies. Layout shift is observed during initial rendering. Lighthouse is a separate mobile sample of home, Strings and NOTE. These are lab results.

## Components and variants

| Component | Existing variants |
| --- | --- |
| Shell | Wordmark, search and sound controls, skip link, repository footer, route announcements |
| Discovery | Home hero, Continue strip, section cards, featured tile, all-assemblies grid, section grid |
| Cards | Standalone lessons, multi-lesson series, roadmap cards, one-lesson series shown directly in section grids |
| Lesson header | Route links, title, summary, level, minutes, part count and segmented progress |
| Stage | Pixi canvas, connector, timeline, interval strip, code stack, data pictures, communication and handshape rows, exploded machine diagram |
| Controls | Search dialog, sources and claim sources, per-step timers, drag and keyboard targets, frame stepper, Start over |
| Completion | Key idea, share, Next lesson, variants, Try it checklist, Learning aid and review labels |

## Ranked issues

| Rank | Issue | Evidence and impact |
| --- | --- | --- |
| 1 | Hash routes have shallow sharing metadata | A crawler fetches the same HTML for every hash. Links share one preview and omit the specific lesson. |
| 2 | Route orientation changes between templates | Lesson breadcrumbs, series back links and section back links use different structures. |
| 3 | Keyboard focus treatment varies | Link, button, tutorial and diagram styles use different offsets or separate selectors. Heading focus is intentionally announced and has no visible outline. |
| 4 | First load includes content for every lesson | Discovery eagerly imports and validates the assembly catalogue, even on home. Pixi is a separate chunk used by canvas lessons. |
| 5 | Stage space is inconsistent | The machine drawing is already centered above its tray. Code, timeline and other stage variants use different bounds, so the ratio of drawing to surrounding paper varies substantially on wide screens. |
| 6 | Type has several competing scales | The hero uses fluid type, other headings and labels mix type variables with literal rem and pixel sizes. |
| 7 | Spacing and paint have uneven ownership | JavaScript injects some shell tokens. CSS still defines repeated literal measurements, outlines, and surface colors alongside content-owned illustration colors. |
| 8 | Review card metadata varies by context | Section lesson cards use level and minutes where available. Series cards count lessons, and roadmap cards use chips. Content lacking minutes cannot show a factual duration. |
| 9 | Interactive motion has several clocks | CSS hover lift, gallery previews, placement and renderer finales use separate timing sources. Reduced motion is implemented per component. |
| 10 | Unknown routes quietly reopen home | Users following a mistyped link get no route explanation. A dedicated HTTP 404 is absent from the baseline build. |

## Navigation and keyboard

Home leads through a section, a featured lesson, search, Continue, or All assemblies. A multi-lesson series adds a roadmap before the lesson. Individual lessons expose section and series links and may offer a Next lesson. The Continue strip only appears when its local progress criteria are met. Search is available throughout the shell and restores focus when dismissed. On a lesson, Tab reaches the tray and stage, where Enter selects and places. The sweep saves the browser's first six Tab stops per route for comparisons. Reduced motion is enabled for captures so interaction states can be compared without animation timing.

The baseline 404 capture opens an unknown hash and records the home fallback. Footer and search captures are included under home for every viewport. The baseline archive is shared with Run A rather than duplicated.

## Captured baseline

The sweep recorded 192 route and viewport pairs and 488 JPEGs. Lighthouse mobile scores below are ordered performance, accessibility, best practices and SEO.

| Page | Scores | CLS |
| --- | --- | --- |
| Home | 70 / 100 / 100 / 91 | 0.007 |
| Strings | 74 / 100 / 100 / 91 | 0.158 |
| NOTE | 81 / 100 / 100 / 91 | 0.051 |

At 390px, home loaded 231,504 encoded JS bytes and 6,827 encoded CSS bytes. Masala Chai loaded 389,486 JS bytes and the same CSS. Manrope requested two WOFF2 files totaling 28,320 bytes. Strings added 21,168 bytes for JetBrains Mono. The recipe canvas also surfaced an axe label/content mismatch. See the raw file for the affected nodes and remaining individual results.
