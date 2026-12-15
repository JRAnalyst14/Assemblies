# Site pages review

| Page | 390px | 1280px |
| --- | --- | --- |
| Profile | [Phone](profile-390.png) | [Desktop](profile-1280.png) |
| FAQ | [Phone](faq-390.png) | [Desktop](faq-1280.png) |
| Privacy | [Phone](privacy-390.png) | [Desktop](privacy-1280.png) |
| Contribute | [Phone](contribute-390.png) | [Desktop](contribute-1280.png) |
| 404 | [Phone](404.html-390.png) | [Desktop](404.html-1280.png) |

About remains unpublished while the fields in [about.json](../../../content/about.json) are empty. The [FAQ wording](../copy.md#faq-draft-for-approval) is ready for author review.

Profile stores its current data under `assemblies.profile.v1`. It migrates the older `assemblies.completed` lesson IDs without inventing completion dates. The separate `assemblies.feedback` key stores the sound and haptics preference. The Privacy page renders this inventory from the storage constants.

## Verification

The five published views had zero axe violations across 390, 768, 1280 and 1536px. The browser check also exercised keyboard-operated name entry, avatar selection, export, import confirmation, reset confirmation and reduced motion.

Cold Chromium confirmation at 360px on Slow 4G and 4× CPU slowdown measured these routes.

| View | Transfer | FCP | CLS |
| --- | ---: | ---: | ---: |
| Profile | 67,834 B | 572 ms | 0 |
| FAQ | 66,334 B | 576 ms | 0 |
| Privacy | 66,146 B | 696 ms | 0 |
| Contribute | 66,035 B | 692 ms | 0 |
| 404 | 65,510 B | 692 ms | 0 |

All five met the page budgets. The full confirmation run measured Home at 996 ms FCP and flagged a 224 ms Strings placement against the existing 200 ms interaction budget. An earlier concurrent run flagged Home FCP at 1,092 ms. The budget limits remain active.

The isolated Strings rerun passed at 144 ms.
