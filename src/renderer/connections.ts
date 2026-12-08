import { Container, Graphics } from 'pixi.js';
import { gsap } from 'gsap';
import type { Assembly, Slot } from '../engine/snap';
import { colors, motion, radius } from '../ui/tokens';

export const nodeSize = { width: 176, height: 152 };

export function dashedNode(width = nodeSize.width, height = nodeSize.height, shape = new Graphics()) {
  shape.clear();
  const w = width / 2;
  const h = height / 2;
  const dash = 12;
  for (let x = -w + radius; x < w - radius; x += 2 * dash) {
    const end = Math.min(x + dash, w - radius);
    shape.moveTo(x, -h).lineTo(end, -h).moveTo(x, h).lineTo(end, h);
  }
  for (let y = -h + radius; y < h - radius; y += 2 * dash) {
    const end = Math.min(y + dash, h - radius);
    shape.moveTo(-w, y).lineTo(-w, end).moveTo(w, y).lineTo(w, end);
  }
  for (let quarter = 0; quarter < 4; quarter++) {
    const angle = Math.PI * quarter / 2;
    const x = (quarter === 0 || quarter === 3 ? 1 : -1) * (w - radius);
    const y = (quarter < 2 ? 1 : -1) * (h - radius);
    shape.moveTo(x + radius * Math.cos(angle), y + radius * Math.sin(angle))
      .arc(x, y, radius, angle, angle + Math.PI / 2);
  }
  return shape.stroke({ color: colors.ink, width: 3, alpha: 0.65 });
}

function createArrow(from: Slot, to: Slot) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const centerDistance = Math.hypot(dx, dy);
  const edgeFraction = Math.min(nodeSize.width / 2 / Math.abs(dx), nodeSize.height / 2 / Math.abs(dy));
  const offset = centerDistance ? edgeFraction * centerDistance + 5 : 0;
  const length = Math.max(0, centerDistance - 2 * offset);
  const arrow = new Container();
  arrow.rotation = Math.atan2(dy, dx);
  arrow.position.set(from.x + Math.cos(arrow.rotation) * offset, from.y + Math.sin(arrow.rotation) * offset);
  const line = new Graphics().rect(0, -1.5, length, 3).fill(colors.ink);
  const head = new Graphics().poly([0, 0, -12, -6, -12, 6]).fill(colors.ink);
  arrow.addChild(line, head);
  arrow.visible = false;
  let tween: gsap.core.Timeline | undefined;

  return {
    arrow,
    reveal(reduce: boolean) {
      if (length === 0 || arrow.visible) return;
      arrow.visible = true;
      line.scale.x = 1;
      head.x = length;
      if (!reduce) {
        tween = gsap.timeline()
          .fromTo(line.scale, { x: 0 }, { x: 1, duration: motion.connector, ease: 'power2.out' }, 0)
          .fromTo(head, { x: 0 }, { x: length, duration: motion.connector, ease: 'power2.out' }, 0);
      }
    },
    reset() {
      tween?.kill();
      arrow.visible = false;
    },
  };
}

export function createConnections(assembly: Assembly, stage: Container, packetLayer: Container) {
  const slots = new Map(assembly.slots.map((slot) => [slot.id, slot]));
  const placed = new Map<string, Container>();
  const arrows = (assembly.links ?? []).map(({ from, to }) => {
    const connector = createArrow(slots.get(from)!, slots.get(to)!);
    stage.addChild(connector.arrow);
    return { from, to, connector };
  });
  const packet = new Graphics().circle(0, 0, 11).fill(assembly.accent)
    .stroke({ color: '#FFFFFF', width: 3 });
  packet.visible = false;
  packetLayer.addChild(packet);
  let travel: gsap.core.Timeline | undefined;

  return {
    place(slot: string, view: Container, reduce: boolean) {
      placed.set(slot, view);
      for (const { from, to, connector } of arrows) {
        if (placed.has(from) && placed.has(to)) connector.reveal(reduce);
      }
    },
    complete(reduce: boolean, swap: (slotId: string) => void, done: () => void) {
      const path = assembly.finale?.type === 'packet' ? assembly.finale.path : undefined;
      if (!path) { done(); return; }
      const finish = () => {
        packet.visible = false;
        swap(path[0]);
        done();
      };
      if (reduce) { finish(); return; }

      const start = slots.get(path[0])!;
      packet.position.set(start.x, start.y);
      packet.visible = true;
      const pulse = Math.min(motion.packetPulse, motion.packet / (2 * path.length));
      const leg = (motion.packet - pulse) / (path.length - 1);
      travel = gsap.timeline({ onComplete: finish });
      path.slice(1).forEach((id, index) => {
        const { x, y } = slots.get(id)!;
        travel!.to(packet.position, { x, y, duration: leg, ease: 'sine.inOut' }, index * leg);
        travel!.to(placed.get(id)!.scale, {
          x: 1.075, y: 1.075, duration: pulse / 2, repeat: 1, yoyo: true, ease: 'sine.inOut',
        }, (index + 1) * leg);
      });
    },
    reset() {
      travel?.kill();
      packet.visible = false;
      for (const { connector } of arrows) connector.reset();
      placed.clear();
    },
  };
}
