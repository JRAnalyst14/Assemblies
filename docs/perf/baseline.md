# Cold-load baseline

Measured the production preview under /Assemblies/ in fresh Chromium contexts at 360 × 800, with HTTP cache disabled, 150 ms latency, 1.6 Mbps downloads and 4× CPU slowdown. First content means Chromium's First Contentful Paint, which can be the site header. Largest Contentful Paint is the more useful signal for the main view.

| Page | Requests | Transferred bytes | FCP (ms) | LCP (ms) |
| --- | ---: | ---: | ---: | ---: |
| Home | 11 | 100,969 | 616 | 1,000 |
| All assemblies | 13 | 86,847 | 668 | 1,304 |
| Masala Chai | 18 | 362,877 | 628 | 776 |
| How a Web Page Loads | 17 | 335,686 | 676 | 3,440 |
| DC Electric Motor | 10 | 176,360 | 660 | 708 |
| Strings | 11 | 197,090 | 584 | 668 |
| ISL NOTE | 10 | 175,415 | 560 | 660 |
| Push, Pull, Legs | 17 | 336,185 | 648 | 3,780 |
| Filter Coffee hash entry | 18 | 362,923 | 656 | 724 |

1. Canvas lessons carry the largest transfer. Web Page and Push, Pull, Legs painted their largest content several seconds after the header.
2. The client router must execute before the home hero or lesson heading is visible.
3. Lesson startup loads the shared lesson module and lesson data before requesting the canvas renderer.
4. Fonts are discovered through CSS, adding a dependency hop.
5. Section PNGs contribute much of the home image transfer. The preview did not reproduce six home image requests on lesson routes or 64–83 requests per lesson.

[Full measurements](before/results.json) include bytes by request type, the largest requests and the longest chain observed through CDP initiators. The four baseline waterfalls are alongside the JSON. Timings are individual lab samples.

The [live baseline](live-before/results.json) also completed. The deployed home reached FCP in 2,296 ms and LCP in 3,080 ms. Web Page reached LCP in 5,424 ms and Push, Pull, Legs in 4,808 ms. Counts stayed at 10–18 requests for the sampled lessons. Local preview results and live measurements use the same throttling settings, but the live run includes the actual GitHub Pages connection.
