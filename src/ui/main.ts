import { trySnap, type Assembly, type SnapState } from '../engine/snap';
import { createScene } from '../renderer/scene';
import './style.css';

const host = document.querySelector<HTMLDivElement>('#scene')!;
const status = document.querySelector<HTMLParagraphElement>('#status')!;
const place = document.querySelector<HTMLButtonElement>('#place')!;

async function start() {
  const assemblies = import.meta.glob<Assembly>('../../content/assemblies/*.json', {
    eager: true,
    import: 'default',
  });
  const name = new URLSearchParams(location.search).get('assembly') ?? 'placeholder';
  const assembly = assemblies[`../../content/assemblies/${name}.json`];
  if (!assembly) {
    status.textContent = 'Open the default assembly to try again.';
    return;
  }

  const state: SnapState = {
    assembly,
    position: { x: assembly.part.x, y: assembly.part.y },
    placed: false,
  };
  const scene = await createScene(host, assembly);
  const { canvas, part } = scene;
  let pointerId: number | null = null;
  let offsetX = 0;
  let offsetY = 0;
  let settling = false;

  function settle(attempt: boolean) {
    const snapped = attempt && trySnap(state, assembly.part.id, assembly.slot.id).ok;
    if (!snapped) state.position = { x: assembly.part.x, y: assembly.part.y };
    status.textContent = snapped ? 'The part is in place.' : 'Drop closer to the slot or use the button.';
    settling = true;
    if (snapped) {
      part.eventMode = 'none';
      place.disabled = true;
    }
    scene.settle(state.position, snapped, () => {
      settling = false;
    });
  }

  part.on('pointerdown', (event) => {
    if (event.button !== 0 || pointerId !== null || settling || state.placed) return;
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
    settle(true);
  });

  function cancelDrag(event: PointerEvent) {
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    settle(false);
  }

  canvas.addEventListener('pointercancel', cancelDrag);
  canvas.addEventListener('lostpointercapture', cancelDrag);

  place.addEventListener('click', () => {
    if (pointerId !== null || settling || state.placed) return;
    state.position = { x: assembly.slot.x, y: assembly.slot.y };
    settle(true);
  });
  place.disabled = false;
}

start().catch((error: unknown) => {
  console.error(error);
  status.textContent = 'Reload the page to try opening the assembly again.';
});
