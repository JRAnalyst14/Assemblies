import { expect, it } from 'vitest';
import jet from '../../content/assemblies/turbojet-engine.json';
import fridge from '../../content/assemblies/refrigerator-cycle.json';
import motor from '../../content/assemblies/dc-electric-motor.json';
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
  [motor, 1, { current: 'reverse' }, /half turn/],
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
