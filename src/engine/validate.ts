import { validateIslOrientation } from './isl-orientation.ts';
import Ajv from 'ajv';
import parsePath from 'parse-svg-path';
import schema from '../../schema/assembly.schema.json' with { type: 'json' };
import type { Assembly, BrakeFrame, MachineCycle, Stroke } from './snap.ts';
import { findSection, sections } from './sections.ts';
import { artworkId, validateArtwork } from './artwork.ts';

const ajv = new Ajv({ allErrors: true });
const validate = ajv.compile<Assembly>(schema);

function connectionKey(from: string, to: string) {
  return JSON.stringify([from, to].sort());
}

function validateConnections({ slots, links = [], finale }: Assembly) {
  const slotIds = new Set(slots.map(({ id }) => id));
  const connections = new Set<string>();
  for (const { from, to } of links) {
    if (!slotIds.has(from) || !slotIds.has(to)) throw new Error('A link references an unknown slot ID.');
    if (from === to) throw new Error(`Slot "${from}" cannot link to itself.`);
    const key = connectionKey(from, to);
    if (connections.has(key)) throw new Error(`Duplicate link between "${from}" and "${to}".`);
    connections.add(key);
  }
  if (finale?.type !== 'packet') return;

  for (const [index, slot] of finale.path.entries()) {
    if (!slotIds.has(slot)) throw new Error(`The packet path references unknown slot "${slot}".`);
    const previous = finale.path[index - 1];
    if (index > 0 && !connections.has(connectionKey(previous, slot))) {
      throw new Error(`No link connects "${previous}" and "${slot}" in the packet path.`);
    }
  }
}

function validateStrokes(strokes: Stroke[]) {
  if (strokes.some(({ intake, exhaust }) => intake === 'open' && exhaust === 'open')) {
    throw new Error('Both valves cannot open in the same stroke.');
  }
  if (strokes.filter(({ stroke }) => stroke === 'power').length !== 1) throw new Error('Expected one power stroke.');
  if (strokes.some(({ stroke, spark }) => spark !== (stroke === 'power'))) throw new Error('Spark belongs to the power stroke.');
  if (strokes.reduce((sum, { rotation }) => sum + rotation, 0) !== 720 ||
      strokes.some(({ rotation }) => rotation !== 180)) throw new Error('Expected 720 degrees in four half-turns.');
  if (strokes.some(({ direction }, index) => direction === strokes[(index + 1) % 4].direction)) {
    throw new Error('Piston direction must alternate.');
  }
  if (strokes.map(({ stroke }) => stroke).join(',') !== 'intake,compression,power,exhaust') {
    throw new Error('Strokes must follow the four-stroke cycle.');
  }
}

function validateBrakeFrames(version: number, frames: BrakeFrame[]) {
  const [rest, pull, grip, slow] = frames;
  if (version < 24 || frames.map(({ label }) => label).join(',') !== 'Rest,Pull lever,Pads grip,Wheel slows') {
    throw new Error('Brake frames must follow the four-step cycle.');
  }
  if (rest.padGap <= 0 || grip.padGap !== 0 || slow.padGap !== 0) {
    throw new Error('Pad gap must be open at rest and closed once gripping.');
  }
  if (grip.rotorSpeed > pull.rotorSpeed || slow.rotorSpeed > grip.rotorSpeed) {
    throw new Error('Rotor speed must be non-increasing after the lever is pulled.');
  }
  if (rest.lever !== 0 || rest.piston !== 0 || pull.lever <= 0 ||
      frames.some(({ lever, piston }, index) => piston > 0 && (index === 0 || lever <= 0))) {
    throw new Error('Pistons cannot extend before the lever is pulled.');
  }
}

