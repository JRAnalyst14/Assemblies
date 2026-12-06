# Assemblies

Use Node.js 24 and run `npm ci`, then `npm run dev`.

The first assembly by filename opens by default. Drag a part from the bench to a slot, or tap the part and then its slot. With a keyboard, press Tab to focus a part and Enter to select it, then Tab to a slot and Enter to place it. **Start over** appears after completion and resets the assembly and timers.

Assembly JSON lives in `content/assemblies/`. Valid files appear automatically in the switcher. Each assembly opens at the hash for its JSON ID, such as `#web-page-loads`.

## Checks

- `npm test` runs engine tests.
- `npm run validate` checks assembly JSON against the schema and placement constraints.
- `npm run build` type-checks and builds the static site to `dist/`.
- Run `npx playwright install chromium` once, then `npm run test:browser` for the browser smoke test.

## Deploy on GitHub Pages

GitHub Pages is available on GitHub Free for public repositories. [GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

1. In the GitHub repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Push to `main` or run **Deploy to GitHub Pages** from the repository’s **Actions** tab.
3. Open the site URL shown in the deployment job after it succeeds. The production build uses relative asset paths for repository subpaths.
