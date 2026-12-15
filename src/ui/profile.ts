import type { IndexedLesson } from './catalogue-data';
import { sections } from '../engine/sections';
import { avatars, decodeProgress, maxProgressBytes, streak, type Profile, type ProgressStore } from './profile-store';

const glyphs = [
  '<circle cx="16" cy="16" r="5"/><path d="M16 3v4m0 18v4M3 16h4m18 0h4M7 7l3 3m12 12 3 3M25 7l-3 3M10 22l-3 3"/>',
  '<path d="M6 26C2 9 17 5 27 5c0 15-7 22-18 20m-3 3 13-13"/>',
  '<path d="M16 3c1 8 5 12 13 13-8 1-12 5-13 13-1-8-5-12-13-13 8-1 12-5 13-13z"/>',
  '<path d="M24 24A12 12 0 0 1 13 4a12 12 0 0 0 11 20z"/>',
];
export function mountProfile(host: HTMLElement, store: ProgressStore, lessons: IndexedLesson[]) {
  const tools = document.createElement('div');
  tools.className = 'tutorial-card profile-controls';
  tools.innerHTML = '<label>Display name (optional)<input id="profile-name" maxlength="30" autocomplete="off"></label>' +
    '<fieldset><legend>Avatar</legend>' + avatars.map((avatar, i) =>
      '<label><input type="radio" name="avatar" value="' + avatar + '"><svg aria-hidden="true" width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2">' +
      glyphs[i] + '</svg>' + avatar + '</label>').join('') + '</fieldset>' +
    '<p id="profile-storage" hidden>Browser storage is unavailable. Changes last until you close or reload this page.</p>' +
    '<p id="profile-streak"></p><div class="profile-actions"><button type="button" data-export>Export progress</button>' +
    '<label>Import progress<input type="file" accept=".json,application/json"></label><button type="button" data-reset>Reset</button></div>' +
    '<p role="status" data-status></p><dialog aria-labelledby="profile-confirm-title"><h2 id="profile-confirm-title"></h2>' +
    '<p data-preview></p><form method="dialog"><button value="cancel" autofocus>Cancel</button><button value="confirm">Confirm</button></form></dialog>';
  const listing = document.createElement('div');
  host.append(tools, listing);
  const name = tools.querySelector<HTMLInputElement>('#profile-name')!;
  const file = tools.querySelector<HTMLInputElement>('input[type=file]')!;
  const status = tools.querySelector('[data-status]')!;
  const dialog = tools.querySelector('dialog')!;
  let action: (() => void) | undefined;
  let opener: HTMLElement | null = null;
  function render() {
    name.value = store.profile.name;
    for (const input of tools.querySelectorAll<HTMLInputElement>('input[type=radio]')) input.checked = input.value === store.profile.avatar;
    tools.querySelector<HTMLElement>('#profile-storage')!.hidden = store.available;
    const days = streak(store.profile);
    tools.querySelector('#profile-streak')!.textContent = 'Current streak: ' + days + (days === 1 ? ' day' : ' days');
    listing.replaceChildren();
    for (const section of sections) {
      const items = lessons.filter((lesson) => lesson.section === section.id);
      if (!items.length) continue;
      const heading = document.createElement('h2');
      heading.textContent = section.title;
      const list = document.createElement('ul');
      for (const item of items) {
        const row = document.createElement('li');
        const link = document.createElement('a');
        link.href = '#' + item.id;
        link.textContent = item.title;
        row.append(link, store.completed.has(item.id) ? ' · Complete' : ' · Incomplete');
        list.append(row);
      }
      listing.append(heading, list);
    }
  }
  function ask(title: string, preview: string, confirm: () => void) {
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.querySelector('h2')!.textContent = title;
    dialog.querySelector('[data-preview]')!.textContent = preview;
    action = confirm;
    dialog.returnValue = '';
    dialog.showModal();
  }
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'confirm') { action?.(); render(); }
    action = undefined;
    opener?.focus();
  });
  name.addEventListener('input', () => {
    store.identity(name.value, store.profile.avatar);
    tools.querySelector<HTMLElement>('#profile-storage')!.hidden = store.available;
  });
  tools.querySelector('fieldset')!.addEventListener('change', (event) => {
    const value = (event.target as HTMLInputElement).value as Profile['avatar'];
    if (avatars.includes(value)) { store.identity(name.value, value); render(); }
  });
  file.addEventListener('change', async () => {
    const selected = file.files?.[0];
    file.value = '';
    if (!selected) return;
    try {
      if (selected.size > maxProgressBytes) throw new Error('Choose a progress file smaller than 64 KB.');
      const imported = decodeProgress(await selected.text());
      if (!tools.isConnected) return;
      ask('Replace profile and progress?', 'Replace ' + store.completed.size + ' completed lessons with ' +
        Object.keys(imported.completed).length + '. Imported display name: ' + (imported.name || 'None') +
        '. Avatar: ' + imported.avatar + '.', () => { store.replace(imported); status.textContent = 'Progress imported.'; });
    } catch (error) { status.textContent = error instanceof Error ? error.message : 'This file could not be imported.'; }
  });
  tools.querySelector('[data-export]')!.addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([store.export()], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'assemblies-progress-v1.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = 'Progress exported.';
  });
  tools.querySelector('[data-reset]')!.addEventListener('click', () =>
    ask('Reset profile and progress?', 'Clear your display name, avatar selection and lesson progress in this browser.',
      () => { store.reset(); status.textContent = 'Profile and progress reset.'; }));
  render();
  return () => { tools.remove(); listing.remove(); };
}
