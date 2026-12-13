import { isIslLesson } from '../engine/isl-orientation';
import { revealedLayers, variantOnlyLayers, type Artwork } from '../engine/artwork';
import type { Assembly, Part, Slot, SnapState, Variant } from '../engine/snap';
import { createArtwork } from './artwork';
import { renderDataPicture } from './data-picture';
import { createPartArt } from '../ui/cook-tray';
import { motion as timing } from '../ui/tokens';
import { handshapesFor } from '../engine/handshapes';
import { handSvg } from './handshape';
import { createHandshapeReviewNotes } from '../ui/learning-aid';

export function createStack(host: HTMLElement, assembly: Assembly, artwork: Artwork | undefined,
  onSelect: (id: string) => void, onPlace: (slot: Slot, keyboard: boolean) => void,
  onDrop: (id: string, slot: Slot) => void) {
  const layout = document.createElement('div');
  layout.className = 'stack-layout';
  const session = !!assembly.timelineStyle;
  const defence = assembly.section === 'systems';
  const communication = assembly.section === 'communication';
  const reviewOptions = import.meta.env.DEV || import.meta.env.MODE === 'preview'
    ? new URLSearchParams(location.search) : undefined;
  const revealHandshapeLabels = reviewOptions?.get('reveal') === '1';
  const orientation = isIslLesson(assembly.id) && assembly.layout !== 'handshape';
  const lessonHands = handshapesFor(assembly);
  layout.classList.toggle('isl-orientation', orientation);
  const handshape = assembly.layout === 'handshape';
  const intervals = assembly.timelineStyle === 'intervals';
  layout.classList.toggle('session-timeline', session);
  layout.classList.toggle('defence-stack', defence);
  layout.classList.toggle('communication-stack', communication);
  layout.classList.toggle('handshape-stack', handshape);
  layout.classList.toggle('isl-handshape-stack', assembly.handshapeLanguage === 'isl');
  const bench = document.createElement('div');
  bench.className = 'stack-bench';
  bench.setAttribute('role', 'group');
  bench.setAttribute('aria-label', session ? 'Session blocks on the bench' :
    defence ? 'Security layers on the bench' : handshape ? 'Handshapes on the bench' :
      orientation ? 'ISL map parts on the bench' : communication ? 'Parts of a sign on the bench' : 'Code blocks on the bench');
  const slots = document.createElement('div');
  slots.className = 'stack-slots';
  if (communication) {
    slots.setAttribute('role', 'group');
    const word = assembly.slots.toSorted((a, b) => a.order - b.order)
      .map(({ accepts }) => assembly.parts.find(({ id }) => id === accepts)!.label).join('');
    slots.setAttribute('aria-label', handshape ? 'Spell ' + word : orientation ? 'ISL learning map' : 'Sign recipe card');
  }
  slots.classList.toggle('interval-strip', intervals);
  if (intervals) {
    slots.setAttribute('role', 'group');
    slots.setAttribute('aria-label', 'Interval strip');
  }
  const figure = document.createElement('figure');
  figure.className = 'stack-artwork';
  const picture = assembly.dataPicture;
  layout.classList.toggle('data-stack', !!picture);
  let pictureStep = 0;
  const pictureHost = document.createElement('div');
  if (picture) {
    pictureHost.className = 'data-picture';
    pictureHost.setAttribute('role', 'group');
    pictureHost.setAttribute('aria-label', 'Data picture');
    figure.append(pictureHost);
  }
  const drawing = artwork && createArtwork(artwork);
  if (drawing) {
    drawing.svg.setAttribute('role', 'img');
    drawing.svg.setAttribute('aria-label', artwork?.title ?? 'Diamond grid artwork');
    drawing.svg.removeAttribute('aria-hidden');
    figure.append(drawing.svg);
  } else figure.hidden = !picture;
  if (artwork?.credit) {
    const credit = document.createElement('figcaption');
    credit.textContent = artwork.credit;
    figure.append(credit);
  }
  layout.append(bench, slots, figure);
  if (handshape) {
    const hands = [...new Set(assembly.parts.map(({ handshape: id }) => id!))]
      .map((id) => lessonHands.get(id)!);
    const notes = createHandshapeReviewNotes(assembly.title, hands);
    if (notes) layout.append(notes);
  }
  host.append(layout);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const animations: Animation[] = [];
  const shown = new Set<string>();
  const alternatives = variantOnlyLayers(assembly);
  let draggedPart: string | undefined;
  const targets = new Map<Element, Slot>();
  const parts = new Map(assembly.parts.map((part) => [part.id, part]));
  const copyBadges = new Map<string, HTMLSpanElement>();
  function addMapBadge(button: HTMLButtonElement, order: number) {
    const badge = document.createElement('span');
    badge.className = 'method-badge';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = String(order);
    button.prepend(badge);
  }

  function showPart(button: HTMLButtonElement, part: Part, placed = false) {
    if (part.handshape) {
      const hand = lessonHands.get(part.handshape)!;
      button.innerHTML = handSvg(hand, { size: assembly.handshapeLanguage === 'isl' ? 140 : 110 });
      if (placed || revealHandshapeLabels) {
        const letter = document.createElement('span');
        letter.className = 'handshape-letter';
        letter.textContent = part.label;
        button.append(letter);
      }
      if (hand.status === 'draft' && reviewOptions) {
        const ribbon = document.createElement('span');
        ribbon.className = 'hand-draft-ribbon';
        ribbon.textContent = 'Draft, not reviewed';
        button.append(ribbon);
      }
      return;
    }
    if (!session && !defence && !communication) {
      button.textContent = part.label;
      return;
    }
    const name = document.createElement('span');
    name.className = 'session-part-name';
    name.textContent = part.label;
    if (defence && part.tagline) {
      const formal = document.createElement('small');
      formal.textContent = part.tagline;
      name.append(formal);
    }
    button.replaceChildren(name);
    if (orientation && placed) button.classList.add('sign-recipe-row');
    if (communication && placed && !orientation) {
      const explanation = document.createElement('span');
      explanation.className = 'sign-recipe-explanation';
      explanation.textContent = part.info;
      const content = document.createElement('span');
      content.append(name, explanation);
      button.classList.add('sign-recipe-row');
      button.replaceChildren(content);
    }
    if (part.icon) button.prepend(createPartArt(part.icon));
  }
  const repeatedHands = new Map<string, HTMLButtonElement[]>();
  function trayButton(part: Part) {
    const button = document.createElement('button');
    button.type = 'button';
    showPart(button, part);
    const order = orientation ? assembly.slots.find(({ accepts }) => accepts === part.id)!.order : undefined;
    if (order !== undefined) addMapBadge(button, order);
    const accessibleLabel = part.handshape ? lessonHands.get(part.handshape)!.description :
      [order, part.label, defence ? part.tagline : undefined].filter(Boolean).join(' ');
    if (part.handshape) button.setAttribute('aria-label', accessibleLabel);
    if (!handshape && (part.copies ?? 1) > 1) {
      const badge = document.createElement('span');
      badge.className = 'stack-copy-count';
      badge.setAttribute('aria-hidden', 'true');
      button.append(badge);
      copyBadges.set(part.id, badge);
    }
    button.classList.toggle('mono', !!part.mono);
    let suppressClick = false;
    button.addEventListener('click', () => {
      if (suppressClick) suppressClick = false;
      else onSelect(part.id);
    });
    button.draggable = true;
    button.addEventListener('dragstart', (event) => {
      draggedPart = part.id;
      event.dataTransfer?.setData('text/plain', accessibleLabel);
    });
    button.addEventListener('dragend', () => { draggedPart = undefined; });
    if (defence || communication) {
      let touch: { id: number; x: number; y: number; moved: boolean } | undefined;
      button.addEventListener('pointerdown', (event) => {
        if (event.pointerType !== 'touch' || !event.isPrimary) return;
        suppressClick = false;
        touch = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
        button.setPointerCapture(event.pointerId);
      });
      button.addEventListener('pointermove', (event) => {
        if (touch?.id === event.pointerId && Math.hypot(event.clientX - touch.x, event.clientY - touch.y) > 8) {
          touch.moved = true;
        }
      });
      button.addEventListener('lostpointercapture', () => { touch = undefined; });
      button.addEventListener('pointerup', (event) => {
        if (touch?.id !== event.pointerId || !touch.moved) return;
        suppressClick = true;
        const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('button');
        const slot = target && targets.get(target);
        if (slot) onDrop(part.id, slot);
      });
    }
    bench.append(button);
    return button;
  }
  const partButtons = new Map(assembly.parts.map((part) => {
    const button = trayButton(part);
    const count = handshape ? (part.copies ?? 1) - 1 : 0;
    if (count) repeatedHands.set(part.id, Array.from({ length: count }, () => trayButton(part)));
    return [part.id, button];
  }));
  const orderedSlots = session ? assembly.slots.toSorted((a, b) => a.order - b.order) : assembly.slots;
  if (intervals) {
    slots.style.setProperty('--interval-columns',
      orderedSlots.map(({ recipe }) => `minmax(6px, ${recipe!.minutes}fr)`).join(' '));
  }
  const slotButtons = new Map(orderedSlots.map((slot, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.style.setProperty('--indent', String(slot.indent ?? 0));
    const part = parts.get(slot.accepts)!;
    button.setAttribute('aria-label', `Step ${slot.order} slot for ${part.label}`);
    if (intervals) {
      const minutes = slot.recipe!.minutes!;
      button.style.setProperty('--interval-fill', part.color ?? 'var(--accent)');
      button.setAttribute('aria-description', `${minutes * 60} seconds`);
      if (index === 0 || index === orderedSlots.length - 1) {
        const duration = document.createElement('span');
        duration.className = 'interval-duration';
        duration.textContent = `${minutes} min`;
        button.setAttribute('aria-label', `Step ${slot.order} slot for ${part.label}, ${minutes} min`);
        button.append(duration);
      }
    }
    button.addEventListener('click', (event) => onPlace(slot, event.detail === 0));
    button.addEventListener('dragover', (event) => { if (draggedPart) event.preventDefault(); });
    button.addEventListener('drop', (event) => {
      if (!draggedPart) return;
      event.preventDefault();
      onDrop(draggedPart, slot);
      draggedPart = undefined;
    });
    slots.append(button);
    if (defence || communication) targets.set(button, slot);
    return [slot.id, button];
  }));
  const caption = document.createElement('p');
  caption.className = 'handshape-caption';
  caption.textContent = 'Drawn as the viewer sees the hand.';
  caption.hidden = true;
  if (handshape) slots.append(caption);

  function show(id: string, delay = 0, duration = timing.crossfade * 1000, draw = false) {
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
    repeatedHands.get(id)?.forEach((button, index) => { button.hidden = index + 1 >= remaining; });
    const badge = copyBadges.get(id);
    if (!badge) return;
    badge.textContent = `x${remaining}`;
    badge.hidden = remaining <= 1;
  }

  function reset() {
    pictureStep = 0;
    if (picture) renderDataPicture(pictureHost, picture, pictureStep);
    draggedPart = undefined;
    bench.hidden = false;
    caption.hidden = true;
    stopAnimations();
    shown.clear();
    for (const part of parts.values()) updateCopies(part.id, part.copies ?? 1);
    for (const [id, { group, opacity }] of drawing?.groups ?? []) {
      delete group.dataset.revealed;
      group.style.opacity = String(alternatives.has(id) ? 0 : opacity * 0.12);
    }
    for (const { id, order, accepts } of assembly.slots) {
      const button = slotButtons.get(id)!;
      if (handshape) {
        const letter = document.createElement('span');
        letter.className = 'handshape-letter';
        letter.textContent = parts.get(accepts)!.label;
        button.replaceChildren(letter);
      } else if (!intervals) {
        button.textContent = orientation ? '' : String(order);
        if (orientation) addMapBadge(button, order);
      }
      button.classList.remove('sign-recipe-row');
      button.disabled = false;
      button.classList.remove('mono');
    }
  }
  reset();
  return {
    partButtons, slotButtons, reset,
    selectCopies(selected?: string) {
      for (const [id, buttons] of repeatedHands) {
        for (const button of buttons) button.setAttribute('aria-pressed', String(selected === id));
      }
    },
    place(slot: Slot, partId: string, state: SnapState, remaining: number) {
      pictureStep = slot.order;
      if (picture) renderDataPicture(pictureHost, picture, pictureStep);
      const button = slotButtons.get(slot.id)!;
      const part = parts.get(partId)!;
      button.disabled = true;
      if (!intervals) showPart(button, part, true);
      if (orientation) addMapBadge(button, slot.order);
      button.classList.toggle('mono', !!part.mono);
      updateCopies(partId, remaining);
      for (const id of revealedLayers(assembly.slots, state)) {
        if (!shown.has(id)) show(id);
      }
    },
    complete() {
      bench.hidden = true;
      if (handshape) caption.hidden = false;
      if (assembly.finale?.type !== 'draw') return;
      const duration = timing.drawFinale * 1000 / assembly.finale.layers.length;
      assembly.finale.layers.forEach((id, index) => show(id, index * duration, duration, true));
    },
    displayVariant(variant?: Variant) {
      if (picture) renderDataPicture(pictureHost, picture, pictureStep, variant?.pictureValues);
      if (!drawing) return;
      const starts = new Map([...drawing.groups].map(([id, { group }]) => [id, Number(getComputedStyle(group).opacity)]));
      stopAnimations();
      for (const [id, { group, opacity }] of drawing.groups) {
        const visible = variant?.show.includes(id) || (shown.has(id) && !variant?.hide.includes(id));
        const end = visible ? opacity : variant?.hide.includes(id) || alternatives.has(id) ? 0 : opacity * 0.12;
        group.style.opacity = String(end);
        const start = starts.get(id)!;
        if (start !== end && !motion.matches) {
          animations.push(group.animate([{ opacity: start }, { opacity: end }], { duration: timing.crossfade * 1000, easing: 'ease-in-out' }));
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
