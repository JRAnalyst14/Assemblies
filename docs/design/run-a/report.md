# Design foundation · Run A

[Ranked audit](../audit.md) · [Before sweep](../audit/index.html) · [After sweep](after/index.html)

## Tokens

| Group | Values and use |
| --- | --- |
| Surfaces | Paper #F7F3EA, paper-2 #EEE8DB, ink #1F1E24, muted ink #625D61, hairline #827A74 |
| Accent | The current accent for each section, with a text-safe companion in the contrast table |
| Fluid type | XS .75–.8125rem, caption .875–.9375rem, body 1–1.0625rem, heading 1.125–1.25rem, subtitle 1.375–1.625rem, title 2–2.75rem, display 2–3.5rem |
| Spacing | Multiples of 4px, with steps from 4–48px and a shared 68rem shell width |
| Radius and borders | 4px, 8px, 16px and pill radii. 1px hairline and 2px emphasis stroke |
| Elevation | Flat, raised with a 2px by 3px hard offset, and a soft overlay shadow |
| Motion | 140ms and 260ms UI durations, set to zero with reduced motion. The placement renderer retains its existing motion and reduced-motion paths |

## Section contrast

Ratios are text accent against both surfaces. Minimum target is 4.5:1.

| Section | Accent | Text-safe accent | Paper | Paper-2 |
| --- | --- | --- | ---: | ---: |
| Cook | #AD4938 | #963D2F | 6.31 | 5.72 |
| Move | #176447 | #176447 | 6.43 | 5.83 |
| Code | #403586 | #403586 | 9.15 | 8.30 |
| Systems | #087B72 | #096A63 | 5.83 | 5.29 |
| Machines | #185A85 | #185A85 | 6.68 | 6.06 |
| Create | #763E73 | #763E73 | 7.01 | 6.35 |
| Communication | #81432F | #81432F | 6.83 | 6.19 |

## Scope and verification

The before captures represent the unknown-hash fallback as 404. The after captures show the generated 404 page and visit the canonical entry for each built route. Search and footer are captured under home. The existing hash routes are supported. The site still downloads its fonts from its own build, and the audit and PNG generator packages are development dependencies.

The benchmark is a single Lighthouse run per page per build using mobile emulation. Small score changes should be treated as indicative. The captures record keyboard Tab stops and automated axe checks; they are not a substitute for assistive-technology testing. The pre-existing lesson-stage sizing differences and canvas label/content mismatch are recorded in the audit.

## Lighthouse mobile

Scores in each cell are before → after.

| Route | Performance | Accessibility | Best practices | SEO | CLS |
| --- | ---: | ---: | ---: | ---: | ---: |
| Home | 70 → 72 | 100 → 100 | 100 → 100 | 91 → 100 | 0.007 → 0.000 |
| Strings | 74 → 87 | 100 → 100 | 100 → 100 | 91 → 100 | 0.158 → 0.066 |
| ISL Fingerspelling: NOTE | 81 → 88 | 100 → 100 | 100 → 100 | 91 → 100 | 0.051 → 0.066 |

## 390px cold-cache resource sizes

These are encoded response-body bytes measured by Chromium. [Before metrics](../audit/metrics.json) and [after metrics](after/metrics.json) include every captured route and width.

| Route | JS before → after | CSS before → after | Fonts before → after |
| --- | ---: | ---: | ---: |
| Home | 231,504 → 231,936 | 6,827 → 7,441 | 28,320 → 28,320 |
| Strings | 231,504 → 231,936 | 6,827 → 7,441 | 49,488 → 49,488 |
| ISL Fingerspelling: NOTE | 231,504 → 231,936 | 6,827 → 7,441 | 28,320 → 28,320 |
| Masala Chai | 389,486 → 389,918 | 6,827 → 7,441 | 28,320 → 28,320 |

Manrope's two self-hosted WOFF2 weights total 28,320 bytes. Code pages request an additional 21,168 bytes for JetBrains Mono. Vite reports a 709.55 kB minified entry chunk (234.40 kB gzip) and a 330.36 kB Pixi scene chunk (103.91 kB gzip). The entry chunk remains above Vite's 500 kB warning threshold.

Each sweep captured 488 images across 192 route and viewport pairs. Axe reported the same visible-label/accessibility-name mismatch in 44 pairs before and after. The after sweep recorded zero off-origin resource requests. A direct Strings entry on the repository subpath loaded one stylesheet, with no HTTP errors, and supported breadcrumb navigation and the skip link.
