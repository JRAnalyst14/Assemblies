import { Application, Graphics, Point as PixiPoint } from 'pixi.js';
import { gsap } from 'gsap';
import type { Assembly, Point } from '../engine/snap';
import { colors, motion, radius, strokeWidth } from '../ui/tokens';

export async function createScene(host: HTMLElement, assembly: Assembly) {
  const { width, height, part: layout } = assembly;
  const app = new Application();
  await app.init({ width, height, background: colors.paper, antialias: true });
  app.canvas.setAttribute('aria-hidden', 'true');
  host.prepend(app.canvas);

  const half = layout.size / 2;
  const tile = () => new Graphics().roundRect(-half, -half, layout.size, layout.size, radius);
  for (const { x, y } of assembly.slots) {
    const slot = tile().stroke({ color: colors.ink, width: strokeWidth });
    slot.position.set(x, y);
    app.stage.addChild(slot);
  }

  const part = tile().fill(colors.accent).stroke({ color: colors.ink, width: strokeWidth });
  part.position.set(layout.x, layout.y);
  part.eventMode = 'static';
  part.cursor = 'grab';
  app.stage.addChild(part);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const scenePoint = new PixiPoint();

  return {
    canvas: app.canvas,
    part,
    toScenePoint(event: PointerEvent): Point {
      app.renderer.events.mapPositionToPoint(scenePoint, event.clientX, event.clientY);
      return scenePoint;
    },
    settle(target: Point, snapped: boolean, done: () => void) {
      const reduce = reducedMotion.matches;
      const duration = reduce ? motion.reduced : snapped ? motion.snap : motion.return;
      const timeline = gsap.timeline({ onComplete: done }).to(part.position, {
        x: target.x,
        y: target.y,
        duration,
        ease: 'power2.out',
      });

      if (snapped && !reduce) {
        const phase = duration / 2;
        timeline.to(part.scale, { x: 1.06, y: 0.94, duration: phase, ease: 'power2.inOut' }, 0)
          .to(part.scale, { x: 1, y: 1, duration: phase, ease: 'power2.out' }, phase);
      }
    },
  };
}
