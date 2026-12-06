import type { Assembly, Slot } from '../engine/snap';

function createTimer(minutes: number, label: string) {
  const initial = Math.ceil(minutes * 60_000);
  let remaining = initial;
  let deadline = 0;
  let interval: number | undefined;
  const chip = document.createElement('span');
  chip.className = 'recipe-timer';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  const actionText = document.createElement('span');
  const display = document.createElement('span');
  display.setAttribute('role', 'timer');
  display.setAttribute('aria-label', `${label} time remaining`);
  toggle.append(actionText, display);
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.textContent = 'Reset timer';
  reset.setAttribute('aria-label', `Reset ${label} timer`);
  const status = document.createElement('span');
  status.className = 'sr-only';
  status.setAttribute('aria-live', 'polite');
  chip.append(toggle, reset, status);

  function render() {
    const action = interval !== undefined ? 'Pause' : remaining === 0 ? 'Restart' : 'Start';
    const seconds = Math.ceil(remaining / 1000);
    const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (display.textContent !== time) display.textContent = time;
    const caption = `${label} · ${action} `;
    if (actionText.textContent !== caption) actionText.textContent = caption;
    const accessibleName = `${action} ${label} timer, ${time} remaining`;
    if (toggle.getAttribute('aria-label') !== accessibleName) {
      toggle.setAttribute('aria-label', accessibleName);
    }
  }

  function stop() {
    clearInterval(interval);
    interval = undefined;
  }

  function tick() {
    remaining = Math.max(0, deadline - performance.now());
    if (remaining === 0) {
      stop();
      status.textContent = `${label} timer finished.`;
    }
    render();
  }

  function resetTimer(announce = false) {
    stop();
    remaining = initial;
    status.textContent = announce ? `${label} timer reset.` : '';
    render();
  }

  toggle.addEventListener('click', () => {
    if (interval === undefined) {
      if (remaining === 0) remaining = initial;
      deadline = performance.now() + remaining;
      interval = window.setInterval(tick, 200);
      status.textContent = `${label} timer started.`;
    } else {
      tick();
      if (remaining > 0) status.textContent = `${label} timer paused.`;
      stop();
    }
    render();
  });
  reset.addEventListener('click', () => resetTimer(true));
  render();
  return { chip, reset: resetTimer, inUse: () => interval !== undefined || remaining !== initial };
}

export function createRecipePanel(container: HTMLElement, assembly: Assembly) {
  const entries = assembly.slots.flatMap((slot) => {
    if (!slot.recipe) return [];
    const row = document.createElement('div');
    row.className = 'recipe-step';
    const details = document.createElement('div');
    const text = document.createElement('p');
    text.textContent = slot.recipe.instruction;
    details.append(text);
    if (slot.recipe.safety) {
      const safety = document.createElement('p');
      safety.textContent = slot.recipe.safety;
      safety.className = 'recipe-safety';
      details.append(safety);
    }
    row.append(details);
    const part = assembly.parts.find(({ id }) => id === slot.accepts)!;
    const timer = slot.recipe.minutes === undefined ? undefined : createTimer(slot.recipe.minutes, part.label);
    if (timer) row.append(timer.chip);
    container.append(row);
    return [{ slot, row, details, timer }];
  });

  return {
    show(current: Slot[], last?: Slot) {
      for (const { slot, row, details, timer } of entries) {
        details.hidden = slot !== last && !current.includes(slot);
        row.hidden = details.hidden && !timer?.inUse();
      }
    },
    reset() {
      for (const { timer } of entries) timer?.reset();
    },
  };
}
