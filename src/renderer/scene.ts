import { Application, Assets, Container, Graphics, Point as PixiPoint, Sprite, Text, type Texture } from 'pixi.js';
import { gsap } from 'gsap';
import droplet from '../assets/icons/droplet.svg?raw';
import leaf from '../assets/icons/leaf.svg?raw';
import milkImage from '../assets/icons/milk-3d.png';
import spices from '../assets/icons/spices.svg?raw';
import type { Assembly, Point } from '../engine/snap';
import { colors, motion, radius, strokeWidth } from '../ui/tokens';
import { createSilhouette } from './silhouette';

const icons = { droplet, leaf, spices };
export const stageRatio = 0.7;

export async function createScene(host: HTMLElement, assembly: Assembly) {
  const { width, height } = assembly.canvas;
  const app = new Application();
  const milk = assembly.parts.some(({ icon }) => icon === 'milk')
    ? await Assets.load<Texture>(milkImage)
    : undefined;
  await app.init({ width, height, background: colors.paper, antialias: true });
  app.canvas.setAttribute('aria-hidden', 'true');
  host.prepend(app.canvas);

  const benchSpacing = width / assembly.parts.length;
  const size = Math.min(144, benchSpacing * 0.8);
  const half = size / 2;
  const stageHeight = height * stageRatio;
  const benchY = (stageHeight + height) / 2;
  const bench = new Graphics()
    .rect(0, stageHeight, width, height - stageHeight).fill('#F1E8DB')
    .moveTo(0, stageHeight).lineTo(width, stageHeight).stroke({ color: colors.line, width: 2, alpha: 0.45 });
  app.stage.addChild(bench);
  const tile = () => new Graphics().roundRect(-half, -half, size, size, radius);
  const textStyle = { fontFamily: 'Manrope', fontSize: Math.min(32, size / 4), fill: colors.ink };

  const silhouette = assembly.silhouette ? createSilhouette(assembly, assembly.silhouette) : undefined;
  const slotSize = silhouette ? Math.min(size, 76) : size;
  if (silhouette) app.stage.addChild(silhouette.view);

  const markers = new Map<string, Container>();
  for (const slot of assembly.slots) {
    const marker = new Container();
    const shape = silhouette ? new Graphics().circle(0, 0, slotSize * 0.28) : tile();
    shape.stroke({ color: colors.line, width: silhouette ? 4 : strokeWidth, alpha: 0.65 });
    const number = new Text({ text: String(slot.order), style: { ...textStyle, fill: colors.mutedInk } });
    number.anchor.set(0.5);
    marker.position.set(slot.x, slot.y);
    marker.addChild(shape, number);
    markers.set(slot.id, marker);
    app.stage.addChild(marker);
  }

  const parts = new Map<string, { view: Container; home: Point }>();
  assembly.parts.forEach((part, index) => {
    const home = { x: benchSpacing * (index + 0.5), y: benchY };
    const view = new Container();
    const shape = tile().fill('#FFFFFF').stroke({ color: colors.ink, width: 4 });
    const label = new Text({
      text: part.label,
      style: {
        ...textStyle, fontSize: size * 0.16, align: 'center',
      },
    });
    label.anchor.set(0.5);
    label.scale.set(Math.min(1, size * 0.9 / label.width));
    label.y = part.icon ? size * 0.12 : 0;
    view.position.set(home.x, home.y);
    view.addChild(shape, label);
    if (part.icon === 'milk') {
      const icon = new Sprite(milk!);
      icon.width = icon.height = size * 0.44;
      icon.anchor.set(0.5);
      icon.position.y = -size * 0.16;
      view.addChild(icon);
    } else if (part.icon) {
      const icon = new Graphics().svg(icons[part.icon]);
      const iconSize = size * 0.4;
      icon.scale.set(iconSize / 32);
      icon.position.set(-iconSize / 2, -size * 0.36);
      view.addChild(icon);
    }
    if (part.quantity) {
      const quantity = new Text({
        text: part.quantity,
        style: { ...textStyle, fontSize: size * 0.125, fill: colors.mutedInk },
      });
      quantity.anchor.set(0.5);
      quantity.scale.set(Math.min(1, size * 0.9 / quantity.width));
      quantity.y = size * 0.32;
      view.addChild(quantity);
    }
    parts.set(part.id, { view, home });
    app.stage.addChild(view);
  });

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const scenePoint = new PixiPoint();

  return {
    canvas: app.canvas,
    parts,
    size,
    slotSize,
    raise(view: Container) {
      app.stage.setChildIndex(view, app.stage.children.length - 1);
    },
    contains(center: Point, point: Point, targetSize = size) {
      return Math.abs(center.x - point.x) <= targetSize / 2 && Math.abs(center.y - point.y) <= targetSize / 2;
    },
    toScenePoint(event: PointerEvent): Point {
      app.renderer.events.mapPositionToPoint(scenePoint, event.clientX, event.clientY);
      return scenePoint;
    },
    place(partId: string, slotId: string) {
      markers.get(slotId)!.visible = false;
      if (silhouette) {
        parts.get(partId)!.view.visible = false;
        silhouette.fill(slotId);
      }
    },
    complete(done: (reduce: boolean) => void) {
      const reduce = reducedMotion.matches;
      if (silhouette) silhouette.complete(reduce, () => done(reduce));
      else done(reduce);
    },
    fadeSilhouette(reduce: boolean) {
      if (!silhouette) return;
      if (reduce) silhouette.view.alpha = 0;
      else gsap.to(silhouette.view, { alpha: 0, duration: motion.crossfade, ease: 'power1.inOut' });
    },
    reset() {
      if (silhouette) gsap.killTweensOf(silhouette.view, 'alpha');
      silhouette?.reset();
      for (const { view, home } of parts.values()) {
        view.position.set(home.x, home.y);
        view.visible = true;
      }
      for (const marker of markers.values()) marker.visible = true;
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
