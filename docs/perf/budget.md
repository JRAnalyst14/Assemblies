# Cold-load budgets

The low-end lab uses 360 × 800 Chromium, fresh contexts, disabled HTTP cache, Slow 4G (150 ms latency, 1.6 Mbps down, 750 kbps up), and 4× CPU slowdown. Each row is one sample. Bytes are encoded transfer including response headers.

| Page | Requests before → after | Bytes before → after | FCP ms before → after | LCP ms before → after | Placement ms | CLS after | Visits / 100 GB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 11 → 7 | 100,969 → 63,778 | 616 → 1368 | 1000 → 1604 | — | 0.000 | 1,567,938 |
| All assemblies | 13 → 9 | 86,847 → 66,542 | 668 → 732 | 1304 → 1148 | — | 0.004 | 1,502,810 |
| Cook · Chai | 18 → 18 | 362,877 → 348,709 | 628 → 888 | 776 → 904 | 40 | 0.060 | 286,772 |
| Systems · Web Page | 17 → 18 | 335,686 → 350,040 | 676 → 1068 | 3440 → 1084 | 40 | 0.008 | 285,681 |
| Machines · DC Motor | 10 → 11 | 176,360 → 189,967 | 660 → 960 | 708 → 976 | 88 | 0.051 | 526,407 |
| Code · Strings | 11 → 12 | 197,090 → 210,350 | 584 → 812 | 668 → 844 | 104 | 0.054 | 475,398 |
| Communication · NOTE | 10 → 11 | 175,415 → 190,998 | 560 → 1048 | 660 → 1048 | ≤16 | 0.051 | 523,565 |
| Fitness · Push, Pull, Legs | 17 → 18 | 336,185 → 353,075 | 648 → 892 | 3780 → 908 | 48 | 0.024 | 283,225 |
| Cook · Filter Coffee hash | 18 → 18 | 362,923 → 349,091 | 656 → 908 | 724 → 924 | 48 | 0.085 | 286,458 |
| Cook · Filter Coffee canonical | — → 18 | — → 349,279 | — → 1052 | — → 1068 | 48 | 0.085 | 286,304 |

The visit estimate divides 100 decimal GB by one sampled cold load. It excludes later navigation and interaction. FCP can include the header. LCP captures the largest element painted before interaction, which may be the static lesson poster. Neither implies the stage is ready to use.

The placement check places one part and reports the worst Event Timing event tied to that slot in the run. This is a lab interaction sample. It cannot establish field INP across users or interactions. A value marked ≤16 ms is below the browser observer threshold. The separate shell check covers the home layout with and without saved progress at 390 and 1280 pixels, before and after the main script executes.

CI fails on missing paint metrics, cold transfer above 250 KB for Home or 450 KB for a lesson, FCP above 2 s or 3 s respectively, LCP above 2.5 s or 3.5 s respectively, CLS above 0.1, placement above 200 ms, more than 30 lesson requests or an image fetched without being displayed. All assemblies uses the home transfer and timing limits.

[Before waterfalls](before/) · [After waterfalls](after/) · [Live baseline](live-before/) · [Image inventory](images.md)
