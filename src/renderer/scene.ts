import { Application, Container, Graphics, Point as PixiPoint, Text } from 'pixi.js';
import { gsap } from 'gsap';
import type { Assembly, Point } from '../engine/snap';
import { colors, motion, radius, strokeWidth } from '../ui/tokens';

export async function createScene(host: HTMLElement, assembly: Assembly) {
  const { width, height } = assembly.canvas;
  const app = new Application();
  await app.init({ width, height, background: colors.paper, antialias: true });
  app.canvas.setAttribute('aria-hidden', 'true');
  host.prepend(app.canvas);

  const benchSpacing = width / assembly.parts.length;
  const size = Math.min(152, benchSpacing * 0.8);
  const half = size / 2;
  const benchY = height * 0.82;
  const tile = () => new Graphics().roundRect(-half, -half, size, size, radius);
  const textStyle = { fontFamily: 'Manrope', fontSize: Math.min(32, size / 4), fill: colors.ink };

  for (const slot of assembly.slots) {
    const silhouette = new Container();
    const shape = tile().stroke({ color: colors.line, width: strokeWidth, alpha: 0.55 });
    const number = new Text({ text: String(slot.order), style: { ...textStyle, fill: colors.mutedInk } });
    number.anchor.set(0.5);
    silhouette.position.set(slot.x, slot.y);
    silhouette.addChild(shape, number);
    app.stage.addChild(silhouette);
  }

  const parts = new Map<string, { view: Container; home: Point }>();
  assembly.parts.forEach((part, index) => {
    const home = { x: benchSpacing * (index + 0.5), y: benchY };
    const view = new Container();
    const shape = tile().fill(assembly.accent).stroke({ color: colors.ink, width: strokeWidth });
    const label = new Text({
      text: part.label,
      style: { ...textStyle, align: 'center', wordWrap: true, breakWords: true, wordWrapWidth: size * 0.9 },
    });
    label.anchor.set(0.5);
    view.position.set(home.x, home.y);
    view.addChild(shape, label);
    parts.set(part.id, { view, home });
    app.stage.addChild(view);
  });

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const scenePoint = new PixiPoint();

  return {
    canvas: app.canvas,
    parts,
    size,
    raise(view: Container) {
      app.stage.setChildIndex(view, app.stage.children.length - 1);
    },
    contains(center: Point, point: Point) {
      return Math.abs(center.x - point.x) <= half && Math.abs(center.y - point.y) <= half;
    },
    toScenePoint(event: PointerEvent): Point {
      app.renderer.events.mapPositionToPoint(scenePoint, event.clientX, event.clientY);
      return scenePoint;
    },
    settle(view: Container, target: Point, snapped: boolean, done: () => void) {
      const reduce = reducedMotion.matches;
      const duration = reduce ? motion.reduced : snapped ? motion.snap : motion.return;
      const timeline = gsap.timeline({ onComplete: done }).to(view.position, {
        x: target.x,
        y: target.y,
        duration,
        ease: snapped || reduce ? 'power2.out' : 'bounce.out',
      });

      if (snapped && !reduce) {
        const phase = duration / 2;
        timeline.to(view.scale, { x: 1.06, y: 0.94, duration: phase, ease: 'power2.inOut' }, 0)
          .to(view.scale, { x: 1, y: 1, duration: phase, ease: 'power2.out' }, phase);
      }
    },
  };
}
