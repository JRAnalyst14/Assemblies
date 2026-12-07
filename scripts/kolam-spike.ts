import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

type Point = { x: number; y: number };
type Rect = Point & { width: number; height: number };

const size = 420;
const center = size / 2;
const spacing = 60;
const dotRadius = 3.5;
const strokeWidth = 3;
const paper = '#F7F3EA';
const ink = '#1F1E24';
const accent = '#4B3A9A';
const dots: Point[] = [];
for (let row = -2; row <= 2; row++) {
  for (let col = -2; col <= 2; col++) {
    if (Math.abs(row) + Math.abs(col) <= 2) {
      dots.push({ x: center + col * spacing, y: center + row * spacing });
    }
  }
}

const pair = ({ x, y }: Point) => `${x} ${y}`;
const coordinate = (value: number) => Number(value.toFixed(3));

function petal(dot: Point, xSign: number, ySign: number) {
  // Use local coordinates along the petal's spine and across its width.
  const at = (along: number, across: number) => pair({
    x: coordinate(dot.x + xSign * (along - across) / Math.SQRT2),
    y: coordinate(dot.y + ySign * (along + across) / Math.SQRT2),
  });
  return `M ${at(9, 0)} C ${at(9, 3)} ${at(23, 13)} ${at(36, 13)}
    C ${at(43, 13)} ${at(49, 8)} ${at(49, 0)}
    C ${at(49, -8)} ${at(43, -13)} ${at(36, -13)}
    C ${at(23, -13)} ${at(9, -3)} ${at(9, 0)} Z`;
}

function petalsAt(dot: Point) {
  return [-1, 1].flatMap((xSign) => [-1, 1].map((ySign) => petal(dot, xSign, ySign)));
}
const petals = dots.flatMap(petalsAt);

const ringRadius = 17;
function ring({ x, y }: Point) {
  return `M ${x + ringRadius} ${y}
    A ${ringRadius} ${ringRadius} 0 1 0 ${x - ringRadius} ${y}
    A ${ringRadius} ${ringRadius} 0 1 0 ${x + ringRadius} ${y} Z`;
}

function ringBridges(dot: Point, vertical: boolean) {
  // Both ends of each bridge meet the corresponding ring tangentially.
  return [-1, 1].map((side) => {
    const at = (along: number, across: number) => pair({
      x: dot.x + (vertical ? side * across : along),
      y: dot.y + (vertical ? along : side * across),
    });
    const crown = ringRadius + 8;
    const mid = spacing / 2;
    return `M ${at(0, ringRadius)} C ${at(12, ringRadius)} ${at(18, crown)} ${at(mid, crown)}
      S ${at(spacing - 12, ringRadius)} ${at(spacing, ringRadius)}`;
  });
}

const rings = dots.flatMap((dot) => [
  ring(dot),
  ...[false, true].flatMap((vertical) => dots.some(({ x, y }) =>
    x === dot.x + (vertical ? 0 : spacing) && y === dot.y + (vertical ? spacing : 0))
    ? ringBridges(dot, vertical) : []),
]);

function weave() {
  // A wide stroke around a tree forms one boundary. Horizontal branches run
  // through each row and meet a central spine, with matching lobes on both sides.
  const cell = spacing / 4;
  const cells = new Map<string, Point>();
  function ribbon(from: Point, to: Point) {
    for (let y = from.y / cell - 1; y <= to.y / cell; y++) {
      for (let x = from.x / cell - 1; x <= to.x / cell; x++) {
        const point = { x, y };
        cells.set(pair(point), point);
      }
    }
  }
  for (let row = -2; row <= 2; row++) {
    const y = center + row * spacing;
    const extent = (2 - Math.abs(row)) * spacing;
    ribbon({ x: center - extent, y }, { x: center + extent, y });
  }
  ribbon({ x: center, y: center - 2 * spacing }, { x: center, y: center + 2 * spacing });

  const edges = new Map<string, Point>();
  for (const { x, y } of cells.values()) {
    const northWest = { x, y };
    const northEast = { x: x + 1, y };
    const southEast = { x: x + 1, y: y + 1 };
    const southWest = { x, y: y + 1 };
    if (!cells.has(pair({ x, y: y - 1 }))) edges.set(pair(northWest), northEast);
    if (!cells.has(pair({ x: x + 1, y }))) edges.set(pair(northEast), southEast);
    if (!cells.has(pair({ x, y: y + 1 }))) edges.set(pair(southEast), southWest);
    if (!cells.has(pair({ x: x - 1, y }))) edges.set(pair(southWest), northWest);
  }
  const start = edges.keys().next().value!;
  let current = start;
  const boundary: Point[] = [];
  do {
    if (!edges.has(current) || boundary.length >= edges.size) throw new Error('Weave outline is not closed.');
    const next = edges.get(current)!;
    boundary.push({ x: next.x * cell, y: next.y * cell });
    current = pair(next);
  } while (current !== start);
  if (boundary.length !== edges.size) throw new Error('Weave outline has more than one loop.');

  const corners = boundary.filter((point, index) => {
    const before = boundary.at(index - 1)!;
    const after = boundary[(index + 1) % boundary.length];
    return !(before.x === point.x && point.x === after.x) &&
      !(before.y === point.y && point.y === after.y);
  });
  function inset(corner: Point, neighbor: Point) {
    const dx = neighbor.x - corner.x;
    const dy = neighbor.y - corner.y;
    const length = Math.hypot(dx, dy);
    const trim = Math.min(cell * 0.8, length / 2);
    return { x: corner.x + dx / length * trim, y: corner.y + dy / length * trim };
  }
  function between(from: Point, to: Point) {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const dx = (to.x - from.x) / length;
    const dy = (to.y - from.y) / length;
    const at = (along: number, outward = 0) =>
      pair({ x: from.x + dx * along + dy * outward, y: from.y + dy * along - dx * outward });
    const shoulder = 14;
    const depth = 10;
    const aligned = dots.flatMap(({ x, y }) => {
      const along = dx * (x - from.x) + dy * (y - from.y);
      const inward = -dy * (x - from.x) + dx * (y - from.y);
      return inward === cell && along >= shoulder && along <= length - shoulder ? [along] : [];
    }).sort((a, b) => a - b);
    const scallops = aligned.map((along) =>
      `L ${at(along - shoulder)} C ${at(along - 7)} ${at(along - 7, depth)} ${at(along, depth)}
        S ${at(along + 7)} ${at(along + shoulder)}`);
    return `${scallops.join(' ')} L ${pair(to)}`;
  }
  const curves = corners.map((corner, index) => {
    const before = inset(corner, corners.at(index - 1)!);
    const after = inset(corner, corners[(index + 1) % corners.length]);
    return { before, after, curve: `Q ${pair(corner)} ${pair(after)}` };
  });
  return `M ${pair(curves[0].before)} ${curves.map(({ after, curve }, index) =>
    `${curve} ${between(after, curves[(index + 1) % curves.length].before)}`).join(' ')} Z`;
}

