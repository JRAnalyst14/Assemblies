import type { Part } from '../engine/snap';
import milk from '../assets/icons/milk-3d.png';

const icons = import.meta.glob<string>('../assets/icons/*.svg', { eager: true, query: '?raw', import: 'default' });

export function createPartArt(icon: NonNullable<Part['icon']>) {
  const art = document.createElement('span');
  art.className = 'cook-part-art';
  art.setAttribute('aria-hidden', 'true');
  if (icon === 'milk') {
    const image = document.createElement('img');
    image.src = milk;
    image.alt = '';
    image.draggable = false;
    art.append(image);
  } else {
    art.innerHTML = icons[`../assets/icons/${icon}.svg`];
  }
  return art;
}

export function createCookTray(host: HTMLElement, parts: Part[], select: (id: string) => void) {
  const tray = document.createElement('div');
  tray.className = 'cook-tray';
  host.append(tray);
  return new Map(parts.map((part) => {
    const button = document.createElement('button');
    button.className = 'cook-part';
    button.type = 'button';
    button.dataset.cookPart = part.id;
    button.setAttribute('aria-label', part.label);
    if (part.icon) button.append(createPartArt(part.icon));
    const name = document.createElement('span');
    name.className = 'cook-part-name';
    name.textContent = part.label;
    button.append(name);
    if (part.command) {
      const command = document.createElement('code');
      command.className = 'command-chip';
      command.textContent = part.command;
      button.append(command);
    }
    if (part.quantity) {
      const quantity = document.createElement('span');
      quantity.className = 'cook-part-quantity';
      quantity.textContent = part.quantity;
      button.setAttribute('aria-description', part.quantity);
      button.append(quantity);
    }
    button.addEventListener('click', (event) => { if (event.detail === 0) select(part.id); });
    tray.append(button);
    return [part.id, button];
  }));
}
