import { Application, Assets, Container, Graphics, Point as PixiPoint, RenderLayer, Sprite, Text, type Texture } from 'pixi.js';
import { gsap } from 'gsap';
import milkImage from '../assets/icons/milk-3d.png';
import webPage from '../assets/icons/web-page.svg?raw';
import type { Assembly, Part, Point } from '../engine/snap';
import { colors, motion, radius, strokeWidth } from '../ui/tokens';
import { createSilhouette } from './silhouette';
import { createConnections, dashedNode, nodeSize } from './connections';

const icons = import.meta.glob<string>('../assets/icons/*.svg', {
  eager: true, query: '?raw', import: 'default',
});
export const stageRatio = 0.7;

function fitText(text: Text, preferred: number, width: number, height: number) {
  text.scale.set(1);
  text.style.wordWrap = false;
  text.style.fontSize = preferred;
  text.style.fontSize = Math.max(16, Math.min(preferred, preferred * width / text.width));
  if (text.width > width) {
    text.style.wordWrap = true;
    text.style.breakWords = true;
    text.style.wordWrapWidth = width;
  }
  text.scale.set(Math.min(1, width / text.width, height / text.height));
}

export async function createScene(host: HTMLElement, assembly: Assembly) {
  const { width, height } = assembly.canvas;
  const timeline = assembly.layout === 'timeline';
  const cookTray = assembly.section === 'cook' && !!assembly.silhouette;
  const externalTray = cookTray || !!assembly.diagram;
  const app = new Application();
  const milk = assembly.parts.some(({ icon }) => icon === 'milk')
    ? await Assets.load<Texture>(milkImage)
    : undefined;
  await app.init({ width, height, background: colors.paper, antialias: true });
  app.canvas.setAttribute('aria-hidden', 'true');
  host.prepend(app.canvas);

  const benchSpacing = width / assembly.parts.length;
  const size = Math.min(timeline ? 160 : 144, benchSpacing * 0.8);
  const stageHeight = height * stageRatio;
  const benchY = (stageHeight + height) / 2;
  const bench = new Graphics()
    .rect(0, stageHeight, width, height - stageHeight).fill('#F1E8DB')
    .moveTo(0, stageHeight).lineTo(width, stageHeight).stroke({ color: colors.line, width: 2, alpha: 0.45 });
  app.stage.addChild(bench);
  const tile = (shape: Graphics, width = size, height = size) =>
    shape.clear().roundRect(-width / 2, -height / 2, width, height, radius);
  const textStyle = { fontFamily: 'Manrope', fontSize: Math.min(32, size / 4), fill: colors.ink };

  const silhouette = assembly.silhouette ? createSilhouette(assembly, assembly.silhouette) : undefined;
  const packetLayer = new Container();
  const foregroundLayer = new RenderLayer();
  const slotSize = silhouette ? Math.min(size, 76) : size;
  const connectorSize = assembly.diagram?.messages ? { width: 370, height: 54 } :
    assembly.diagram ? { width: 204, height: 105 } : nodeSize;
  const connectors = assembly.links?.length ? createConnections(assembly, app.stage, packetLayer, connectorSize) : undefined;
  const defaultTarget = connectors ? connectorSize : { width: slotSize, height: slotSize };
  if (silhouette) app.stage.addChild(silhouette.view);

  const markers = new Map<string, { marker: Container; outline: Graphics; day?: Text; empty: Container }>();
  const geometry = new Map<string, Point & { width: number; height: number }>();
  const highlights = new Map<string, Graphics>();
  const highlightLayer = new Container();
  for (const slot of assembly.slots) {
    const marker = new Container();
    const shape = connectors ? dashedNode(connectorSize.width, connectorSize.height) :
      (silhouette ? new Graphics().circle(0, 0, slotSize * 0.28) : tile(new Graphics()))
        .stroke({ color: colors.line, width: silhouette ? 4 : strokeWidth, alpha: 0.65 });
    const empty = new Container();
    empty.addChild(shape);
    const number = new Text({ text: String(slot.order), style: { ...textStyle, fill: colors.mutedInk } });
    number.anchor.set(0.5);
    if (!timeline && !assembly.diagram) empty.addChild(number);
    else number.destroy();
    marker.addChild(empty);
    const day = slot.label ? new Text({
      text: slot.label,
      style: { ...textStyle, fontSize: 30, fontWeight: '700' },
    }) : undefined;
    if (day) {
      day.anchor.set(0.5);
      marker.addChild(day);
    }
    const highlight = silhouette
      ? new Graphics().circle(0, 0, slotSize * 0.28)
      : tile(new Graphics(), defaultTarget.width, defaultTarget.height);
    highlight.stroke({ color: assembly.accent, width: 8 });
    highlight.visible = false;
    highlight.position.set(slot.x, slot.y);
    geometry.set(slot.id, { x: slot.x, y: slot.y, ...defaultTarget });
    markers.set(slot.id, { marker, outline: shape, day, empty });
    highlights.set(slot.id, highlight);
    app.stage.addChild(marker);
    highlightLayer.addChild(highlight);
  }

  const partData = new Map(assembly.parts.map((part) => [part.id, part]));
  const normalTile = (shape: Graphics) => tile(shape).fill('#FFFFFF').stroke({ color: colors.ink, width: 4 });
  function svgIcon(source: string, scale: number) {
    const icon = new Graphics().svg(source);
    const viewWidth = Number(source.match(/viewBox="0 0 (\d+) \d+"/)?.[1] ?? 32);
    icon.scale.set(scale / viewWidth);
    icon.position.set(-scale / 2, -size * 0.36);
    return icon;
  }
  function makeTile(part: Part, placed: boolean) {
    const view = new Container();
    const shadow = new Graphics()
      .roundRect(-size / 2 - 5, -size / 2 + 5, size + 10, size + 10, radius + 5)
      .fill({ color: colors.ink, alpha: 0.09 })
      .roundRect(-size / 2 - 2, -size / 2 + 7, size + 4, size + 3, radius + 2)
      .fill({ color: colors.ink, alpha: 0.13 });
    shadow.visible = false;
    const front = new Container();
    const shape = new Graphics();
    if (!placed) normalTile(shape);
    const label = new Text({
      text: externalTray ? '' : part.label,
      style: {
        ...textStyle, fontFamily: part.mono ? 'JetBrains Mono' : textStyle.fontFamily,
        fontSize: size * (connectors ? 0.21 : 0.16), align: 'center',
      },
    });
    label.anchor.set(0.5);
    view.addChild(shadow, shape, front);
    front.addChild(label);
    let partIcon: Container | undefined;
    if (part.icon === 'milk') {
      const icon = new Sprite(milk!);
      icon.width = icon.height = size * 0.44;
      icon.anchor.set(0.5);
      icon.position.y = -size * 0.16;
      front.addChild(icon);
      partIcon = icon;
    } else if (part.icon) {
      const icon = svgIcon(icons[`../assets/icons/${part.icon}.svg`], size * 0.4);
      front.addChild(icon);
      partIcon = icon;
    }
    if (assembly.diagram && placed && partIcon) partIcon.visible = false;
    const caption = externalTray ? undefined : placed ? part.tagline ?? part.quantity : part.quantity;
    const quantity = caption ? new Text({
        text: caption,
        style: { ...textStyle, fontSize: size * 0.125, fill: placed && part.tagline ? colors.ink : colors.mutedInk },
    }) : undefined;
    if (quantity) {
      quantity.anchor.set(0.5);
      front.addChild(quantity);
    }
    const badge = timeline && !placed && (part.copies ?? 1) > 1 ? new Text({
      text: `x${part.copies ?? 1}`,
      style: { ...textStyle, fontSize: 26, fontWeight: '700', fill: assembly.accent },
    }) : undefined;
    if (badge) {
      badge.anchor.set(1, 0);
      badge.position.set(size / 2 - 12, -size / 2 + 10);
      front.addChild(badge);
    }
    function fit(padding: number, tileWidth = size, tileHeight = size) {
      if (externalTray) return;
      const textWidth = Math.max(1, tileWidth - 2 * padding);
      const bottom = Math.max(0, tileHeight / 2 - padding);
      if (timeline && placed) {
        fitText(label, size * 0.20, textWidth, tileHeight * 0.24);
        label.y = tileHeight * 0.12;
        if (quantity) {
          fitText(quantity, size * 0.145, textWidth, tileHeight * 0.21);
          quantity.y = Math.min(tileHeight * 0.30, bottom - quantity.height / 2);
        }
        if (partIcon) partIcon.y = -size * (part.icon === 'milk' ? 0.21 : 0.41);
        return;
      }
      if (quantity) {
        fitText(quantity, size * 0.125, textWidth, Math.max(1, bottom * 0.49));
        quantity.y = bottom - quantity.height / 2;
      }
      const labelBottom = quantity ? quantity.y - quantity.height / 2 - 3 : bottom;
      const labelTop = part.icon ? size * 0.04 : -bottom;
      const available = Math.max(1, labelBottom - labelTop);
      fitText(label, size * (connectors || timeline ? 0.20 : 0.16), textWidth, available);
      label.y = labelBottom - available / 2;
    }
    if (connectors) foregroundLayer.attach(front);
    return { view, front, shape, shadow, icon: partIcon, badge, fit };
  }

  const parts = new Map(assembly.parts.map((part, index) => {
    const home = { x: benchSpacing * (index + 0.5), y: benchY };
    const tile = makeTile(part, false);
    tile.view.visible = !externalTray;
    tile.view.position.set(home.x, home.y);
    app.stage.addChild(tile.view);
    return [part.id, { ...tile, home, copies: part.copies ?? 1 }];
  }));
  const placedTiles = new Map(!silhouette ? assembly.slots.map((slot) => {
    const tile = makeTile(partData.get(slot.accepts)!, true);
    tile.view.visible = false;
    app.stage.addChild(tile.view);
    return [slot.id, { ...tile, finalIcon: undefined as Graphics | undefined }];
  }) : []);
  if (connectors) app.stage.addChild(packetLayer, foregroundLayer);
  app.stage.addChild(highlightLayer);

  let canvasWidth = 0;
  let onLayout: (() => void) | undefined;
  let narrowTimeline: boolean | undefined;
  const orderedSlots = [...assembly.slots].sort((a, b) => a.order - b.order);
  const jars = new Set(assembly.language ? orderedSlots.filter((slot) =>
    orderedSlots.some((candidate) => candidate !== slot && candidate.order === slot.order),
  ).map(({ id }) => id) : []);

  function jarBody(shape: Graphics, width: number, height: number) {
    return shape.clear().roundRect(-width / 2, -height / 2 + 15, width, height - 15, 20);
  }

  function jarLid(shape: Graphics, width: number, height: number) {
    shape.roundRect(-width * 0.35, -height / 2, width * 0.7, 15, 5)
      .stroke({ color: colors.ink, width: 3, alpha: 0.65 });
  }

  function layoutTimeline(compact: boolean) {
    const columns = compact ? Math.ceil(orderedSlots.length / 2) : orderedSlots.length;
    const columnWidth = width / columns;
    for (const [index, slot] of orderedSlots.entries()) {
      const secondRow = index >= columns;
      const column = secondRow ? index - columns + (2 * columns - orderedSlots.length) / 2 : index;
      geometry.set(slot.id, {
        x: (column + 0.5) * columnWidth,
        y: compact ? (secondRow ? 317 : 125) : 225,
        width: Math.min(columnWidth - 12, compact ? 164 : 126),
        height: compact ? 166 : 208,
      });
    }
  }

  function layoutLabels() {
    canvasWidth = app.canvas.getBoundingClientRect().width;
    if (!canvasWidth) return;
    connectors?.resize(canvasWidth, app.canvas.getBoundingClientRect().height);
    const padding = 6 / 0.94 * width / canvasWidth + 2;
    const compact = canvasWidth < 580;
    const redraw = narrowTimeline === undefined || (timeline && narrowTimeline !== compact);
    narrowTimeline = compact;
    if (timeline && redraw) layoutTimeline(compact);
    for (const tile of parts.values()) tile.fit(padding);
    for (const [id, target] of geometry) {
      const { marker, day, outline } = markers.get(id)!;
      marker.position.set(target.x, target.y);
      if (day) day.y = -target.height / 2 - 20;
      const highlight = highlights.get(id)!;
      highlight.position.set(target.x, target.y);
      if (timeline && redraw) {
        if (jars.has(id)) {
          jarBody(outline, target.width, target.height).stroke({ color: colors.line, width: 3 });
          jarLid(outline, target.width, target.height);
        } else dashedNode(target.width, target.height, outline);
        tile(highlight, target.width, target.height).stroke({ color: assembly.accent, width: 8 });
      }
      const placed = placedTiles.get(id);
      if (!placed) continue;
      placed.view.position.set(target.x, target.y);
      if (redraw) {
        const outline = jars.has(id)
          ? jarBody(placed.shape, target.width, target.height) : tile(placed.shape, target.width, target.height);
        outline
          .fill(connectors || timeline ? { color: assembly.accent, alpha: 0.10 } : '#FFFFFF')
          .stroke({ color: colors.ink, width: 3 });
        if (jars.has(id)) jarLid(placed.shape, target.width, target.height);
      }
      placed.fit(padding, target.width, target.height);
    }
    onLayout?.();
  }
  const observer = new ResizeObserver(layoutLabels);
  observer.observe(app.canvas);
  layoutLabels();

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const scenePoint = new PixiPoint();
  let settling: gsap.core.Timeline | undefined;

  function resetVisuals() {
    delete app.canvas.dataset.finaleState;
    bench.visible = true;
    settling?.kill();
    connectors?.reset();
    if (silhouette) gsap.killTweensOf(silhouette.view, 'alpha');
    silhouette?.reset();
    for (const { view, home, shadow, badge, copies } of parts.values()) {
      gsap.killTweensOf(view);
      view.position.set(home.x, home.y);
      view.scale.set(1);
      view.visible = !externalTray;
      view.alpha = 1;
      shadow.visible = false;
      if (badge) {
        badge.text = `x${copies}`;
        badge.visible = copies > 1;
      }
    }
    for (const { view, icon, finalIcon } of placedTiles.values()) {
      view.scale.set(1);
      view.visible = false;
      if (icon) icon.visible = !assembly.diagram;
      if (finalIcon) finalIcon.visible = false;
    }
    for (const { empty } of markers.values()) empty.visible = true;
    for (const highlight of highlights.values()) highlight.visible = false;
  }

  return {
    canvas: app.canvas,
    parts,
    size,
    slotLocation: (id: string) => geometry.get(id)!,
    onLayout(callback: () => void) { onLayout = callback; },
    raise(view: Container) {
      const index = app.stage.getChildIndex(connectors ? packetLayer : highlightLayer) - 1;
      app.stage.setChildIndex(view, index);
    },
    pickUp(partId: string) {
      const { view, shadow } = parts.get(partId)!;
      view.visible = true;
      if (reducedMotion.matches) gsap.to(view, { alpha: 0.82, duration: motion.reduced / 2 });
      else {
        view.scale.set(1.06);
        shadow.visible = true;
      }
    },
    cssToScene(pixels: number) {
      return pixels * width / canvasWidth;
    },
    highlight(point?: Point) {
      for (const [id, target] of geometry) {
        highlights.get(id)!.visible = point !== undefined &&
          Math.abs(target.x - point.x) <= target.width / 2 &&
          Math.abs(target.y - point.y) <= target.height / 2;
      }
    },
    contains(center: Point, point: Point, targetWidth = size, targetHeight = targetWidth) {
      return Math.abs(center.x - point.x) <= targetWidth / 2 && Math.abs(center.y - point.y) <= targetHeight / 2;
    },
    toScenePoint(event: PointerEvent): Point {
      app.renderer.events.mapPositionToPoint(scenePoint, event.clientX, event.clientY);
      return scenePoint;
    },
    place(partId: string, slotId: string, remaining: number) {
      markers.get(slotId)!.empty.visible = false;
      const part = parts.get(partId)!;
      part.view.position.set(part.home.x, part.home.y);
      part.view.visible = !externalTray && remaining > 0;
      if (part.badge) {
        part.badge.text = `x${remaining}`;
        part.badge.visible = remaining > 1;
      }
      silhouette?.fill(slotId);
      const placed = placedTiles.get(slotId);
      if (placed) {
        placed.view.visible = true;
        connectors?.place(slotId, placed.view, reducedMotion.matches);
      }
    },
    complete(done: (reduce: boolean) => void) {
      bench.visible = false;
      const reduce = reducedMotion.matches;
      if (connectors) {
        if (assembly.diagram) app.canvas.dataset.finaleState = 'running';
        connectors.complete(reduce, (slotId) => {
          const part = placedTiles.get(slotId)!;
          if (part.icon) part.icon.visible = false;
          if (!part.finalIcon) {
            part.finalIcon = svgIcon(webPage, size * 0.4);
            part.front.addChild(part.finalIcon);
          }
          part.finalIcon.visible = true;
        }, () => {
          if (assembly.diagram) app.canvas.dataset.finaleState = 'complete';
          done(reduce);
        });
      } else if (silhouette) {
        app.canvas.dataset.finaleState = 'running';
        silhouette.complete(reduce, () => {
          app.canvas.dataset.finaleState = 'complete';
          done(reduce);
        });
      }
      else done(reduce);
    },
    fadeSilhouette(reduce: boolean) {
      if (!silhouette) return;
      if (reduce) silhouette.view.alpha = 0;
      else gsap.to(silhouette.view, { alpha: 0, duration: motion.crossfade, ease: 'power1.inOut' });
    },
    reset: resetVisuals,
    destroy() {
      observer.disconnect();
      resetVisuals();
      app.destroy(true, { children: true });
    },
    settle(partId: string, target: Point, snapped: boolean, done: () => void, canceled = false) {
      const { view, shadow } = parts.get(partId)!;
      shadow.visible = false;
      gsap.killTweensOf(view);
      const reduce = reducedMotion.matches;
      settling = gsap.timeline({ onComplete: done });
      if (reduce) {
        view.scale.set(1);
        settling.to(view, { alpha: 0, duration: motion.reduced / 2, ease: 'none' })
          .set(view.position, { x: target.x, y: target.y })
          .to(view, { alpha: 1, duration: motion.reduced / 2, ease: 'none' });
        return;
      }
      const duration = snapped ? motion.snap : motion.return;
      const shake = !snapped && !canceled;
      settling.to(view.position, {
        x: target.x,
        y: target.y,
        duration: shake ? duration - motion.shake : duration,
        ease: 'power2.out',
      });

      if (snapped) {
        const phase = duration / 2;
        settling.to(view.scale, { x: 1.06, y: 0.94, duration: phase, ease: 'power2.inOut' }, 0)
          .to(view.scale, { x: 1, y: 1, duration: phase, ease: 'power2.out' }, phase);
      } else {
        settling.to(view.scale, { x: 1, y: 1, duration: duration - motion.shake }, 0);
        if (shake) {
          const phase = motion.shake / 3;
          settling.to(view.position, { x: target.x - 14, duration: phase })
            .to(view.position, { x: target.x + 10, duration: phase })
            .to(view.position, { x: target.x, duration: phase });
        }
      }
    },
  };
}
