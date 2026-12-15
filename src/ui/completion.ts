import { canonicalAssemblyId } from './assembly-aliases';

import { storageKeys } from './storage-keys';
export const completionKey: string = storageKeys.legacyProgress;

type CompletionStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function readCompleted(storage: CompletionStorage | undefined): Set<string> {
  try {
    const value: unknown = JSON.parse(storage?.getItem(completionKey) ?? 'null');
    if (Array.isArray(value)) {
      return new Set(value.filter((id): id is string => typeof id === 'string' && id.trim() !== '')
        .map(canonicalAssemblyId));
    }
  } catch {
    // A blocked or corrupt store is equivalent to an empty one.
  }
  return new Set();
}

export function rememberCompletion(storage: CompletionStorage | undefined, id: string): void {
  const completed = readCompleted(storage);
  completed.add(canonicalAssemblyId(id));
  try {
    storage?.setItem(completionKey, JSON.stringify([...completed]));
  } catch {
    // The current visit can still show the finished assembly.
  }
}

export function shouldShowFinale(finale: string, keyIdea?: string) {
  if (!finale.trim()) return false;
  if (!keyIdea?.trim()) return true;

  const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const finaleWords = words(finale);
  const ideaWords = words(keyIdea);
  const remaining = new Map<string, number>();
  for (const word of ideaWords) remaining.set(word, (remaining.get(word) ?? 0) + 1);
  let shared = 0;
  for (const word of finaleWords) {
    const count = remaining.get(word) ?? 0;
    if (!count) continue;
    remaining.set(word, count - 1);
    shared++;
  }
  return finale.toLowerCase().trim() !== keyIdea.toLowerCase().trim() &&
    shared <= Math.max(finaleWords.length, ideaWords.length) * 0.6;
}
