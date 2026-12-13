import { islPracticeId } from '../engine/isl-orientation';
import { addSources } from './sources';
import { handshapesFor } from '../engine/handshapes';
import type { Assembly, SnapState } from '../engine/snap';

function createTimer(minutes: number, label: string, order: number) {
  const initial = Math.ceil(minutes * 60_000);
  let remaining = initial;
  let deadline = 0;
  let started = false;
  let interval: number | undefined;
  const chip = document.createElement('div');
  chip.className = 'recipe-timer';
  const display = document.createElement('span');
  display.className = 'timer-value';
  display.setAttribute('role', 'timer');
  display.setAttribute('aria-label', `${label} time remaining`);
  const toggle = document.createElement('button');
  toggle.type = 'button';
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.textContent = 'Reset';
  reset.setAttribute('aria-label', `Reset timer for step ${order}`);
  const status = document.createElement('span');
  status.className = 'sr-only';
  status.setAttribute('aria-live', 'polite');
  chip.append(display, toggle, reset, status);

  function render() {
    const done = remaining === 0;
    const action = interval !== undefined ? 'Pause' : started ? 'Resume' : 'Start';
    const seconds = Math.ceil(remaining / 1000);
    const value = done ? 'Done' : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (display.textContent !== value) display.textContent = value;
    if (toggle.textContent !== action) {
      toggle.textContent = action;
      toggle.setAttribute('aria-label', `${action} ${label} timer`);
    }
    if (done && document.activeElement === toggle) reset.focus();
    toggle.hidden = done;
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

  function resetTimer() {
    stop();
    started = false;
    remaining = initial;
    status.textContent = '';
    render();
  }

  toggle.addEventListener('click', () => {
    if (interval === undefined) {
      started = true;
      deadline = performance.now() + remaining;
      interval = window.setInterval(tick, 200);
    } else {
      stop();
      tick();
    }
    render();
  });
  reset.addEventListener('click', resetTimer);
  render();
  return { chip, reset: resetTimer };
}

export function createRecipePanel(container: HTMLElement, assembly: Assembly) {
  container.querySelector('h2')!.textContent = assembly.methodTitle ?? 'Method';
  const lessonHands = handshapesFor(assembly);
  const list = container.querySelector('ol')!;
  const orders = [...new Set(assembly.slots.map(({ order }) => order))].sort((a, b) => a - b);
  const timers: ReturnType<typeof createTimer>[] = [];
  const entries = orders.flatMap((order) => {
    const slots = assembly.slots.filter((slot) => slot.order === order);
    const parallel = slots.length > 1;
    const recipes = parallel ? slots : slots.filter((slot) => slot.recipe);
    if (!recipes.length) return [];

    let rows = list;
    if (parallel) {
      const group = document.createElement('li');
      group.value = order;
      const heading = document.createElement('h3');
      heading.className = 'recipe-parallel-caption';
      const number = document.createElement('span');
      number.className = 'method-badge';
      number.textContent = String(order);
      const caption = document.createElement('span');
      caption.textContent = 'In any order';
      heading.append(number, caption);
      rows = document.createElement('ol');
      rows.setAttribute('role', 'list');
      group.append(heading, rows);
      list.append(group);
    }
    return recipes.map((slot, index) => {
      const row = document.createElement('li');
      row.value = order;
      row.className = 'recipe-step';
      const badge = document.createElement('span');
      badge.className = 'method-badge';
      badge.setAttribute('aria-hidden', 'true');
      const stateLabel = document.createElement('span');
      stateLabel.className = 'sr-only';
      const details = document.createElement('div');
      row.append(badge, stateLabel, details);
      const recipe = slot.recipe;
      const part = assembly.parts.find(({ id }) => id === slot.accepts)!;
      if (slot.label) {
        const label = document.createElement('strong');
        label.textContent = `${slot.label} · ${part.label}`;
        details.append(label);
      }
      const text = document.createElement('p');
      const instruction = recipe?.instruction ?? slot.whyHere;
      const hand = part.handshape ? lessonHands.get(part.handshape) : undefined;
      const descriptor = hand ? `${part.label}: ${hand.description}` : instruction;
      text.textContent = instruction;
      details.append(text);
      if (assembly.id === islPracticeId) {
        const why = document.createElement('p');
        why.className = 'recipe-hint';
        why.textContent = part.info;
        details.append(why);
      }
      if (part.sources) addSources(details, part.sources, 'Sources for ' + part.label, true);
      if (part.command) {
        const command = document.createElement('code');
        command.className = 'command-chip';
        command.textContent = part.command;
        details.append(command);
      }
      if (parallel && recipe && recipe.instruction !== slot.whyHere) {
        const hint = document.createElement('p');
        hint.className = 'recipe-hint';
        hint.textContent = slot.whyHere;
        details.append(hint);
      }
      if (recipe?.safety) {
        const safety = document.createElement('p');
        safety.textContent = recipe.safety;
        safety.className = 'recipe-safety';
        details.append(safety);
      }
      if (recipe?.minutes !== undefined) {
        const timer = createTimer(recipe.minutes, part.label, order);
        timers.push(timer);
        details.append(timer.chip);
      }
      rows.append(row);
      let letter = '';
      for (let n = index + 1; parallel && n > 0; n = Math.floor((n - 1) / 26)) {
        letter = String.fromCharCode(97 + (n - 1) % 26) + letter;
      }
      return { order, slot, row, badge, stateLabel, letter, text, instruction, descriptor };
    });
  });
  container.hidden = entries.length === 0;

  return {
    show(state: SnapState, current: number | null) {
      for (const { order, slot, row, badge, stateLabel, letter, text, instruction, descriptor } of entries) {
        text.textContent = current === null ? descriptor : instruction;
        const complete = Object.hasOwn(state.placed, slot.id);
        const active = !complete && order === current;
        row.dataset.state = complete ? 'complete' : active ? 'current' : 'upcoming';
        if (active) row.setAttribute('aria-current', 'step');
        else row.removeAttribute('aria-current');
        badge.textContent = complete ? '✓' : letter || String(order);
        stateLabel.textContent = complete ? `Step ${order}${letter}, completed.` : `Step ${order}${letter}.`;
      }
    },
    reset() {
      for (const timer of timers) timer.reset();
    },
  };
}
