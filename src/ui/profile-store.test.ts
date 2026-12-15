import { expect, it } from 'vitest';
import { createProgressStore, decodeProgress, maxProgressBytes, streak } from './profile-store';
import { storageKeys, storedData } from './storage-keys';
import { aboutReady, sitePageMarkup } from './site-pages';

it('migrates old completions and exports a round-trippable profile', () => {
  const disk = new Map<string, string>([[storageKeys.legacyProgress, '["asl-fingerspelling-wild","masala-chai"]']]);
  const store = createProgressStore({ getItem: (key) => disk.get(key) ?? null,
    setItem: (key, value) => { disk.set(key, value); }, removeItem: (key) => { disk.delete(key); } });
  expect([...store.completed]).toEqual(['asl-fingerspelling-flow', 'masala-chai']);
  expect(disk.has(storageKeys.legacyProgress)).toBe(false);
  store.identity('Learner', 'Moon');
  store.complete('web-page-loads');
  expect(decodeProgress(store.export())).toEqual(store.profile);
  store.reset();
  expect(createProgressStore({ getItem: (key) => disk.get(key) ?? null, setItem() {}, removeItem() {} }).completed.size).toBe(0);
});
it('rejects corrupt, unsupported, oversized and invalid date files', () => {
  expect(() => decodeProgress('{')).toThrow(/not valid JSON/);
  expect(() => decodeProgress('{"version":99}')).toThrow(/unsupported version/);
  expect(() => decodeProgress(' '.repeat(maxProgressBytes + 1))).toThrow(/64 KB/);
  expect(() => decodeProgress('{"version":1,"name":"","avatar":"Sun","completed":{"chai":["2026-02-30"]}}')).toThrow(/invalid lesson/);
  expect(decodeProgress('{"version":0,"completed":["masala-chai"]}').completed['masala-chai']).toEqual([]);
});
it('counts consecutive local days and works without storage', () => {
  const store = createProgressStore();
  expect(store.available).toBe(false);
  store.replace(decodeProgress('{"version":1,"name":"","avatar":"Sun","completed":{"chai":["2026-12-12","2026-12-13"]}}'));
  expect(streak(store.profile, new Date(2026, 11, 14))).toBe(2);
  expect(streak(store.profile, new Date(2026, 11, 15))).toBe(0);
});
it('publishes no About copy or navigation for the empty scaffold', () => {
  if (aboutReady) return;
  expect(sitePageMarkup('about')).toBe('');
  expect(sitePageMarkup('contribute')).not.toContain('href="./about/');
});
it('documents every declared storage key', () => {
  expect(storedData.map(([key]) => key).sort()).toEqual(Object.values(storageKeys).sort());
});
it('requires new browser storage and outbound transports to be audited', () => {
  const sources = import.meta.glob('../**/*.ts', { eager: true, query: '?raw', import: 'default' });
  const storageOwners = ['../ui/completion.ts', '../ui/profile-store.ts', '../ui/feedback.ts'];
  for (const [path, source] of Object.entries(sources)) {
    if (path.endsWith('.test.ts')) continue;
    const code = String(source);
    if (/\b(?:localStorage|sessionStorage|indexedDB)\b|document\.cookie|\.(?:getItem|setItem|removeItem)\(/.test(code)) {
      expect([...storageOwners, '../ui/main.ts']).toContain(path.replace(/^\.\//, '../ui/'));
      expect(code).not.toMatch(/\.(?:getItem|setItem|removeItem)\(\s*['"]/);
    }
    expect(code).not.toMatch(/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\s*\(/);
  }
});
