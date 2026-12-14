# Assemblies

Use Node.js 24 and run `npm ci`, then `npm run dev`. The test suite and snippet checker also require Python 3. CI uses Python 3.12.10.

Home opens by default. Browse a section, follow **All assemblies**, or press the slash key to search. In an assembly, drag a part from the bench to a slot, or tap the part and then its slot. With a keyboard, press Tab to focus a part and Enter to select it, then Tab to a slot and Enter to place it. **Start over** appears after completion and resets the assembly and timers.

**All assemblies** groups poster cards by section and lists a multi-lesson series as one card. The Fitness section uses `#fitness` and has its own canonical page. Older `#move` and `/move/` bookmarks still open Fitness. Completion memory uses lesson IDs, which are independent of section names.

Assembly JSON lives in `content/assemblies/`. Valid files appear automatically in their section and at `#all`. Sections, series, and assemblies open at the hash for their JSON ID, such as `#web-page-loads`. An assembly can set `featured` to `true` to supply the Home preview and featured tile. Only one assembly can be featured.

## Checks

- `npm test` runs engine tests.
- `npm run validate` checks assembly JSON against the schema and placement constraints.
- `npm run check:contrast` checks section and assembly accents against the paper background.
- `npm run generate:kolam` regenerates the Loops lesson artwork. `npm run check:generated` checks it against the tracked file.
- `npm run check:snippets` runs the repository's Python lessons in step order, preserving JSON order for parallel slots. It compares their output with the lesson JSON and reports any mismatch. The checker tries `python3`, `python`, then `py -3`, with a five-second limit per snippet. Run it only on lesson code you trust.
- `npm run build` type-checks and builds the static site to `dist/`.
- Run `npx playwright install chromium` once, then `npm run test:browser` for the browser smoke test.
- `npm run test:dev` checks the homepage, catalogue and legacy routes on Vite’s dev server. Run `npm run build` and `npm run review:home-polish` for the production screenshots, axe results and Lighthouse samples. `npm run export:posters` regenerates static posters from the existing gallery drawings.

## Deploy on GitHub Pages

GitHub Pages is available on GitHub Free for public repositories. [GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

1. In the GitHub repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Push to `main` or run **Deploy to GitHub Pages** from the repository’s **Actions** tab.
3. Open the site URL shown in the deployment job after it succeeds. The production build uses relative asset paths for repository subpaths.

The build generates a canonical HTML entry and 1200 × 630 sharing card for each built route, plus the sitemap, robots file, and app icons. The Pages workflow supplies the configured site URL. For another host, set `VITE_SHARE_PAGE_URL` to the deployment root before building. Existing hash URLs continue to open their lessons. The Share button uses the canonical entry so link unfurlers can identify the lesson.

To reproduce the design audit, run `npm run build` followed by `npm run review:sweep`. Pass a destination as `npm run review:sweep -- docs/design/run-a/after` to preserve the baseline. See [the audit](docs/design/audit.md) for the measurements and capture index.

## Review draft ASL handshapes

Run `npm run dev` and open `/dev/handshapes` to check the diagrams, source references, and review notes. Run `npm run review:handshapes` to regenerate `docs/review/handshapes-asl.png`. The review route is only available on the development server.

Use `npm run validate:preview` for draft lessons. Production validation and `npm run build` require every handshape used in a lesson to have `approved` status in `content/handshapes/asl.json`.

## Cold-load performance

Run `npm run build` and `npm run perf:cold` for a fresh 360 × 800 Chromium profile on Slow 4G and 4× CPU throttling. Run `npm run perf:budget` to enforce the preview budgets, or `npm run perf:live` after a GitHub Pages deploy to check the public URL. Install the browser with `npx playwright install chromium`. Set `PERF_URL` to profile a different deployment and `PERF_OUTPUT` to change where the JSON and waterfalls are saved.

The preview profile uses `/Assemblies/` by default. See [hosting](docs/HOSTING.md) for the base path setting and [performance budgets](docs/perf/budget.md) for methodology and results.