function validateMachineCycle(cycle: MachineCycle, parts: ReadonlySet<string>, version: number) {
  if (version < 27 || cycle.frames.some(({ active, indicator }) =>
    !parts.has(active) || !parsePath(indicator).some(([command]) => !/[mz]/i.test(command)))) {
    throw new Error('Invalid machine frame artwork or schema version.');
  }
  const labels = {
    turbojet: 'Intake,Compress,Burn,Expand,Exhaust',
    refrigerator: 'Compress,Condense,Expand,Evaporate',
    motor: 'Current flows,Commutator flips,Coil turns,Commutator flips again,Keeps spinning',
  } as const;
  if (cycle.frames.map(({ label }) => label).join(',') !== labels[cycle.kind]) throw new Error('Machine frames are out of order.');
  if (cycle.kind === 'turbojet') {
    const [intake, compress, burn, expand, exhaust] = cycle.frames;
    const level = ['low', 'medium', 'high', 'peak'];
    if (cycle.frames.filter(({ pressure }) => pressure === 'peak').length !== 1 || compress.pressure !== 'peak' ||
      level.indexOf(compress.pressure) <= level.indexOf(intake.pressure) ||
      level.indexOf(expand.pressure) >= level.indexOf(burn.pressure) ||
      level.indexOf(exhaust.pressure) > level.indexOf(expand.pressure)) throw new Error('Invalid turbojet pressure sequence.');
    if (burn.temperature !== 'peak' || cycle.frames.filter(({ temperature }) => temperature === 'peak').length !== 1) {
      throw new Error('Temperature must peak in Burn.');
    }
    if (!compress.shaftTurning || !expand.shaftTurning) throw new Error('The shaft must turn during Compress and Expand.');
    if (cycle.frames.some(({ thrust }, index) => thrust !== (index === 4))) throw new Error('Thrust appears only at Exhaust.');
  } else if (cycle.kind === 'refrigerator') {
    if (cycle.frames.map(({ heat }) => heat).join(',') !== 'none,out,none,in') throw new Error('Invalid refrigerator heat direction.');
    if (cycle.frames.map(({ phase }) => phase).join(',') !== 'vapour,liquid,cold mixture,vapour') {
      throw new Error('Invalid refrigerator phase sequence.');
    }
    const last = cycle.frames.at(-1)!;
    if (last.phase !== cycle.inlet.phase || last.pressure !== cycle.inlet.pressure ||
      cycle.frames.map(({ pressure }) => pressure).join(',') !== 'high,high,low,low') {
      throw new Error('The refrigerator loop must return to its low-pressure inlet state.');
    }
  } else {
    const first = cycle.frames[0];
    for (const [index, frame] of cycle.frames.entries()) {
      if (frame.angle !== index * 90) throw new Error('Coil angles must advance by 90 degrees.');
      if (frame.rotation !== first.rotation) throw new Error('Motor rotation cannot reverse.');
      const neutral = frame.angle % 180 === 90;
      if ((frame.force === 'none') !== neutral) throw new Error('Motor force must disappear at the neutral contact gap.');
      const changed = index > 0 && frame.current !== cycle.frames[index - 1].current;
      if (changed !== neutral) throw new Error('Current must reverse only at each neutral position, a half turn apart.');
    }
  }
}

