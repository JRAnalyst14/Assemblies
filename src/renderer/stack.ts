import { revealedLayers, variantOnlyLayers, type Artwork } from '../engine/artwork';
import type { Assembly, Part, Slot, SnapState, Variant } from '../engine/snap';
import { createArtwork } from './artwork';
import { createPartArt } from '../ui/cook-tray';

export function createStack(host: HTMLElement, assembly: Assembly, artwork: Artwork | undefined,
  onSelect: (id: string) => void, onPlace: (slot: Slot, keyboard: boolean) => void,
  onDrop: (id: string, slot: Slot) => void) {
  const layout = document.createElement('div');
  layout.className = 'stack-layout';
  const session = assembly.timelineStyle === 'session';
  layout.classList.toggle('session-timeline', session);
  const bench = document.createElement('div');
  bench.className = 'stack-bench';
  bench.setAttribute('role', 'group');
  bench.setAttribute('aria-label', session ? 'Session blocks on the bench' : 'Code blocks on the bench');
  const slots = document.createElement('div');
  slots.className = 'stack-slots';
  const figure = document.createElement('figure');
  figure.className = 'stack-artwork';
  const drawing = artwork && createArtwork(artwork);
  if (drawing) {
    drawing.svg.setAttribute('role', 'img');
    drawing.svg.setAttribute('aria-label', artwork?.title ?? 'Diamond grid artwork');
    drawing.svg.removeAttribute('aria-hidden');
    figure.append(drawing.svg);
  } else figure.hidden = true;
  if (artwork?.credit) {
    const credit = document.createElement('figcaption');
    credit.textContent = artwork.credit;
    figure.append(credit);
  }
  layout.append(bench, slots, figure);
  host.append(layout);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const animations: Animation[] = [];
  const shown = new Set<string>();
  const alternatives = variantOnlyLayers(assembly);
  let draggedPart: string | undefined;
  const parts = new Map(assembly.parts.map((part) => [part.id, part]));
  const copyBadges = new Map<string, HTMLSpanElement>();
  function showPart(button: HTMLButtonElement, part: Part) {
    button.textContent = part.label;
    if (session && part.icon) button.prepend(createPartArt(part.icon));
  }
  const partButtons = new Map(assembly.parts.map((part) => {
    const button = document.createElement('button');
    button.type = 'button';
    showPart(button, part);
    button.setAttribute('aria-label', part.label);
    if ((part.copies ?? 1) > 1) {
      const badge = document.createElement('span');
      badge.className = 'stack-copy-count';
      badge.setAttribute('aria-hidden', 'true');
      button.append(badge);
      copyBadges.set(part.id, badge);
    }
    button.classList.toggle('mono', !!part.mono);
    button.addEventListener('click', () => onSelect(part.id));
    button.draggable = true;
    button.addEventListener('dragstart', (event) => {
      draggedPart = part.id;
      event.dataTransfer?.setData('text/plain', part.label);
    });
    button.addEventListener('dragend', () => { draggedPart = undefined; });
    bench.append(button);
    return [part.id, button];
  }));
  const orderedSlots = session ? assembly.slots.toSorted((a, b) => a.order - b.order) : assembly.slots;
  const slotButtons = new Map(orderedSlots.map((slot) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = String(slot.order);
    button.style.setProperty('--indent', String(slot.indent ?? 0));
    button.setAttribute('aria-label', `Step ${slot.order} slot for ${parts.get(slot.accepts)!.label}`);
    button.addEventListener('click', (event) => onPlace(slot, event.detail === 0));
    button.addEventListener('dragover', (event) => { if (draggedPart) event.preventDefault(); });
    button.addEventListener('drop', (event) => {
      if (!draggedPart) return;
      event.preventDefault();
      onDrop(draggedPart, slot);
      draggedPart = undefined;
    });
    slots.append(button);
    return [slot.id, button];
  }));

  function show(id: string, delay = 0, duration = 200, draw = false) {
    const info = drawing?.groups.get(id);
    if (!info) return;
    shown.add(id);
    info.group.dataset.revealed = 'true';
    info.group.style.opacity = String(info.opacity);
    if (motion.matches) return;
    if (!draw) {
      animations.push(info.group.animate([{ opacity: 0.12 * info.opacity }, { opacity: info.opacity }],
        { duration, easing: 'ease-out' }));
      return;
    }
    for (const shape of info.group.querySelectorAll<SVGGeometryElement>('path, line')) {
      const length = `${shape.getTotalLength()}px`;
      animations.push(shape.animate([
        { strokeDasharray: length, strokeDashoffset: length, opacity: 0 },
        { strokeDasharray: length, strokeDashoffset: '0px', opacity: 1 },
      ], { delay, duration, easing: 'ease-in-out', fill: 'backwards' }));
    }
  }

  function stopAnimations() {
    for (const animation of animations.splice(0)) animation.cancel();
  }
  motion.addEventListener('change', stopAnimations);

  function updateCopies(id: string, remaining: number) {
    const badge = copyBadges.get(id);
    if (!badge) return;
    badge.textContent = `x${remaining}`;
    badge.hidden = remaining <= 1;
  }

  function reset() {
    draggedPart = undefined;
    bench.hidden = false;
    stopAnimations();
    shown.clear();
    for (const part of parts.values()) updateCopies(part.id, part.copies ?? 1);
    for (const [id, { group, opacity }] of drawing?.groups ?? []) {
      delete group.dataset.revealed;
      group.style.opacity = String(alternatives.has(id) ? 0 : opacity * 0.12);
    }
    for (const { id, order } of assembly.slots) {
      const button = slotButtons.get(id)!;
      button.textContent = String(order);
      button.disabled = false;
      button.classList.remove('mono');
    }
  }
  reset();
  return {
    partButtons, slotButtons, reset,
    place(slot: Slot, partId: string, state: SnapState, remaining: number) {
      const button = slotButtons.get(slot.id)!;
      const part = parts.get(partId)!;
      button.disabled = true;
      showPart(button, part);
      button.classList.toggle('mono', !!part.mono);
      updateCopies(partId, remaining);
      for (const id of revealedLayers(assembly.slots, state)) {
        if (!shown.has(id)) show(id);
      }
    },
    complete() {
      bench.hidden = true;
      if (assembly.finale?.type !== 'draw') return;
      const duration = 2500 / assembly.finale.layers.length;
      assembly.finale.layers.forEach((id, index) => show(id, index * duration, duration, true));
    },
    displayVariant(variant?: Variant) {
      if (!drawing) return;
      const starts = new Map([...drawing.groups].map(([id, { group }]) => [id, Number(getComputedStyle(group).opacity)]));
      stopAnimations();
      for (const [id, { group, opacity }] of drawing.groups) {
        const visible = variant?.show.includes(id) || (shown.has(id) && !variant?.hide.includes(id));
        const end = visible ? opacity : variant?.hide.includes(id) || alternatives.has(id) ? 0 : opacity * 0.12;
        group.style.opacity = String(end);
        const start = starts.get(id)!;
        if (start !== end && !motion.matches) {
          animations.push(group.animate([{ opacity: start }, { opacity: end }], { duration: 220, easing: 'ease-in-out' }));
        }
      }
    },
    destroy() {
      stopAnimations();
      motion.removeEventListener('change', stopAnimations);
      layout.remove();
    },
  };
}
