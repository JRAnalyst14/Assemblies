import { gsap } from 'gsap';
import type { Assembly, Point, Slot } from '../engine/snap';
import { motion as timing } from '../ui/tokens';

const namespace = 'http://www.w3.org/2000/svg';
const width = 360;
const height = 520;

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string | number> = {}) {
  const element = document.createElementNS(namespace, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

function button(text: string) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = text;
  return element;
}

export function createExploded(host: HTMLElement, assembly: Assembly,
  select: (part: string) => void, placeSelection: (slot: Slot, keyboard: boolean) => void,
  drop: (part: string, slot?: Slot) => void) {
  const model = assembly.exploded!;
  const brakeFrames = model.brakeFrames;
  const machine = model.machineCycle;
  const labels = machine?.frames.map(({ label }) => label) ?? brakeFrames?.map(({ label }) => label) ??
    model.strokes!.map(({ stroke }) => stroke[0].toUpperCase() + stroke.slice(1));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.createElement('div');
  root.className = 'exploded-layout';
  const stage = document.createElement('div');
  stage.className = 'exploded-stage';
  const drawing = svg('svg', { viewBox: '0 0 360 520', 'aria-hidden': 'true' });
  const gas = svg('rect', { x: 131, y: 153, width: 98, height: 0 });
  const guides = svg('g');
  const shapes = svg('g');
  const arrow = svg('path', { class: 'engine-outline' });
  const spark = svg('path', { d: 'M180 138v8m-10-5 5 6m15-6-5 6', class: 'engine-spark' });
  drawing.append(gas, svg('path', { class: brakeFrames ? 'engine-outline brake-frame-outline' : 'engine-outline',
    d: model.outline }), guides, shapes, arrow, spark);
  const pressure = brakeFrames && svg('path', { d: model.parts.hose.shape, class: 'brake-pressure',
    transform: 'translate(' + model.parts.hose.assembled.x + ' ' + model.parts.hose.assembled.y + ')' });
  if (pressure) drawing.append(pressure);
  const brakeSpeed = brakeFrames && svg('path', { class: 'machine-indicator brake-speed' });
  const brakeHeat = brakeFrames && svg('path', { class: 'machine-indicator brake-heat' });
  if (brakeSpeed && brakeHeat) drawing.append(brakeSpeed, brakeHeat);
  const machineIndicator = svg('path', { class: 'machine-indicator' });
  const thrust = svg('path', { d: 'M261 428v-59m-9 12 9-12 9 12', class: 'machine-indicator' });
  const motorCurrent = machine?.kind === 'motor' ? svg('path', { class: 'machine-indicator motor-current' }) : undefined;
  if (machine) drawing.append(machineIndicator, thrust);
  if (motorCurrent) drawing.append(motorCurrent);
  stage.append(drawing);
  const tray = document.createElement('div');
  tray.className = 'exploded-tray';
  tray.setAttribute('role', 'group');
  tray.setAttribute('aria-label', machine ? assembly.title + ' parts' : brakeFrames ? 'Brake parts' : 'Engine parts');
  const controls = document.createElement('section');
  controls.className = 'stroke-controls';
  controls.setAttribute('aria-label', machine ? assembly.title + ' cycle' : brakeFrames ? 'Brake cycle' : 'Engine strokes');
  const strokeButtons = document.createElement('div');
  strokeButtons.className = 'stroke-buttons';
  const caption = document.createElement('p');
  caption.setAttribute('aria-live', 'polite');
  const states = document.createElement('p');
  const play = button('Play');
  strokeButtons.append(play);
  controls.append(strokeButtons, caption, states);
  root.append(stage, tray, controls);
  host.append(root);

  const pathFillRule = (id: string) => (brakeFrames && id === 'rotor') || (machine?.kind === 'motor' && id === 'coil')
    ? 'evenodd' : 'nonzero';
  const graphics = new Map(Object.entries(model.parts).map(([id, part]) => {
    const handleStart = brakeFrames && id === 'lever' ? part.shape.lastIndexOf('M') : -1;
    const fixedShape = handleStart > 0 ? part.shape.slice(0, handleStart) : part.shape;
    const partClass = machine?.kind === 'turbojet' && id === 'turbine' ? 'engine-part turbine-blades'
      : machine?.kind === 'refrigerator' && ['condenser', 'evaporator', 'tubing'].includes(id)
        ? 'engine-part refrigerant-line' : 'engine-part';
    const path = svg('path', { class: partClass, d: part.shape });
    path.setAttribute('fill-rule', pathFillRule(id));
    const group = svg('g', { 'data-exploded-part': id });
    group.append(path);
    if ((machine?.kind === 'motor' && id === 'shaft') || (machine?.kind === 'refrigerator' && id === 'tubing')) {
      shapes.prepend(group);
    } else shapes.append(group);
    const box = path.getBBox();
    const fit = Math.min(1, (part.ghost.width - 12) / box.width, (part.ghost.height - 12) / box.height);
    const handle = handleStart > 0 ? svg('path', { class: 'engine-part', d: part.shape.slice(handleStart) }) : undefined;
    if (handle) {
      path.setAttribute('d', fixedShape);
      group.append(handle);
    }
    const shift = { x: -box.x - box.width / 2, y: -box.y - box.height / 2 };
    const ghostTransform = 'translate(' + part.exploded.x + ' ' + part.exploded.y + ') scale(' +
      fit + ') translate(' + shift.x + ' ' + shift.y + ')';
    const ghost = svg('path', {
      class: machine?.kind === 'refrigerator' && id === 'tubing' ? 'engine-ghost tubing-preview' : 'engine-ghost',
      transform: ghostTransform, d: part.shape,
    });
    const guide = svg('line', { class: 'engine-leader', x1: part.exploded.x, y1: part.exploded.y,
      x2: part.assembled.x, y2: part.assembled.y });
    guides.append(guide, ghost);
    return [id, { group, path, fixedShape, handle, ghost, ghostTransform, part, fit, shift, box, partClass }];
  }));

  const targetSlots = new Map<Element, Slot>();
  const slotButtons = new Map(assembly.slots.map((slot) => {
    const { part } = graphics.get(slot.accepts)!;
    const target = button('');
    target.className = 'exploded-target';
    const badge = document.createElement('span');
    badge.className = 'exploded-slot-badge';
    badge.textContent = String(slot.order);
    badge.setAttribute('aria-hidden', 'true');
    target.append(badge);
    const label = assembly.parts.find(({ id }) => id === slot.accepts)!.label;
    target.setAttribute('aria-label', 'Step ' + slot.order + ' slot for ' + label);
    const bounds = { left: part.exploded.x / width, top: part.exploded.y / height,
      width: part.ghost.width / width, height: part.ghost.height / height };
    for (const [key, ratio] of Object.entries(bounds)) target.style.setProperty(key, ratio * 100 + '%');
    target.addEventListener('click', (event) => placeSelection(slot, event.detail === 0));
    stage.append(target);
    targetSlots.set(target, slot);
    return [slot.id, target];
  }));

  const floating = svg('path', { class: 'engine-part', visibility: 'hidden' });
  drawing.append(floating);
  const partButtons = new Map(assembly.parts.map(({ id, label }) => {
    const tile = button(label);
    const { box, part, fit, shift, partClass } = graphics.get(id)!;
    const icon = svg('svg', {
      viewBox: [box.x - 4, box.y - 4, box.width + 8, box.height + 8].join(' '), 'aria-hidden': 'true',
    });
    const iconClass = machine?.kind === 'refrigerator' && id === 'tubing' ? partClass + ' tubing-preview' : partClass;
    icon.append(svg('path', { class: iconClass, d: part.shape, 'fill-rule': machine?.kind === 'motor' ? pathFillRule(id) : 'nonzero' }));
    tile.prepend(icon);
    tray.append(tile);

    let pointer: { id: number; x: number; y: number; moved: boolean } | undefined;
    let ignoreClick = false;
    tile.addEventListener('click', () => {
      if (ignoreClick) ignoreClick = false;
      else select(id);
    });
    tile.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || !event.isPrimary) return;
      ignoreClick = false;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
      tile.setPointerCapture(event.pointerId);
    });
    tile.addEventListener('pointermove', (event) => {
      if (!pointer || pointer.id !== event.pointerId) return;
      if (!pointer.moved && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < 8) return;
      pointer.moved = true;
      const bounds = drawing.getBoundingClientRect();
      const x = (event.clientX - bounds.left) * width / bounds.width;
      const y = (event.clientY - bounds.top) * height / bounds.height;
      floating.setAttribute('d', part.shape);
      floating.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' + fit +
        ') translate(' + shift.x + ' ' + shift.y + ')');
      floating.setAttribute('visibility', 'visible');
    });
    tile.addEventListener('pointerup', (event) => {
      if (pointer?.id !== event.pointerId || !pointer.moved) return;
      ignoreClick = true;
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('button');
      drop(id, target ? targetSlots.get(target) : undefined);
    });
    tile.addEventListener('lostpointercapture', () => {
      pointer = undefined;
      floating.setAttribute('visibility', 'hidden');
    });
    return [id, tile];
  }));

  let joining: gsap.core.Timeline | undefined;
  let cycle: gsap.core.Tween | undefined;
  let current = -1;
  let phase = 0;
  let shown = false;
  let rotorAngle = 0;
  let lastPhase: number | undefined;

  function transform(id: string, point: Point, suffix = '') {
    graphics.get(id)?.group.setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ') ' + suffix);
  }

  function drawEngine(index: number, progress: number, still: boolean) {
    const stroke = model.strokes![index];
    const degrees = (index + progress) * stroke.rotation;
    const theta = degrees * Math.PI / 180;
    const crank = model.parts.crankshaft.assembled;
    const pin = { x: crank.x + 27 * Math.sin(theta), y: crank.y - 27 * Math.cos(theta) };
    const piston = { x: crank.x, y: pin.y - Math.sqrt(98 ** 2 - (pin.x - crank.x) ** 2) - 15 };
    const angle = Math.atan2(piston.x - pin.x, pin.y - piston.y - 15) * 180 / Math.PI;
    transform('crankshaft', crank, 'rotate(' + degrees + ')');
    transform('piston', piston);
    transform('rod', { x: piston.x, y: piston.y + 15 }, 'rotate(' + angle + ')');
    for (const [id, valve] of [['intake-valve', stroke.intake], ['exhaust-valve', stroke.exhaust]] as const) {
      const { x, y } = model.parts[id].assembled;
      transform(id, { x, y: y + (valve === 'open' ? 9 : 0) });
    }
    const flash = stroke.spark && (still || progress < 0.22);
    spark.style.display = flash ? '' : 'none';
    gas.dataset.gas = stroke.gas;
    gas.setAttribute('height', String(piston.y - 153));
    const base = piston.y + 8;
    const tip = base + (stroke.direction === 'down' ? 19 : -19);
    const tail = tip + (stroke.direction === 'down' ? -6 : 6);
    arrow.setAttribute('d', 'M252 ' + base + 'V' + tip + 'M247 ' + tail + 'L252 ' + tip + 'L257 ' + tail);
    Object.assign(stage.dataset, { stroke: stroke.stroke, piston: stroke.direction, intake: stroke.intake,
      exhaust: stroke.exhaust, spark: flash ? 'on' : 'off', gas: stroke.gas, rotation: String(Math.round(degrees)) });
    return 'Piston ' + stroke.direction + ' · Intake ' + stroke.intake + ' · Exhaust ' +
      stroke.exhaust + ' · Spark ' + (stroke.spark ? 'at start' : 'off') + ' · Crank +180°';
  }

  function drawBrake(index: number, progress: number, still: boolean) {
    const frame = brakeFrames![index];
    const previous = brakeFrames![Math.max(0, index - 1)];
    const mix = (start: number, end: number) => still ? end : start + (end - start) * Math.min(progress * 3, 1);
    const gap = 7 * mix(previous.padGap, frame.padGap);
    const extension = 7 * mix(previous.piston, frame.piston);
    const speed = mix(previous.rotorSpeed, frame.rotorSpeed);
    const angle = mix(previous.lever, frame.lever) * 21;
    const paired = (distance: number, size: number, height: number) =>
      `M${-distance - size} ${-height}h${size}v${height * 2}h${-size}ZM${distance} ${-height}h${size}v${height * 2}h${-size}Z`;
    const pad = 3 + gap;
    const hatch = [-1, 1].flatMap((side) => [-7, 0, 7].map((y) =>
      `M${side * (pad + 2)} ${y}l${side * 7} 4`)).join('');
    graphics.get('pads')!.path.setAttribute('d', paired(pad, 11, 12) + hatch);
    const pistonPosition = 27 - extension;
    graphics.get('pistons')!.path.setAttribute('d', [-pistonPosition, pistonPosition]
      .map((x) => `M${x - 6} 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0Z`).join(''));
    pressure!.style.opacity = String(mix(previous.pressure, frame.pressure));
    pressure!.style.strokeDashoffset = String(still ? 0 : -progress * 36);
    graphics.get('lever')!.handle?.setAttribute('transform', 'rotate(' + angle + ')');
    const nextPhase = index + progress;
    if (still) rotorAngle = index * 28;
    else if (lastPhase !== undefined) rotorAngle += ((nextPhase - lastPhase + 4) % 4) * speed * 320;
    lastPhase = still ? undefined : nextPhase;
    transform('rotor', model.parts.rotor.assembled, 'rotate(' + rotorAngle + ')');
    brakeSpeed!.setAttribute('d', index < 2 ? '' : frame.rotorSpeed < .5
      ? 'M104 304q7 11 15 16'
      : 'M93 289q6 24 26 36M102 291q6 17 20 27M112 293q4 11 14 19');
    brakeHeat!.setAttribute('d', frame.rotorSpeed < .5
      ? 'M208 249q-4-4 0-8t0-8M220 249q-4-4 0-8t0-8M232 249q-4-4 0-8t0-8' : '');
    Object.assign(stage.dataset, { brakeFrame: frame.label, lever: String(frame.lever), pressure: String(frame.pressure),
      piston: String(frame.piston), padGap: String(frame.padGap), rotorSpeed: String(frame.rotorSpeed),
      rotation: String(Math.round(rotorAngle)) });
    return 'Lever ' + (frame.lever ? 'pulled' : 'released') + ' · Pressure ' + (frame.pressure ? 'applied' : 'off') +
      ' · Pistons ' + (frame.piston ? 'extended' : 'retracted') + ' · Pads ' + (frame.padGap ? 'clear' : 'gripping') +
      ' · Rotor ' + (frame.rotorSpeed < 0.5 ? 'slow' : frame.rotorSpeed < 1 ? 'slowing' : 'fast');
  }

  function drawMachine(index: number, progress: number, still: boolean) {
    if (!machine) return '';
    const frame = machine.frames[index];
    if (current !== index) {
      if (current >= 0) graphics.get(machine.frames[current].active)?.group.classList.remove('machine-active');
      graphics.get(frame.active)!.group.classList.add('machine-active');
      machineIndicator.setAttribute('d', frame.indicator);
      stage.dataset.machineFrame = frame.label;
    }
    machineIndicator.style.opacity = String(still ? 1 : .76 + .24 * Math.sin(Math.PI * progress));
    if (machine.kind === 'turbojet') {
      const { pressure, temperature, shaftTurning, thrust: showThrust } = machine.frames[index];
      thrust.style.display = showThrust ? '' : 'none';
      const scale = still || !shaftTurning ? 1 : .72 + .28 * Math.cos(progress * Math.PI * 2);
      transform('shaft', model.parts.shaft.assembled, 'scale(' + scale + ' 1)');
      return 'Pressure ' + pressure + ' · Temperature ' + temperature +
        ' · Shaft ' + (shaftTurning ? 'turning' : 'still') + (showThrust ? ' · Thrust ↑' : '');
    }
    if (machine.kind === 'refrigerator') {
      const { phase, pressure, heat, location } = machine.frames[index];
      return location + ' · ' + phase + ' · Pressure ' + pressure +
        (heat === 'none' ? '' : ' · Heat ' + (heat === 'in' ? 'enters' : 'leaves'));
    }
    const { angle, current: currentDirection, force, rotation } = machine.frames[index];
    const neutral = force === 'none';
    if (current !== index && motorCurrent) {
      // With the field pointing right, out-of-page current pushes the left wire up.
      motorCurrent.setAttribute('d', neutral ? '' :
        'M125 196a5 5 0 1 0 10 0a5 5 0 1 0-10 0m5 0h.1M226 192l8 8m0-8-8 8');
    }
    const degrees = angle * (rotation === 'clockwise' ? 1 : -1);
    transform('coil', model.parts.coil.assembled, 'rotate(' + degrees + ') scale(1 ' + (neutral ? '.18' : '1') + ')');
    transform('commutator', model.parts.commutator.assembled, 'rotate(' + degrees + ')');
    return 'Angle ' + angle + '° · ' + (neutral
      ? 'Brush gap · Then ' + currentDirection + ' coil current'
      : 'Coil current ' + currentDirection + ' · ' + rotation + ' torque');
  }

  function draw(index: number, progress: number, still: boolean) {
    const status = machine ? drawMachine(index, progress, still)
      : brakeFrames ? drawBrake(index, progress, still) : drawEngine(index, progress, still);
    if (current === index) return;
    current = index;
    steps.forEach((step, rank) => step.setAttribute('aria-pressed', String(rank === index)));
    caption.textContent = (machine?.frames ?? brakeFrames ?? model.strokes!)[index].caption;
    states.textContent = status;
  }

  function stop() {
    cycle?.kill();
    cycle = undefined;
    lastPhase = undefined;
    play.textContent = 'Play';
  }
  function frame(index: number) {
    phase = index;
    draw(index, model.strokes?.[index].spark ? 0.16 : 0.72, true);
  }
  function start() {
    if (reduce.matches) return;
    const clock = { phase };
    play.textContent = 'Pause';
    cycle = gsap.to(clock, { phase: phase + labels.length, duration: labels.length * timing.machineFrame, ease: 'none', repeat: -1, onUpdate() {
      phase = clock.phase % labels.length;
      draw(Math.floor(phase), phase % 1, false);
    } });
  }
  const steps = labels.map((label, index) => {
    const step = button(label);
    strokeButtons.insertBefore(step, play);
    step.addEventListener('click', () => { stop(); frame(index); });
    return step;
  });
  play.addEventListener('click', () => cycle ? stop() : start());
  function motionChanged() {
    play.hidden = reduce.matches;
    if (reduce.matches && shown) {
      stop();
      frame(Math.max(0, current));
    }
    if (reduce.matches && joining?.isActive()) joining.progress(1);
  }
  reduce.addEventListener('change', motionChanged);

  function reset() {
    joining?.kill();
    stop();
    shown = false;
    current = -1;
    phase = 0;
    controls.hidden = true;
    drawing.setAttribute('viewBox', '0 0 360 520');
    tray.hidden = false;
    guides.style.display = '';
    spark.style.display = arrow.style.display = gas.style.display = 'none';
    if (pressure) pressure.style.opacity = '0';
    machineIndicator.style.display = thrust.style.display = 'none';
    if (motorCurrent) motorCurrent.setAttribute('d', '');
    if (brakeSpeed && brakeHeat) {
      brakeSpeed.setAttribute('d', '');
      brakeHeat.setAttribute('d', '');
    }
    for (const key of Object.keys(stage.dataset)) delete stage.dataset[key];
    for (const { group, path, fixedShape, handle, ghost, ghostTransform } of graphics.values()) {
      group.style.display = 'none';
      group.classList.remove('machine-active');
      path.setAttribute('d', fixedShape);
      handle?.removeAttribute('transform');
      group.setAttribute('transform', ghostTransform);
      ghost.style.display = '';
    }
    for (const target of slotButtons.values()) {
      target.disabled = false;
      target.hidden = false;
    }
  }
  reset();

  return {
    partButtons, slotButtons, reset,
    place(slot: Slot) {
      const { group, ghost } = graphics.get(slot.accepts)!;
      group.style.display = '';
      ghost.style.display = 'none';
      slotButtons.get(slot.id)!.disabled = true;
    },
    complete() {
      tray.hidden = true;
      guides.style.display = 'none';
      for (const target of slotButtons.values()) target.hidden = true;
      function ready() {
        shown = true;
        drawing.setAttribute('viewBox', machine ? '0 0 360 520' : brakeFrames ? '32 62 260 345' : '61 65 238 380');
        controls.hidden = false;
        if (machine) machineIndicator.style.display = '';
        else if (!brakeFrames) spark.style.display = arrow.style.display = gas.style.display = '';
        stage.dataset.assembled = 'true';
        frame(0);
        motionChanged();
        if (!reduce.matches) start();
      }
      if (reduce.matches) {
        for (const [id, { part }] of graphics) transform(id, part.assembled);
        ready();
        return;
      }
      joining = gsap.timeline({ onComplete: ready });
      for (const [id, { part, fit, shift }] of graphics) {
        const position = { ...part.exploded, scale: fit, dx: shift.x, dy: shift.y };
        joining.to(position, { ...part.assembled, scale: 1, dx: 0, dy: 0, duration: timing.machineJoin, ease: 'power2.inOut',
          onUpdate: () => transform(id, position, 'scale(' + position.scale + ') translate(' +
            position.dx + ' ' + position.dy + ')') }, 0);
      }
    },
    displayVariant() {},
    destroy() {
      reset();
      reduce.removeEventListener('change', motionChanged);
      root.remove();
    },
  };
}
