export const completionKey = 'assemblies.completed';

type CompletionStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function readCompleted(storage: CompletionStorage | undefined): Set<string> {
  try {
    const value: unknown = JSON.parse(storage?.getItem(completionKey) ?? 'null');
    if (Array.isArray(value)) {
      return new Set(value.filter((id): id is string => typeof id === 'string' && id.trim() !== ''));
    }
  } catch {
    // A blocked or corrupt store is equivalent to an empty one.
  }
  return new Set();
}

export function rememberCompletion(storage: CompletionStorage | undefined, id: string): void {
  const completed = readCompleted(storage);
  completed.add(id);
  try {
    storage?.setItem(completionKey, JSON.stringify([...completed]));
  } catch {
    // The current visit can still show the finished assembly.
  }
}