export function validateAssembly(value: unknown, artworks?: ReadonlyMap<string, unknown>): Assembly {
  if (!validate(value)) throw new Error(ajv.errorsText(validate.errors));
  if (value.completionText !== undefined && (value.schemaVersion < 26 || !value.completionText.trim())) {
    throw new Error('completionText requires schema version 26 and a non-blank sentence.');
  }
  const draws = value.finale?.type === 'draw' ? value.finale.layers : [];
  const reveals = value.slots.flatMap(({ reveal }) => reveal ?? []);
  const variantLayers = (value.variants ?? []).flatMap(({ show, hide }) => [...show, ...hide]);
  if (value.artworkRef) {
    const artwork = artworks?.get(artworkId(value.artworkRef));
    if (!artwork) throw new Error(`Artwork "${value.artworkRef}" does not exist.`);
    const layers = new Map(validateArtwork(artwork).layers.map((layer) => [layer.id, layer]));
    for (const id of [...reveals, ...draws, ...variantLayers]) {
      if (!layers.has(id)) throw new Error(`Unknown artwork layer "${id}".`);
    }
    for (const id of draws) {
      if (layers.get(id)?.kind === 'dots') throw new Error(`Finale layer "${id}" needs a drawable stroke.`);
    }
  } else if (reveals.length || draws.length || variantLayers.length) {
    throw new Error('Artwork layer references require artworkRef.');
  }
  if (value.variants !== undefined && !value.language) throw new Error('Variants require an assembly language.');
  if (value.dataPicture) {
    const { frames } = value.dataPicture;
    if (value.schemaVersion < 23 || value.layout !== 'stack' || !value.language || value.artworkRef ||
        frames.length !== value.slots.length || value.slots.some(({ code }) => !code?.length) ||
        new Set(value.slots.map(({ order }) => order)).size !== frames.length) {
      throw new Error('A data picture needs one frame per sequential code block and no artwork reference.');
    }
    if (frames.some(({ watch }) => /[\r\n]/.test(watch))) throw new Error('Data picture watches must be single-line expressions.');
  }
  for (const variant of value.variants ?? []) {
    if ((value.dataPicture && (variant.expectError || variant.pictureValues?.length !== value.dataPicture.frames.length)) ||
        (!value.dataPicture && variant.pictureValues)) throw new Error('Variant data picture frames must match the base picture.');
  }
  const variantIds = new Set<string>();
  const variantSlots = new Set(value.slots.map(({ id }) => id));
  for (const { id, changes, show, hide } of value.variants ?? []) {
    if (variantIds.has(id)) throw new Error(`Duplicate variant ID "${id}".`);
    variantIds.add(id);
    for (const slot of Object.keys(changes)) {
      if (!variantSlots.has(slot)) throw new Error(`Variant "${id}" references unknown slot "${slot}".`);
    }
    if (show.some((layer) => hide.includes(layer))) {
      throw new Error(`Variant "${id}" both shows and hides the same artwork layer.`);
    }
  }
  if (!findSection(value.section)) throw new Error(`Unknown section "${value.section}".`);
  if (value.section === 'communication' && !value.learningAid) throw new Error('Communication lessons need learning resources.');
  if (value.learningAid?.some(({ url }) => !url.startsWith('https://') || !URL.canParse(url))) {
    throw new Error('Learning resources need HTTPS URLs.');
  }
  if (value.layout === 'handshape' ? value.schemaVersion < 25 ||
      value.parts.some(({ handshape, label }) => !handshape || handshape !== label) :
      value.parts.some(({ handshape }) => !!handshape)) throw new Error('Handshape parts require the handshape layout.');
  if (value.handshapeLanguage !== undefined && value.layout !== 'handshape') {
    throw new Error('A handshape language requires the handshape layout.');
  }
  if (value.layout === 'handshape' && value.series?.id === 'indian-sign-language' && value.handshapeLanguage !== 'isl') {
    throw new Error('ISL series handshapes must use the ISL catalog.');
  }
  if (value.diagram && (!value.links?.length || value.layout || value.silhouette)) {
    throw new Error('A diagram requires the connector layout.');
  }
  if (value.diagram?.messages && value.diagram.lanes.length !== 2) {
    throw new Error('A message diagram requires two lanes.');
  }
  if (value.finale?.type === 'packet' && value.finale.locked && !value.diagram?.messages) {
    throw new Error('A locked packet finale requires a message diagram.');
  }
  if (value.timelineStyle && value.layout !== 'timeline') throw new Error('timelineStyle requires timeline layout.');
  if (!value.silhouette && (value.silhouetteDetails || value.finale?.type === 'blend' ||
      value.finale?.type === 'steam' || value.finale?.type === 'bubbles')) {
    throw new Error('Silhouette details and drink finales require a silhouette.');
  }
  if (value.language) {
    if (value.expectedOutput === undefined) throw new Error('A code lesson requires expectedOutput.');
    if (!value.slots.some(({ code }) => code?.length)) {
      throw new Error('A code lesson requires code in at least one slot.');
    }
  } else if (value.slots.some(({ code }) => code !== undefined)) {
    throw new Error('Slot code requires an assembly language.');
  }
  for (const part of value.parts) {
    if (!part.sources) continue;
    if (new Set(part.sources.map(({ url }) => url)).size !== part.sources.length ||
        part.sources.some(({ url }) => !url.startsWith('https://') || !URL.canParse(url))) {
      throw new Error('Part sources need distinct HTTPS URLs: ' + part.id);
    }
  }
  for (const source of value.sources ?? []) {
    if (!URL.canParse(source.url)) throw new Error(`Invalid recipe source URL for "${source.name}".`);
  }
  for (const [path, label] of [[value.silhouette, 'silhouette'], [value.silhouetteDetails, 'silhouetteDetails']]) {
    if (!path) continue;
    try {
      const commands = parsePath(path);
      if (!commands.some(([command]) => !/[mz]/i.test(command)) ||
          commands.some(([, ...args]) => !args.every(Number.isFinite))) {
        throw new Error('Missing drawing commands or non-finite coordinates.');
      }
    } catch (cause) {
      throw new Error(`The ${label} must be a valid SVG path.`, { cause });
    }
  }

  const { id, parts, slots, canvas } = value;
  const partIds = new Set(parts.map((part) => part.id));
  if ((value.layout === 'exploded') !== !!value.exploded) throw new Error('Exploded layout requires exploded data.');
  if (value.exploded) {
    const { outline, parts: positions, strokes, brakeFrames, machineCycle } = value.exploded;
    if ([strokes, brakeFrames, machineCycle].filter(Boolean).length !== 1) throw new Error('Choose one exploded stepper.');
    if (Object.keys(positions).length !== partIds.size || [...partIds].some((part) => !Object.hasOwn(positions, part))) {
      throw new Error('Exploded positions must match the assembly parts.');
    }
    const ghosts = Object.values(positions);
    for (const path of [outline, ...ghosts.map(({ shape }) => shape)]) {
      if (!parsePath(path).some(([command]) => !/[mz]/i.test(command))) throw new Error('Invalid exploded SVG path.');
    }
    for (const [index, { exploded, assembled, ghost }] of ghosts.entries()) {
      if (assembled.x < 0 || assembled.x > 360 || assembled.y < 0 || assembled.y > 520 ||
          exploded.x - ghost.width / 2 < 0 || exploded.x + ghost.width / 2 > 360 ||
          exploded.y - ghost.height / 2 < 0 || exploded.y + ghost.height / 2 > 520) {
        throw new Error('An exploded position is outside the stage.');
      }
      if (ghosts.slice(0, index).some((other) =>
        Math.abs(exploded.x - other.exploded.x) < (ghost.width + other.ghost.width) / 2 + 10 &&
        Math.abs(exploded.y - other.exploded.y) < (ghost.height + other.ghost.height) / 2 + 10)) {
        throw new Error('Exploded ghost slots need a gap.');
      }
    }
    if (machineCycle) {
      validateMachineCycle(machineCycle, partIds, value.schemaVersion);
    } else if (brakeFrames) {
      validateBrakeFrames(value.schemaVersion, brakeFrames);
    } else if (strokes) {
      validateStrokes(strokes);
    }
  }

  const ids = [id, ...parts.map((part) => part.id), ...slots.map((slot) => slot.id)];
  if (new Set(ids).size !== ids.length) throw new Error('Assembly, part, and slot IDs must be unique.');

  const accepted = new Map<string, number>();
  const orders = new Set<number>();
  for (const slot of slots) {
    if (!partIds.has(slot.accepts)) throw new Error(`Slot "${slot.id}" accepts an unknown part.`);
    if (value.timelineStyle === 'intervals' && slot.recipe?.minutes === undefined) {
      throw new Error(`Interval "${slot.id}" requires recipe.minutes.`);
    }
    if (slot.x < 0 || slot.x > canvas.width || slot.y < 0 || slot.y > canvas.height) {
      throw new Error(`Slot "${slot.id}" is outside the canvas.`);
    }
    accepted.set(slot.accepts, (accepted.get(slot.accepts) ?? 0) + 1);
    orders.add(slot.order);
  }
  for (const part of parts) {
    const count = accepted.get(part.id) ?? 0;
    const copies = part.copies ?? 1;
    if (count !== copies) {
      throw new Error(`Part "${part.id}" declares ${copies} ${copies === 1 ? 'copy' : 'copies'} but has ${count} accepting ${count === 1 ? 'slot' : 'slots'}.`);
    }
  }
  if ([...orders].some((order) => order > orders.size)) {
    throw new Error('Slot orders must be contiguous from 1.');
  }
  for (const order of Object.keys(value.groups ?? {})) {
    if (slots.filter((slot) => String(slot.order) === order).length < 2) {
      throw new Error(`Group "${order}" must reference a parallel step.`);
    }
  }
  validateConnections(value);
  validateIslOrientation(value);
  return value;
}

