# Assemblies: agent rules

## What this is
An open-source gallery of interactive, animated assemblies. Each tutorial is a
JSON file; users drag parts onto slots and watch the result come alive.
Static site. No backend, no accounts, no runtime network calls.

## Stack
Vite, TypeScript (strict), PixiJS, GSAP, Vitest. Deploy: static host.

## Architecture rules
- `src/engine/` is pure TypeScript: no Pixi, no DOM. All snap/validation logic
  lives here and must have unit tests.
- `src/renderer/` draws state; it never decides rules.
- Content lives only in `content/assemblies/*.json` and must validate against
  `schema/assembly.schema.json`. Adding an assembly must need zero code changes.
- Changing the schema requires bumping `schemaVersion` and updating the validator.

## Quality rules
- 60fps target on a mid-range phone; no per-frame allocations in hot paths.
- Every drag action has a tap/keyboard alternative.
- Respect `prefers-reduced-motion`.
- No new dependency without a one-line justification in the PR/commit message.

## Workflow
- Small tasks, one commit each, conventional commits (feat:, fix:, test:).
- Run `npm run test` and `npm run validate` before finishing any task.
- Never edit files in `content/` to make a test pass; fix the code.

## Product voice and polish
- Tone: clear, calm, confident. No slang, memes, or exclamation marks.
- Feedback messages are one short sentence stating what to do next.
- Use a fixed spacing scale (4/8/16/24/32), one type scale, and consistent
  stroke widths. No ad-hoc magic numbers in styles.
- Motion is purposeful: one eased animation per interaction, under 400ms.
- Accessibility is a requirement, not a polish item.