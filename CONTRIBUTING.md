# Contributing to Assemblies

## Set up

Install dependencies with `npm ci` and start the dev server with `npm run dev`. Use the Node version in package.json and Python 3.12 for the Python lesson checks.

- Check content with `npm run validate` and run unit tests with `npm test`.
- Install Chromium with `npx playwright install chromium` and run the browser smoke suite with `npm run test:browser`.
- Capture route reviews with `npm run review:sweep`.
- Build with `npm run build`, then use `npm run perf:cold` to measure cold loads or `npm run perf:budget` to enforce the budgets.

## Content rules

Verify each factual claim against two or more named sources. Use original wording, qualitative descriptions where quantities are unsupported, and original artwork. Keep sign material subject to the draft and approval gate. Record the method and reviewer accurately and keep learning-aid labels consistent with what happened.

## Issues and pull requests

Use `bug` for reproducible errors and `enhancement` for lesson or product ideas. Reports about signing can use the [sign accuracy form](https://github.com/JRAnalyst14/Assemblies/issues/new?template=sign-accuracy.yml).

- [ ] Explain the change and list the routes affected.
- [ ] Record sources for any factual claim or asset.
- [ ] Run validation and the relevant unit and browser checks.
- [ ] Include phone and desktop screenshots for visual changes.
