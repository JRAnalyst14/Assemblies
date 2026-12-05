import { Application, Graphics } from 'pixi.js';
import { gsap } from 'gsap';
import type { Assembly, Point } from '../engine/snap';

export async function createScene(host: HTMLElement, assembly: Assembly) {
  const width = 320;
  const height = 192;
  const app = new Application();
  await app.init({ width, height, background: '#e7edf3', antialias: true });
  host.append(app.canvas);

  const slot = new Graphics()
    .roundRect(-29, -29, 58, 58, 8)
    .stroke({ color: '#536b81', width: 2 });
  slot.position.set(assembly.slot.x, assembly.slot.y);

  const part = new Graphics().roundRect(-24, -24, 48, 48, 8).fill('#2457a6');
  part.position.set(assembly.part.x, assembly.part.y);
  part.eventMode = 'static';
  part.cursor = 'grab';
  app.stage.addChild(slot, part);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  return {
    canvas: app.canvas,
    part,
    toScenePoint(event: PointerEvent): Point {
      const bounds = app.canvas.getBoundingClientRect();
      return {
        x: (event.clientX - bounds.left) * width / bounds.width,
        y: (event.clientY - bounds.top) * height / bounds.height,
      };
    },
    settle(target: Point, snapped: boolean, done: () => void) {
      if (reducedMotion.matches) {
        part.position.set(target.x, target.y);
        done();
        return;
      }

      gsap.to(part.position, {
        x: target.x,
        y: target.y,
        duration: snapped ? 0.22 : 0.35,
        ease: snapped ? 'power2.out' : 'bounce.out',
        onComplete: done,
      });
    },
  };
}