const exemplar = { x: center - spacing, y: center - spacing };

function layers(paths: string[], oneDot?: string[]) {
  // Reveal connected artwork through clips so its actual curves stay intact.
  const stages: { name: string; paths: string[]; clip?: Rect }[] = [
    { name: 'Dots', paths: [] },
    oneDot ? { name: 'One dot', paths: oneDot } : {
      name: 'One dot', paths, clip: { x: exemplar.x - spacing / 2, y: exemplar.y - spacing / 2,
        width: spacing, height: spacing },
    },
    { name: 'Top-left quadrant', paths, clip: { x: 0, y: 0, width: center, height: center } },
    { name: 'Left half', paths, clip: { x: 0, y: 0, width: center, height: size } },
    { name: 'Full pattern', paths },
  ];
  return {
    viewBox: [0, 0, size, size], paper, dots: { fill: ink, radius: dotRadius, centers: dots },
    stroke: { color: accent, width: strokeWidth, linecap: 'round', linejoin: 'round' },
    layers: stages,
  };
}

function svg(title: string, paths: string[]) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
  <title>${title}</title>
  <rect width="${size}" height="${size}" fill="${paper}"/>
  <g fill="${ink}">${dots.map(({ x, y }) => `<circle cx="${x}" cy="${y}" r="${dotRadius}"/>`).join('')}</g>
  <g fill="none" stroke="${accent}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">
    ${paths.map((path) => `<path d="${path}"/>`).join('\n    ')}
  </g>
</svg>\n`;
}

const output = new URL('../spike/', import.meta.url);
await mkdir(output, { recursive: true });
const candidates = {
  petals: { paths: petals, oneDot: petalsAt(exemplar) },
  rings: { paths: rings, oneDot: [ring(exemplar)] },
  weave: { paths: [weave()], oneDot: undefined },
};
const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined });
try {
  const pixels = size * 2;
  const page = await browser.newPage({ viewport: { width: pixels, height: pixels }, deviceScaleFactor: 1 });
  for (const [name, { paths, oneDot }] of Object.entries(candidates)) {
    const artwork = svg(name, paths);
    await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${artwork}`);
    const clearance = await page.locator('svg').evaluate((element) => {
      const centers = [...element.querySelectorAll('circle')].map((dot) => [dot.cx.baseVal.value, dot.cy.baseVal.value]);
      let closest = Infinity;
      for (const path of element.querySelectorAll('path')) {
        const length = path.getTotalLength();
        const samples = Math.ceil(length * 2);
        for (let sample = 0; sample <= samples; sample++) {
          const { x, y } = path.getPointAtLength(length * sample / samples);
          for (const [cx, cy] of centers) closest = Math.min(closest, Math.hypot(x - cx, y - cy));
        }
      }
      return closest;
    });
    // The 0.5-unit sampling interval leaves at most 0.25 units between a hit and a sample.
    if (clearance <= dotRadius + strokeWidth / 2 + 0.25) throw new Error(`${name}: stroke touches a dot.`);

    await writeFile(new URL(`${name}.svg`, output), artwork);
    await writeFile(new URL(`${name}-layers.json`, output), `${JSON.stringify(layers(paths, oneDot), null, 2)}\n`);
    await writeFile(new URL(`${name}.png`, output), await page.screenshot({ type: 'png' }));
    console.log(`spike/${name}.svg, spike/${name}.png, spike/${name}-layers.json (clearance ${clearance.toFixed(2)} units)`);
  }
} finally {
  await browser.close();
}
