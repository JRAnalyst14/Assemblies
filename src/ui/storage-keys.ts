export const storageKeys = {
  progress: 'assemblies.profile.v1',
  legacyProgress: 'assemblies.completed',
  feedback: 'assemblies.feedback',
} as const;

export const storedData = [
  [storageKeys.progress, 'Optional name, selected avatar, completed lessons and their local completion dates.'],
  [storageKeys.legacyProgress, 'Lesson IDs saved by older versions. These are migrated when the new progress store is saved.'],
  [storageKeys.feedback, 'The sound and haptics preference.'],
] as const;
