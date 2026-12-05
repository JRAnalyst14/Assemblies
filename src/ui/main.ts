import '@fontsource/manrope/latin-400.css';
import '@fontsource/manrope/latin-700.css';
import { nearestSlot, trySnap, type Point, type Slot, type SnapState } from '../engine/snap';
import { validateAssembly } from '../engine/validate';
import { createScene } from '../renderer/scene';
import { applyTokens } from './tokens';
import './style.css';

const host = document.querySelector<HTMLDivElement>('#scene')!;
const status = document.querySelector<HTMLParagraphElement>('#status')!;
const place = document.querySelector<HTMLButtonElement>('#place')!;
applyTokens(document.documentElement.style);

async function start() {
  const assemblies = import.meta.glob<unknown>('../../content/assemblies/*.json', {
    eager: true,
    import: 'default',
  });
  const name = new URLSearchParams(location.search).get('assembly') ?? 'placeholder';
  const assembly = validateAssembly(assemblies[`../../content/assemblies/${name}.json`]);
  const { part: home, slots, width, height } = assembly;
  const buttonSlot = slots.find(({ accepts }) => accepts === home.id)!;

  const state: SnapState = { assembly, position: { x: home.x, y: home.y }, placed: false };
  host.style.setProperty('--scene-width', `${width}px`);
  const scene = await createScene(host, assembly);
  const { canvas, part } = scene;
  let pointerId: number | null = null;
  let offsetX = 0;
  let offsetY = 0;
  let settling = false;
  let selected = false;

  function addTarget(label: string, point: Point) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'scene-target';
    button.setAttribute('aria-label', label);
    positionTarget(button, point);
    button.style.width = `${100 * home.size / width}%`;
    button.style.height = `${100 * home.size / height}%`;
    host.append(button);
    return button;
  }

  function positionTarget(button: HTMLButtonElement, { x, y }: Point) {
    button.style.left = `${100 * x / width}%`;
    button.style.top = `${100 * y / height}%`;
  }

  function setSelected(value: boolean) {
    selected = value;
    partButton.setAttribute('aria-pressed', String(value));
  }

  const partButton = addTarget('Part', home);
  setSelected(false);
  partButton.addEventListener('click', () => {
    if (!canPlace()) return;
    setSelected(!selected);
    status.textContent = selected
      ? 'Press Tab to focus a slot, then Enter to place the part.'
      : 'Select the part to try a slot.';
  });

  const slotButtons = slots.map((slot, index) => {
    const button = addTarget(`Slot ${index + 1}`, slot);
    button.addEventListener('click', () => {
      if (!canPlace()) return;
      if (selected) placeInSlot(slot);
      else status.textContent = 'Select the part first.';
    });
    return button;
  });

  function canPlace() {
    return pointerId === null && !settling && !state.placed;
  }

  function settle(slot?: Slot) {
    const snapped = slot !== undefined && trySnap(state, home.id, slot.id).ok;
    if (!snapped) state.position = { x: home.x, y: home.y };
    status.textContent = snapped
      ? 'The part is in place.'
      : slot?.whyHere ?? 'Drag the part again or use the button.';
    settling = true;
    if (snapped) {
      setSelected(false);
      part.eventMode = 'none';
      positionTarget(partButton, state.position);
      for (const control of [partButton, ...slotButtons, place]) {
        control.setAttribute('aria-disabled', 'true');
        control.tabIndex = -1;
      }
    }
    scene.settle(state.position, snapped, () => {
      settling = false;
    });
  }

  function placeInSlot(slot: Slot) {
    state.position = { x: slot.x, y: slot.y };
    settle(slot);
  }

  part.on('pointerdown', (event) => {
    if (event.button !== 0 || !canPlace()) return;
    canvas.setPointerCapture(event.pointerId);
    pointerId = event.pointerId;
    offsetX = part.x - event.global.x;
    offsetY = part.y - event.global.y;
  });

  function move(event: PointerEvent) {
    if (event.pointerId !== pointerId) return;
    const point = scene.toScenePoint(event);
    part.position.set(point.x + offsetX, point.y + offsetY);
  }

  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', (event) => {
    if (event.pointerId !== pointerId) return;
    move(event);
    pointerId = null;
    state.position = { x: part.x, y: part.y };
    settle(nearestSlot(state));
  });

  function cancelDrag(event: PointerEvent) {
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    settle();
  }

  canvas.addEventListener('pointercancel', cancelDrag);
  canvas.addEventListener('lostpointercapture', cancelDrag);
  place.addEventListener('click', () => {
    if (canPlace()) placeInSlot(buttonSlot);
  });
  place.disabled = false;
}

start().catch((error: unknown) => {
  console.error(error);
  status.textContent = 'Reload the page to try opening the assembly again.';
});
