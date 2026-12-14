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

CI fails on missing paint metrics, cold transfer above 250 KB for Home or 450 KB for a lesson, FCP above 1 s or 1.3 s respectively, LCP above 2.5 s or 3.5 s respectively, CLS above 0.05, placement above 200 ms, more than 30 lesson requests or an image fetched without being displayed. All assemblies uses the home transfer and timing limits.

[Before waterfalls](before/) · [After waterfalls](after/) · [Live baseline](live-before/) · [Image inventory](images.md)

## Regression fix

Original and regressed columns use the archived cold-load runs. The fixed column is one CDP trace run of the release build. See the [trace and shift analysis](fix/README.md) for a same-machine comparison and the remaining gaps.

| Page | Requests regressed → fixed | Bytes regressed → fixed | FCP original → regressed → fixed (ms) | LCP original → regressed → fixed (ms) | CLS regressed → fixed | Visits / 100 GB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 7 → 6 | 63,778 → 63,375 | 616 → 1368 → 880 | 1000 → 1604 → 1096 | 0.000 → 0.0000 | 1,577,909 |
| All assemblies | 9 → 7 | 66,542 → 64,548 | 668 → 732 → 552 | 1304 → 1148 → 1120 | 0.004 → 0.0006 | 1,549,234 |
| Cook · Masala Chai | 18 → 17 | 348,709 → 348,301 | 628 → 888 → 568 | 776 → 904 → 584 | 0.060 → 0.0000 | 287,107 |
| Systems · Web Page | 18 → 17 | 350,040 → 349,632 | 676 → 1068 → 640 | 3440 → 1084 → 656 | 0.008 → 0.0000 | 286,015 |
| Machines · DC Motor | 11 → 10 | 189,967 → 189,554 | 660 → 960 → 580 | 708 → 976 → 596 | 0.051 → 0.0000 | 527,554 |
| Code · Strings | 12 → 11 | 210,350 → 209,937 | 584 → 812 → 600 | 668 → 844 → 616 | 0.054 → 0.0000 | 476,333 |
| Communication · NOTE | 11 → 10 | 190,998 → 190,585 | 560 → 1048 → 768 | 660 → 1048 → 784 | 0.051 → 0.0000 | 524,700 |
| Fitness · Push, Pull, Legs | 18 → 17 | 353,075 → 352,667 | 648 → 892 → 532 | 3780 → 908 → 564 | 0.024 → 0.0000 | 283,553 |
| Cook · Filter Coffee hash | 18 → 17 | 349,091 → 348,683 | 656 → 908 → 660 | 724 → 924 → 676 | 0.085 → 0.0000 | 286,793 |
| Cook · Filter Coffee canonical | 18 → 17 | 349,279 → 348,928 | — → 1052 → 664 | — → 1068 → 680 | 0.085 → 0.0000 | 286,592 |
