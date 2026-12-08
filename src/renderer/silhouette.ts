import { Container, Graphics, GraphicsPath } from 'pixi.js';
import { gsap } from 'gsap';
import type { Assembly } from '../engine/snap';
import { colors, motion } from '../ui/tokens';
import { layerRegions } from './layers';

export function createSilhouette(assembly: Assembly, pathData: string) {
  const path = new GraphicsPath(pathData);
  const { x, y, width, height } = path.bounds;
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  const view = new Container();
  view.pivot.set(centerX, centerY);
  view.position.set(centerX, centerY);

  const fills = new Container();
  const mask = new Graphics().path(path).fill('#FFFFFF');
  fills.mask = mask;
  const ingredients = new Container();
  ingredients.pivot.set(centerX, centerY);
  ingredients.position.set(centerX, centerY);
  fills.addChild(ingredients);
  const outline = new Graphics().path(path).stroke({ color: colors.ink, width: 5, alpha: 0.4 });
  view.addChild(fills, mask, outline);
  if (assembly.silhouetteDetails) {
    view.addChild(new Graphics().path(new GraphicsPath(assembly.silhouetteDetails))
      .stroke({ color: colors.ink, width: 5, alpha: 0.4, join: 'round', cap: 'round' }));
  }

  const regions = new Map<string, Graphics>();
  for (const bounds of layerRegions(assembly.slots, { x, y, width, height })) {
    const part = assembly.parts.find(({ id }) => id === bounds.slot.accepts)!;
    const region = new Graphics().rect(bounds.x, bounds.y, bounds.width, bounds.height)
      .fill(part.color ?? assembly.accent);
    region.visible = false;
    ingredients.addChild(region);
    regions.set(bounds.slot.id, region);
  }

  const steam = new Graphics();
  for (const offset of [-58, 0, 58]) {
    const lineX = centerX + offset;
    const lineY = y - (offset === 0 ? 18 : 12);
    steam.moveTo(lineX, lineY)
      .bezierCurveTo(lineX + 26, lineY - 16, lineX - 25, lineY - 27, lineX, lineY - 46);
  }
  steam.stroke({ color: colors.mutedInk, width: 5, cap: 'round' });
  steam.alpha = 0;
  view.addChild(steam);

  const blendColor = assembly.finale?.type === 'blend' ? assembly.finale.color : undefined;
  const blended = blendColor && new Graphics().rect(x, y, width, height).fill(blendColor);
  const shine = blendColor && new Graphics();
  if (blended && shine) {
    blended.alpha = 0;
    for (let stripe = 0; stripe < 5; stripe++) {
      const left = x + stripe * 9;
      shine.poly([left, y, left + 9, y, left - 31, y + height, left - 40, y + height])
        .fill({ color: '#FFFFFF', alpha: (3 - Math.abs(2 - stripe)) * 0.065 });
    }
    shine.alpha = 0;
    fills.addChild(blended, shine);
  }
  const bubbles = assembly.finale?.type === 'bubbles' ? Array.from({ length: 8 }, (_, index) => {
    const radius = 4 + index % 3 * 2;
    const bubble = new Graphics().circle(0, 0, radius)
      .stroke({ color: '#FFFFFF', width: 2, alpha: 0.85 });
    bubble.alpha = 0;
    fills.addChild(bubble);
    return {
      bubble,
      x: x + width * (0.29 + (index * 7 % 13) * 0.034),
      y: y + height * (0.58 + (index % 3) * 0.11),
    };
  }) : [];

  let finale: gsap.core.Timeline | undefined;
  const restingSteam = 0.28;

  return {
    view,
    fill(slotId: string) {
      regions.get(slotId)!.visible = true;
    },
    complete(reducedMotion: boolean, done: () => void) {
      if (blended && shine) {
        if (reducedMotion) {
          blended.alpha = 1;
          done();
          return;
        }
        finale = gsap.timeline({ onComplete: done })
          .to(ingredients, { rotation: 0.27, duration: 1.05, ease: 'sine.inOut' }, 0)
          .to(ingredients.scale, { x: 1.35, y: 1.35, duration: 1.05 }, 0)
          .to(blended, { alpha: 1, duration: 0.87, ease: 'sine.inOut' }, 0.28)
          .fromTo(shine, { x: -width * 0.25, alpha: 1 },
            { x: width * 1.25, duration: 0.82, ease: 'sine.inOut' }, 0.5)
          .to(shine, { alpha: 0, duration: 0.22 }, 1.18);
        return;
      }
      if (bubbles.length) {
        if (reducedMotion) {
          done();
          return;
        }
        finale = gsap.timeline({ onComplete: done });
        for (const [index, { bubble, x: startX, y: startY }] of bubbles.entries()) {
          const delay = index * 0.085;
          finale.fromTo(bubble, { x: startX, y: startY, alpha: 0 },
            { x: startX + (index % 2 ? 12 : -12), y: y + height * 0.1, duration: 1.4, ease: 'sine.out' }, delay)
            .to(bubble, { alpha: 0.85, duration: 0.24 }, delay)
            .to(bubble, { alpha: 0, duration: 0.55 }, delay + 0.85);
        }
        return;
      }
      if (reducedMotion) {
        steam.alpha = restingSteam;
        done();
        return;
      }
      // Fade the rising strokes before restoring the quiet steam in the final pose.
      finale = gsap.timeline({ onComplete: done })
        .fromTo(view.scale, { x: 1.025, y: 1.025 }, { x: 1, y: 1, duration: motion.settle, ease: 'power2.out' }, 0)
        .fromTo(view, { y: centerY - 7 }, { y: centerY, duration: motion.settle, ease: 'power2.out' }, 0)
        .to(steam, { alpha: 0.52, duration: motion.steamIn }, 0)
        .to(steam, { y: -26, duration: motion.steamRise, ease: 'sine.out' }, 0)
        .to(steam, { alpha: 0, duration: motion.steamOut }, motion.steamIn)
        .set(steam, { y: 0 })
        .to(steam, { alpha: restingSteam, duration: motion.steamIn });
    },
    reset() {
      finale?.kill();
      finale = undefined;
      view.position.set(centerX, centerY);
      view.scale.set(1);
      view.alpha = 1;
      steam.y = 0;
      steam.alpha = 0;
      ingredients.rotation = 0;
      ingredients.scale.set(1);
      if (blended) blended.alpha = 0;
      if (shine) shine.alpha = 0;
      for (const { bubble } of bubbles) bubble.alpha = 0;
      for (const region of regions.values()) region.visible = false;
    },
  };
}
