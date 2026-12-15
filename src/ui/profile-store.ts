import { canonicalAssemblyId } from './assembly-aliases.ts';
import { storageKeys } from './storage-keys.ts';

export const avatars = ['Sun', 'Leaf', 'Spark', 'Moon'] as const;
export const maxProgressBytes = 64 * 1024;
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type Profile = { version: 1; name: string; avatar: typeof avatars[number]; completed: Record<string, string[]> };
const blank = (): Profile => ({ version: 1, name: '', avatar: 'Sun', completed: Object.create(null) });
const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function localDay(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}
export function decodeProgress(raw: string): Profile {
  if (new TextEncoder().encode(raw).length > maxProgressBytes) throw new Error('Choose a progress file smaller than 64 KB.');
  let value;
  try { value = JSON.parse(raw); } catch { throw new Error('This file is not valid JSON.'); }
  if (Array.isArray(value)) value = { version: 0, completed: value };
  const profile = blank();
  if (value?.version === 0 && Array.isArray(value.completed) &&
      value.completed.every((id: unknown) => typeof id === 'string' && idPattern.test(id))) {
    for (const id of value.completed) profile.completed[canonicalAssemblyId(id)] = [];
    return profile;
  }
  if (value?.version !== 1) throw new Error('This progress file uses an unsupported version.');
  if (typeof value.name !== 'string' || value.name.length > 30 || !avatars.includes(value.avatar) ||
      !value.completed || typeof value.completed !== 'object' || Array.isArray(value.completed)) {
    throw new Error('This file does not match the progress format.');
  }
  profile.name = value.name;
  profile.avatar = value.avatar;
  for (const [id, dates] of Object.entries(value.completed)) {
    if (!idPattern.test(id) || !Array.isArray(dates) || !dates.every((day) => typeof day === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) &&
        new Date(day).toISOString().slice(0, 10) === day)) throw new Error('This file contains invalid lesson progress.');
    const key = canonicalAssemblyId(id);
    profile.completed[key] = [...new Set([...(profile.completed[key] ?? []), ...dates])].sort().slice(-366);
  }
  return profile;
}
export function streak(profile: Profile, now = new Date()) {
  const days = new Set(Object.values(profile.completed).flat());
  const cursor = new Date(now);
  if (!days.has(localDay(cursor))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (days.has(localDay(cursor))) {
    count++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}
export function createProgressStore(storage?: Store) {
  let profile = blank();
  let available = !!storage;
  const completed = new Set<string>();
  function updateIds() {
    completed.clear();
    for (const id of Object.keys(profile.completed)) completed.add(id);
  }
  function save() {
    updateIds();
    try {
      storage?.setItem(storageKeys.progress, JSON.stringify(profile));
      storage?.removeItem(storageKeys.legacyProgress);
    } catch { available = false; }
  }
  try {
    const current = storage?.getItem(storageKeys.progress);
    const legacy = storage?.getItem(storageKeys.legacyProgress);
    if (current) profile = decodeProgress(current);
    else if (legacy) { profile = decodeProgress(legacy); save(); }
  } catch { available = false; }
  updateIds();
  return {
    completed,
    get profile() { return profile; },
    get available() { return available; },
    identity(name: string, avatar: Profile['avatar']) { profile = { ...profile, name: name.slice(0, 30), avatar }; save(); },
    complete(id: string) {
      const key = canonicalAssemblyId(id);
      profile.completed[key] = [...new Set([...(profile.completed[key] ?? []), localDay()])].sort().slice(-366);
      save();
    },
    replace(next: Profile) { profile = next; save(); },
    reset() { profile = blank(); save(); },
    export() { return JSON.stringify(profile, null, 2); },
  };
}
export type ProgressStore = ReturnType<typeof createProgressStore>;
