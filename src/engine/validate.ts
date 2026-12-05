import Ajv from 'ajv';
import schema from '../../schema/assembly.schema.json' with { type: 'json' };
import type { Assembly } from './snap.ts';

const ajv = new Ajv({ allErrors: true });
const validate = ajv.compile<Assembly>(schema);

export function validateAssembly(value: unknown): Assembly {
  if (!validate(value)) throw new Error(ajv.errorsText(validate.errors));

  const { part, slots, width, height } = value;
  if (new Set(slots.map(({ id }) => id)).size !== slots.length) {
    throw new Error('Slot IDs must be unique.');
  }
  if (slots.filter(({ accepts }) => accepts === part.id).length !== 1) {
    throw new Error('Exactly one slot must accept the part.');
  }
  const half = part.size / 2;
  if ([part, ...slots].some(({ x, y }) =>
    x < half || y < half || x > width - half || y > height - half,
  )) {
    throw new Error('The part and slots must fit within the canvas.');
  }
  return value;
}
