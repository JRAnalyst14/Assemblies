import { Container, Graphics, GraphicsPath } from 'pixi.js';
import { gsap } from 'gsap';
import type { Assembly } from '../engine/snap';
import { colors, motion } from '../ui/tokens';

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
  const outline = new Graphics().path(path).stroke({ color: colors.ink, width: 5, alpha: 0.4 });
  view.addChild(fills, mask, outline);

  const rows = [...new Set(assembly.slots.map((slot) => slot.y))].sort((a, b) => a - b);
  const regions = new Map<string, Graphics>();
  rows.forEach((row, index) => {
    const top = index === 0 ? y : (rows[index - 1] + row) / 2;
    const bottom = index === rows.length - 1 ? y + height : (row + rows[index + 1]) / 2;
    const slots = assembly.slots.filter((slot) => slot.y === row).sort((a, b) => a.x - b.x);
    slots.forEach((slot, column) => {
      const left = column === 0 ? x : (slots[column - 1].x + slot.x) / 2;
      const right = column === slots.length - 1 ? x + width : (slot.x + slots[column + 1].x) / 2;
      const part = assembly.parts.find(({ id }) => id === slot.accepts)!;
      const region = new Graphics().rect(left, top, right - left, bottom - top)
        .fill(part.color ?? assembly.accent);
      region.visible = false;
      fills.addChild(region);
      regions.set(slot.id, region);
    });
  });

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

  let finale: gsap.core.Timeline | undefined;
  const restingSteam = 0.28;

  return {
    view,
    fill(slotId: string) {
      regions.get(slotId)!.visible = true;
    },
    complete(reducedMotion: boolean, done: () => void) {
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
      for (const region of regions.values()) region.visible = false;
    },
  };
}
