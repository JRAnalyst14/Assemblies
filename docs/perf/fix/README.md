# First-paint regression investigation

These are single Chromium lab samples on the same machine at 360 × 800, Slow 4G and 4× CPU slowdown. The original historical samples and the current measurements are in [the budget table](../budget.md). Run `npm run perf:cold` with `PERF_TRACE=1` to save raw CDP traces alongside the waterfalls.

| Milestone from navigation | Home before | Home after | NOTE before | NOTE after |
| --- | ---: | ---: | ---: | ---: |
| HTML transfer complete | 208 ms | 253 ms | 211 ms | 268 ms |
| External render-blocking stylesheet complete | 518 ms | Inlined | 589 ms | Inlined |
| Last Manrope preload complete | 612 ms | 570 ms | 718 ms | 582 ms |
| First poster requested | 801 ms | 602 ms | 604 ms | 272 ms |
| First contentful paint | 1,056 ms | 880 ms | 984 ms | 768 ms |
| Largest contentful paint | 1,272 ms | 1,096 ms | 984 ms | 784 ms |

[Home before](home-before.html) · [Home after](home-after.html) · [NOTE before](note-before.html) · [NOTE after](note-after.html)

Previously, the 40.2 KB stylesheet transferred about 8.6 KB and blocked rendering and the inline route bootstrap. CDP marked it VeryHigh and the fonts and entry script High. NOTE also started two High-priority module preloads before its Low-priority poster could be discovered. Home's hero was inline SVG and made no request. Its LCP candidate was the first section-card poster, originally discovered after main-module execution. The trace doesn't isolate the exact time lost to competition among individual requests.

The build now inlines the shared stylesheet once, keeps both Manrope preloads at low priority, removes the early lesson-module preloads, and marks the main entry and lesson poster low priority. Lesson data and its runtime still start together after routing. Home starts observing the initial section poster from the pre-rendered card and retains that image during hydration. The cost is a larger HTML transfer, from about 9.6 KB to 17.8 KB in these samples. The first painted frame still varied with layout and presentation timing after the HTML and images had arrived. Home missed its 700 ms exploratory FCP goal. NOTE missed its original 660 ms LCP by 124 ms on the traced run, 24 ms outside the requested tolerance.

## Layout-shift sources

| Route | Before | Fixed sample |
| --- | --- | --- |
| Masala Chai | `#progress`, `footer.gallery-footer`. Stage height 202 → 393 px | Same reserved height, no attributed shifts |
| Filter Coffee, hash and canonical | `#progress`, `footer.gallery-footer`. Stage height 202 → 393 px | Same reserved height, no attributed shifts |
| DC Electric Motor | `#progress`, `footer.gallery-footer`. Stage height 252 → 700 px | Same reserved height, no attributed shifts |
| Strings | `#progress`, `footer.gallery-footer`. Stage height 252 → 389 px | Same reserved height, no attributed shifts |
| NOTE | `#progress`, `footer.gallery-footer`. Stage height 252 → 528 px | Same reserved height, no attributed shifts |
| Web Page and Push, Pull, Legs | `footer.gallery-footer` | No attributed shifts |
| All assemblies | `footer.gallery-footer` | 0.0006 from minor painted movement |

The placeholder occupies the same stage card as the renderer. Initial phone geometry is reserved through the first placement, and the document reserves space before the footer while route content mounts. The existing Manrope size-adjusted fallback continues to provide layout metrics while the fonts are pending. The shell test compares loading and ready stage dimensions at 360px and checks Home with and without saved progress at 390px and 1280px.

The separate untraced budget rerun passed every CI limit. Home recorded 816 ms FCP and 932 ms LCP, and NOTE recorded 612 ms FCP and 628 ms LCP. An earlier budget run recorded a 240 ms Strings placement during concurrent browser checks. The confirmation run measured 136 ms, the highest placement sample in that run. The 200 ms guard remains in place.
