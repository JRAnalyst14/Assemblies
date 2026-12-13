import { expect, it } from 'vitest';
import jet from '../../content/assemblies/turbojet-engine.json';
import fridge from '../../content/assemblies/refrigerator-cycle.json';
import motor from '../../content/assemblies/dc-electric-motor.json';
import engine from '../../content/assemblies/four-stroke-engine.json';
import brake from '../../content/assemblies/hydraulic-disc-brake.json';

it.each([engine, brake, jet, fridge, motor])('keeps disclaimers out of $title completion text', (lesson) => {
  expect(lesson.completionText).toMatch(/^[A-Z].+[.!?]$/);
  expect(lesson.completionText).not.toMatch(/simplified model|not a maintenance/i);
});
import { validateAssembly } from './validate';

it.each([jet, fridge, motor])('validates the $title machine cycle', (lesson) => {
  expect(validateAssembly(lesson)).toBe(lesson);
});

const invalid = [
  [jet, 1, { pressure: 'medium' }, /pressure/],
  [jet, 2, { pressure: 'peak' }, /pressure/],
  [jet, 3, { pressure: 'high' }, /pressure/],
  [jet, 2, { temperature: 'high' }, /Temperature/],
  [jet, 1, { shaftTurning: false }, /shaft/],
  [jet, 3, { shaftTurning: false }, /shaft/],
  [jet, 0, { thrust: true }, /Thrust/],
  [jet, 4, { thrust: false }, /Thrust/],
  [fridge, 1, { heat: 'in' }, /heat/],
  [fridge, 3, { heat: 'out' }, /heat/],
  [fridge, 2, { phase: 'liquid' }, /phase/],
  [fridge, 3, { pressure: 'high' }, /inlet state/],
  [motor, 1, { current: 'forward' }, /half turn/],
  [motor, 2, { current: 'forward' }, /half turn/],
  [motor, 2, { rotation: 'counterclockwise' }, /rotation/],
  [motor, 3, { angle: 275 }, /90 degrees/],
  [motor, 3, { active: 'missing' }, /artwork/],
  [motor, 3, { indicator: 'M0 0' }, /artwork/],
] as const;

it.each(invalid)('rejects invalid machine data in frame %s/%i', (lesson, frame, change, error) => {
  const modified = structuredClone(lesson);
  Object.assign(modified.exploded.machineCycle.frames[frame], change);
  expect(() => validateAssembly(modified)).toThrow(error);
});

it('switches current only at the neutral poses and draws clockwise force arrows when powered', () => {
  const { frames } = motor.exploded.machineCycle;
  expect(frames.filter((frame, i) => i > 0 && frame.current !== frames[i - 1].current)
    .map(({ angle }) => angle)).toEqual([90, 270]);
  for (const frame of frames) {
    const strokes = [...frame.indicator.matchAll(/M(\d+) (\d+)v(-?\d+)/g)];
    expect(strokes).toHaveLength(2);
    if (frame.force === 'none') {
      expect(frame.angle % 180).toBe(90);
      expect(frame.indicator).not.toContain('m');
      continue;
    }
    expect(frame.angle % 180).toBe(0);
    expect(frame.rotation).toBe('clockwise');
    for (const [, x, , dy] of strokes) expect((Number(x) - 180) * Number(dy)).toBeGreaterThan(0);
  }
});
