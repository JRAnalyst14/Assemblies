import Ajv from 'ajv';
import parsePath from 'parse-svg-path';
import schema from '../../schema/assembly.schema.json' with { type: 'json' };
import type { Assembly } from './snap.ts';

const ajv = new Ajv({ allErrors: true });
const validate = ajv.compile<Assembly>(schema);

export function validateAssembly(value: unknown): Assembly {
  if (!validate(value)) throw new Error(ajv.errorsText(validate.errors));
  for (const source of value.sources ?? []) {
    if (!URL.canParse(source.url)) throw new Error(`Invalid recipe source URL for "${source.name}".`);
  }
  if (value.silhouette) {
    try {
      const commands = parsePath(value.silhouette);
      if (!commands.some(([command]) => !/[mz]/i.test(command)) ||
          commands.some(([, ...args]) => !args.every(Number.isFinite))) {
        throw new Error('Missing drawing commands or non-finite coordinates.');
      }
    } catch (cause) {
      throw new Error('The silhouette must be a valid closed SVG path.', { cause });
    }
  }

  const { id, parts, slots, canvas } = value;
  const partIds = new Set(parts.map((part) => part.id));
  const ids = [id, ...parts.map((part) => part.id), ...slots.map((slot) => slot.id)];
  if (new Set(ids).size !== ids.length) throw new Error('Assembly, part, and slot IDs must be unique.');

  const accepted = new Set<string>();
  const orders = new Set<number>();
  for (const slot of slots) {
    if (!partIds.has(slot.accepts)) throw new Error(`Slot "${slot.id}" accepts an unknown part.`);
    if (accepted.has(slot.accepts)) throw new Error(`Part "${slot.accepts}" is used by more than one slot.`);
    if (slot.x < 0 || slot.x > canvas.width || slot.y < 0 || slot.y > canvas.height) {
      throw new Error(`Slot "${slot.id}" is outside the canvas.`);
    }
    accepted.add(slot.accepts);
    orders.add(slot.order);
  }
  if ([...orders].some((order) => order > orders.size)) {
    throw new Error('Slot orders must be contiguous from 1.');
  }
  return value;
}
