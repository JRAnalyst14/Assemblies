import { Container, Graphics } from 'pixi.js';
import { gsap } from 'gsap';
import type { Assembly, Point } from '../engine/snap';
import padlock from '../assets/icons/system-lock.svg?raw';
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

function createArrow(from: Point, to: Point, size: typeof nodeSize, bidirectional = false, color = colors.ink) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const centerDistance = Math.hypot(dx, dy);
  const edgeFraction = Math.min(size.width / 2 / Math.abs(dx), size.height / 2 / Math.abs(dy));
  const offset = centerDistance ? edgeFraction * centerDistance + 5 : 0;
  const length = Math.max(0, centerDistance - 2 * offset);
  const arrow = new Container();
  arrow.rotation = Math.atan2(dy, dx);
  arrow.position.set(from.x + Math.cos(arrow.rotation) * offset, from.y + Math.sin(arrow.rotation) * offset);
  const line = new Graphics().rect(0, -1.5, length, 3).fill(color);
  const head = new Graphics().poly([0, 0, -12, -6, -12, 6]).fill(color);
  arrow.addChild(line, head);
  if (bidirectional) arrow.addChild(new Graphics().poly([0, 0, 12, -6, 12, 6]).fill(color));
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

export function createConnections(assembly: Assembly, stage: Container, packetLayer: Container, size: typeof nodeSize) {
  const slots = new Map(assembly.slots.map((slot) => [slot.id, slot]));
  const placed = new Map<string, Container>();
  const messageFlow = assembly.diagram?.messages;
  const receiver = ({ x, y }: Point) => ({ x: assembly.canvas.width - x, y });
  const finalStep = Math.max(...assembly.slots.map(({ order }) => order));
  const links = messageFlow ? assembly.slots.map(({ id }) => ({ from: id, to: id })) : assembly.links ?? [];
  const arrows = links.map(({ from, to }) => {
    const start = slots.get(from)!;
    const data = messageFlow && start.order === finalStep;
    const connector = createArrow(start, messageFlow ? receiver(start) : slots.get(to)!, size, data, data ? assembly.accent : colors.ink);
    stage.addChild(connector.arrow);
    return { from, to, connector };
  });
  const packet = new Graphics().circle(0, 0, 11).fill(assembly.accent)
    .stroke({ color: '#FFFFFF', width: 3 });
  packet.visible = false;
  packetLayer.addChild(packet);
  const locked = assembly.finale?.type === 'packet' && assembly.finale.locked;
  const lock = locked ? new Container() : undefined;
  if (lock) {
    lock.addChild(new Graphics().circle(0, 0, 47).fill(colors.paper).stroke({ color: assembly.accent, width: 4 }),
      new Graphics().svg(padlock));
    lock.children[1].position.set(-32, -32);
    lock.position.set(assembly.canvas.width / 2, assembly.slots.find(({ order }) => order === finalStep)!.y);
    lock.visible = false;
    packetLayer.addChild(lock);
  }
  let travel: gsap.core.Timeline | undefined;

  return {
    resize(cssWidth: number, cssHeight: number) {
      if (lock) lock.scale.set(40 / 94 * assembly.canvas.width / cssWidth,
        40 / 94 * assembly.canvas.height / cssHeight);
    },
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
        if (lock) lock.visible = true;
        else swap(path[0]);
        done();
      };
      if (reduce) { finish(); return; }

      if (messageFlow && lock) {
        travel = gsap.timeline({ onComplete: finish });
        for (const id of path) {
          const from = slots.get(id)!;
          const to = receiver(from);
          if (from.order === finalStep) {
            travel.set(packet, { visible: false }).set(lock, { visible: true });
          }
          travel.set(packet.position, { x: from.x, y: from.y }).set(packet, { visible: true })
            .to(packet.position, {
              x: to.x, duration: motion.packet / path.length, ease: 'sine.inOut',
              repeat: from.order === finalStep ? 1 : 0, yoyo: true,
            });
        }
        return;
      }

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
      if (lock) lock.visible = false;
      for (const { connector } of arrows) connector.reset();
      placed.clear();
    },
  };
}
