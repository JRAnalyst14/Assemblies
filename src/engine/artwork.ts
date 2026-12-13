import Ajv from 'ajv';
import parsePath from 'parse-svg-path';
import type { Assembly, Slot, SnapState } from './snap.ts';

type Style = {
  id: string; stroke?: string; fill?: string; opacity?: number;
  dash?: number[];
  fillOpacity?: number;
  labels?: { x: number; y: number; text: string; align?: 'start' | 'middle' | 'end' }[];
};
export type ArtworkLayer = Style & (
  { kind: 'lines'; elements: [number, number, number, number][] } |
  { kind: 'dots'; elements: [number, number, number][] } |
  { kind: 'paths'; elements: string[] }
);
export interface Artwork {
  viewBox: [number, number, number, number];
  credit?: string;
  title?: string;
  labelSize?: number;
  layers: ArtworkLayer[];
}

const number = { type: 'number' };
const positive = { type: 'number', exclusiveMinimum: 0 };
const color = { type: 'string', pattern: '^#[0-9A-Fa-f]{6}$' };
const text = { type: 'string', pattern: '\\S' };
const tuple = (...items: object[]) => ({ type: 'array', items, minItems: items.length, maxItems: items.length });
const ajv = new Ajv({ allErrors: true });
const validate = ajv.compile<Artwork>({
  type: 'object', additionalProperties: false, required: ['viewBox', 'layers'],
  properties: {
    viewBox: tuple(number, number, positive, positive),
    credit: text,
    title: text,
    labelSize: positive,
    layers: {
      type: 'array', minItems: 1,
      items: { oneOf: [
        ['lines', tuple(number, number, number, number)],
        ['dots', tuple(number, number, positive)],
        ['paths', { type: 'string', pattern: '^\\s*[Mm]\\s*[-+.0-9][MmZzLlHhVvCcSsQqTtAa0-9eE+.,\\s-]*$' }],
      ].map(([kind, elements]) => ({
        type: 'object', additionalProperties: false, required: ['id', 'kind', 'elements'],
        properties: {
          id: text, kind: { const: kind }, stroke: color, fill: color,
          opacity: { type: 'number', minimum: 0, maximum: 1 },
          fillOpacity: { type: 'number', minimum: 0, maximum: 1 },
          dash: { type: 'array', minItems: 1, items: positive },
          labels: {
            type: 'array', items: {
              type: 'object', additionalProperties: false, required: ['x', 'y', 'text'],
              properties: { x: number, y: number, text, align: { enum: ['start', 'middle', 'end'] } },
            },
          },
          elements: { type: 'array', minItems: 1, items: elements },
        },
      })) },
    },
  },
});

export function artworkId(reference: string) {
  return reference.replace(/^content\/artwork\//, '').replace(/\.json$/, '');
}

export function validateArtwork(value: unknown): Artwork {
  if (!validate(value)) throw new Error(`Invalid artwork: ${ajv.errorsText(validate.errors)}`);
  const ids = value.layers.map(({ id }) => id);
  if (new Set(ids).size !== ids.length) throw new Error('Artwork layer IDs must be unique.');
  for (const layer of value.layers) {
    if (layer.kind !== 'paths') continue;
    for (const element of layer.elements) {
      const commands = parsePath(element);
      if (!commands.some(([command]) => !/[mz]/i.test(command)) ||
          commands.some(([, ...args]) => !args.every(Number.isFinite))) {
        throw new Error(`Invalid artwork path in "${layer.id}".`);
      }
    }
  }
  return value;
}

export function revealedLayers(slots: readonly Slot[], state: SnapState) {
  return new Set(slots.flatMap(({ id, reveal }) => Object.hasOwn(state.placed, id) ? reveal ?? [] : []));
}

export function variantOnlyLayers(assembly: {
  slots: Pick<Slot, 'reveal'>[];
  finale?: Assembly['finale'];
  variants?: Pick<NonNullable<Assembly['variants']>[number], 'show'>[];
}) {
  const original = new Set(assembly.slots.flatMap(({ reveal }) => reveal ?? []));
  if (assembly.finale?.type === 'draw') {
    for (const id of assembly.finale.layers) original.add(id);
  }
  return new Set((assembly.variants ?? []).flatMap(({ show }) => show).filter((id) => !original.has(id)));
}
