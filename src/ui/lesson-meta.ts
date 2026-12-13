import type { Assembly } from '../engine/snap';

export function lessonMeta({ level, minutes }: Pick<Assembly, 'level' | 'minutes'>): string[] {
  return [level ?? '', minutes ? minutes + ' min' : ''].filter(Boolean);
}
