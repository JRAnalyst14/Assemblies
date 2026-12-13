import { expect, it } from 'vitest';
import { aslHandshapes, islHandshapes } from '../engine/handshapes';
import { handSvg } from './handshape';

it('preserves the exact ASL SVG bytes at each detail level', async () => {
  const svg = [...aslHandshapes.values()].flatMap((hand) =>
    [80, 110, 140, 280].map((size) => handSvg(hand, { size }))).join('\0');
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(svg)));
  const digest = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  expect(digest).toMatchInlineSnapshot(`"b95187b2e0df910afe09125af71c8e7d2b20fb7def5df1b201d0193aa440095a"`);
});

it('preserves the exact ISL SVG bytes at each detail level', async () => {
  const svg = [...islHandshapes.values()].flatMap((hand) =>
    [80, 110, 140, 280].map((size) => handSvg(hand, { size }))).join('\0');
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(svg)));
  const digest = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  expect(digest).toMatchInlineSnapshot(`"1443943b577ced3c164f76fac43dab48e237a9a977b75234785acd6a238056b5"`);
});
