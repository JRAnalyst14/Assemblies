# Home polish review

## Screenshots

| Page | Viewports |
| --- | --- |
| Home | [390px](home-390.png), [768px](home-768.png), [1280px](home-1280.png), [1536px](home-1536.png) |
| All assemblies | [390px](all-390.png), [1280px](all-1280.png) |
| Fitness | [390px](fitness-390.png), [1280px](fitness-1280.png) |

[Copy record](../copy.md) · [Raw browser and Lighthouse measurements](metrics.json)

## Poster provenance

All six built sections had artwork in the pre-foundation homepage on main. The images are static 480 × 260 exports from the existing preview drawings, using the former home selection rules. Create has no built lesson and does not get a card.

| Section | Previous preview |
| --- | --- |
| Cook | Masala Chai silhouette |
| Fitness (formerly Move) | Push, Pull, Legs timeline |
| Code | Python Fundamentals weave mark |
| Systems | How a Web Page Loads connector diagram |
| Machines | Four-Stroke Engine diagram |
| Communication | How Sign Languages Work preview |

The directory covers 36 built lessons in 25 cards because three multi-lesson series each have one card. The compact index carries poster filenames. The home and directory browser checks recorded no lesson modules or runtime stage renderers.

## Measurements

Cold 390px navigation measured 12,260 encoded JavaScript bytes on Home, 13,063 on All assemblies, and 129,584 on Fitness. Run B Home measured 12,308 bytes. The Vite production entry is 40.22 kB minified and 12.28 kB gzip. Run B was 39.53 kB minified.

The following are medians of three mobile Lighthouse runs per page.

| Page | Performance | Accessibility | Best practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Home | 100 | 100 | 100 | 100 |
| All assemblies | 98 | 100 | 100 | 100 |

Axe reported zero violations for the reviewed home, catalogue and Fitness views in both dev and the built site. Tests checked the old hash and path bookmarks with a seeded completion record and verified Continue through the unchanged lesson-based storage key.
