import { expect, it } from 'vitest';
import { aslHandshapes } from '../engine/handshapes';
import { handSvg } from './handshape';
import { digits, handModel } from './handshape-rig-model';
import { rigPoses } from './handshape-rig-poses';

it('renders all 24 distinct rigs with the same model widths', () => {
  const drawings = [...aslHandshapes.values()].map((hand) => handSvg(hand, { style: 'rig', rigStudy: true }));
  expect(Object.keys(rigPoses)).toEqual([...aslHandshapes.keys()]);
  expect(new Set(drawings).size).toBe(24);
  for (const svg of drawings) {
    expect(svg).toContain('data-handshape-style="rig"');
    expect(svg).not.toMatch(/NaN|undefined/);
    expect(svg.match(/data-digit=/g)).toHaveLength(5);
    for (const digit of digits) {
      const tube = svg.match(new RegExp('data-digit="' + digit + '"[^>]*>\\s*<path[^>]*stroke-width="([^"]+)"'));
      expect(Number(tube?.[1])).toBe(handModel.digits[digit].width);
    }
  }
});

it('makes the thumb 1.25 times the index width', () => {
  expect(handModel.digits.thumb.width / handModel.digits.index.width).toBe(1.25);
});

it('omits minor marks below 110px', () => {
  const f = aslHandshapes.get('F')!;
  const pathCount = (size: number) => handSvg(f, { style: 'rig', size }).match(/<path/g)!.length;
  expect(pathCount(109)).toBe(11);
  expect(pathCount(110)).toBeGreaterThan(pathCount(109));
});

it.each(['M', 'N', 'O'])('keeps %s natural in lessons while its rig study is pending', (letter) => {
  const hand = aslHandshapes.get(letter)!;
  expect(handSvg(hand, { style: 'rig' })).toBe(handSvg(hand));
});
