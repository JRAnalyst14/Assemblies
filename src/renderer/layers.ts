import type { Slot } from '../engine/snap';

export function layerRegions<T extends Pick<Slot, 'x' | 'y'>>(slots: T[], { x, y, width, height }: {
  x: number; y: number; width: number; height: number;
}) {
  const rows = [...new Set(slots.map((slot) => slot.y))].sort((a, b) => a - b);
  return rows.flatMap((row, index) => {
    const top = index === 0 ? y : (rows[index - 1] + row) / 2;
    const bottom = index === rows.length - 1 ? y + height : (row + rows[index + 1]) / 2;
    const columns = slots.filter((slot) => slot.y === row).sort((a, b) => a.x - b.x);
    return columns.map((slot, column) => {
      const left = column === 0 ? x : (columns[column - 1].x + slot.x) / 2;
      const right = column === columns.length - 1 ? x + width : (slot.x + columns[column + 1].x) / 2;
      return { slot, x: left, y: top, width: right - left, height: bottom - top };
    });
  });
}