export function validateSeries(assemblies: Assembly[]): void {
  const catalog = new Map<string, { title: string; positions: Set<number> }>();
  for (const { series } of assemblies) {
    if (!series) continue;
    const group = catalog.get(series.id) ?? { title: series.title, positions: new Set<number>() };
    if (group.title !== series.title) throw new Error(`Series "${series.id}" has conflicting titles.`);
    if (group.positions.has(series.position)) {
      throw new Error(`Series "${series.id}" has duplicate position ${series.position}.`);
    }
    group.positions.add(series.position);
    catalog.set(series.id, group);
  }
}

export function validateCatalog(assemblies: Assembly[], sectionIds = sections.map(({ id }) => id)) {
  const ids = new Set(['all']);
  for (const id of [
    ...sectionIds,
    ...assemblies.map(({ id }) => id),
    ...new Set(assemblies.flatMap(({ series }) => series ? [series.id] : [])),
  ]) {
    if (!/^[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*$/.test(id)) {
      throw new Error(`Invalid route ID "${id}". Use ASCII letters, digits, and hyphens.`);
    }
    if (ids.has(id)) throw new Error(`Route ID "${id}" is reserved or already in use.`);
    ids.add(id);
  }
  if (assemblies.filter(({ featured }) => featured).length > 1) {
    throw new Error('Only one assembly may be featured.');
  }
  const assemblyIds = new Set(assemblies.map(({ id }) => id));
  for (const { id, nextLesson, relatedLesson } of assemblies) {
    if (nextLesson && (nextLesson === id || !assemblyIds.has(nextLesson))) {
      throw new Error(`Assembly "${id}" has an invalid nextLesson "${nextLesson}".`);
    }
    if (relatedLesson && (relatedLesson === id || !assemblyIds.has(relatedLesson))) {
      throw new Error(`Assembly "${id}" has an invalid relatedLesson "${relatedLesson}".`);
    }
  }
  validateSeries(assemblies);
}
